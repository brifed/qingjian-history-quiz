/* 青简 · 高中历史刷题
   纯前端、无依赖，学习记录保存在 localStorage。 */
(function () {
  'use strict';

  const DATA = window.QUIZ_DATA;
  const QUESTIONS = DATA.questions;
  const UNITS = DATA.units;
  const EXAM_SETS = DATA.examSets || [];
  const UNIT_MAP = Object.fromEntries(UNITS.map(function (u) { return [u.id, u]; }));
  const QUESTION_MAP = Object.fromEntries(QUESTIONS.map(function (q) { return [q.id, q]; }));
  const EXAM_SET_MAP = Object.fromEntries(EXAM_SETS.map(function (set) { return [set.id, set]; }));
  const UNIT_ORDER = Object.fromEntries(UNITS.map(function (u, i) { return [u.id, i]; }));
  const LETTERS = ['A', 'B', 'C', 'D', 'E', 'F'];
  const STORAGE_KEY = 'qingjian-history-quiz-v1';

  const MODE_META = {
    daily: { label: '今日一练', title: '今日一练' },
    random: { label: '随机练习', title: '随机十题' },
    unit: { label: '单元精练', title: '单元精练' },
    wrong: { label: '错题重练', title: '错题重练' },
    fav: { label: '收藏复习', title: '收藏复习' },
    exam: { label: '模拟考试', title: '模拟考试' },
    review: { label: '错题回顾', title: '错题回顾' },
    single: { label: '单题精练', title: '单题精练' },
    examset: { label: '真题精练', title: '真题精练' },
    mockset: { label: '模拟精练', title: '模拟精练' },
    realmix: { label: '高考真题', title: '高考真题精选' },
    mockmix: { label: '模拟题', title: '模拟题精选' }
  };

  const els = {
    sidebar: document.getElementById('sidebar'),
    navScrim: document.getElementById('nav-scrim'),
    topbarDate: document.getElementById('topbar-date'),
    topbarTitle: document.getElementById('topbar-title'),
    homeGreeting: document.getElementById('home-greeting'),
    homeStats: document.getElementById('home-stats'),
    unitGrid: document.getElementById('unit-grid'),
    unitFilter: document.getElementById('unit-filter'),
    recentList: document.getElementById('recent-list'),
    heroGoalRing: document.getElementById('hero-goal-ring'),
    heroGoalCount: document.getElementById('hero-goal-count'),
    sidebarGoalText: document.getElementById('sidebar-goal-text'),
    sidebarGoalFill: document.getElementById('sidebar-goal-fill'),
    sidebarGoalHint: document.getElementById('sidebar-goal-hint'),
    navWrongBadge: document.getElementById('nav-wrong-badge'),
    streakPill: document.getElementById('streak-pill'),
    dailyStatus: document.getElementById('daily-status'),
    modeWrongDesc: document.getElementById('mode-wrong-desc'),
    modeFavDesc: document.getElementById('mode-fav-desc'),
    practiceRoot: document.getElementById('practice-root'),
    resultRoot: document.getElementById('result-root'),
    libraryTabs: document.getElementById('library-tabs'),
    libraryUnit: document.getElementById('library-unit'),
    librarySort: document.getElementById('library-sort'),
    libraryList: document.getElementById('library-list'),
    libraryCount: document.getElementById('library-count'),
    tabWrongCount: document.getElementById('tab-wrong-count'),
    tabFavCount: document.getElementById('tab-fav-count'),
    statsRoot: document.getElementById('stats-root'),
    examsRoot: document.getElementById('exams-root'),
    realCount: document.getElementById('real-count'),
    realTags: document.getElementById('real-tags'),
    drawer: document.getElementById('answer-drawer'),
    drawerScrim: document.getElementById('drawer-scrim'),
    drawerGrid: document.getElementById('drawer-grid'),
    drawerTitle: document.getElementById('drawer-title'),
    drawerSubmit: document.getElementById('btn-drawer-submit'),
    modalRoot: document.getElementById('modal-root'),
    modalKicker: document.getElementById('modal-kicker'),
    modalTitle: document.getElementById('modal-title'),
    modalBody: document.getElementById('modal-body'),
    modalFoot: document.getElementById('modal-foot'),
    toast: document.getElementById('toast'),
    toastText: document.getElementById('toast-text')
  };

  let session = null;
  let viewName = 'home';
  let homeFilter = 'all';
  let libraryTab = 'wrong';
  let libraryUnit = 'all';
  let examCategory = 'all';
  let examYear = 'all';
  let toastTimer = null;
  let modalConfirmAction = null;
  let timerHandle = null;
  const state = loadState();

  /* =======================================================
     Utilities
     ======================================================= */

  function escapeHTML(value) {
    return String(value).replace(/[&<>"']/g, function (ch) {
      return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[ch];
    });
  }

  function icon(name, extraClass) {
    return '<svg' + (extraClass ? ' class="' + extraClass + '"' : '') +
      ' aria-hidden="true"><use href="#i-' + name + '"></use></svg>';
  }

  function pad(n) {
    return String(n).padStart(2, '0');
  }

  function dateKey(date) {
    const d = date || new Date();
    return d.getFullYear() + '-' + pad(d.getMonth() + 1) + '-' + pad(d.getDate());
  }

  function shiftDateKey(key, offset) {
    const parts = key.split('-').map(Number);
    const d = new Date(parts[0], parts[1] - 1, parts[2]);
    d.setDate(d.getDate() + offset);
    return dateKey(d);
  }

  function weekdayName(date) {
    return ['周日', '周一', '周二', '周三', '周四', '周五', '周六'][date.getDay()];
  }

  function formatFullDate(date) {
    return date.getFullYear() + '年' + (date.getMonth() + 1) + '月' + date.getDate() + '日 · ' + weekdayName(date);
  }

  function formatShortDate(timestamp) {
    const d = new Date(timestamp);
    const today = dateKey();
    const key = dateKey(d);
    if (key === today) return '今天 ' + pad(d.getHours()) + ':' + pad(d.getMinutes());
    if (key === shiftDateKey(today, -1)) return '昨天 ' + pad(d.getHours()) + ':' + pad(d.getMinutes());
    return (d.getMonth() + 1) + '月' + d.getDate() + '日 ' + pad(d.getHours()) + ':' + pad(d.getMinutes());
  }

  function formatDuration(seconds) {
    if (!seconds || seconds < 1) return '不到 1 分钟';
    const minutes = Math.floor(seconds / 60);
    const rest = seconds % 60;
    if (minutes >= 60) {
      const hours = Math.floor(minutes / 60);
      return hours + ' 小时 ' + (minutes % 60) + ' 分';
    }
    if (minutes === 0) return rest + ' 秒';
    return minutes + ' 分 ' + (rest ? rest + ' 秒' : '');
  }

  function formatClock(totalSeconds) {
    const safe = Math.max(0, Math.floor(totalSeconds));
    const minutes = Math.floor(safe / 60);
    const seconds = safe % 60;
    return pad(minutes) + ':' + pad(seconds);
  }

  function shuffle(list, rng) {
    const arr = list.slice();
    const random = rng || Math.random;
    for (let i = arr.length - 1; i > 0; i -= 1) {
      const j = Math.floor(random() * (i + 1));
      const tmp = arr[i];
      arr[i] = arr[j];
      arr[j] = tmp;
    }
    return arr;
  }

  function hashString(text) {
    let hash = 2166136261;
    for (let i = 0; i < text.length; i += 1) {
      hash ^= text.charCodeAt(i);
      hash = Math.imul(hash, 16777619);
    }
    return hash >>> 0;
  }

  function mulberry32(seed) {
    let a = seed >>> 0;
    return function () {
      a = (a + 0x6D2B79F5) | 0;
      let t = Math.imul(a ^ (a >>> 15), 1 | a);
      t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
      return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
    };
  }

  function arraysEqual(a, b) {
    if (a.length !== b.length) return false;
    const left = a.slice().sort(function (x, y) { return x - y; });
    const right = b.slice().sort(function (x, y) { return x - y; });
    return left.every(function (value, index) { return value === right[index]; });
  }

  function answerLetters(answer) {
    return answer.slice().sort(function (a, b) { return a - b; }).map(function (i) { return LETTERS[i]; }).join('、');
  }

  function questionTypeLabel(q) {
    return q.type === 'multi' ? '多选题' : '单选题';
  }

  function sourceClass(q) {
    return q.source && q.source.type === '高考真题' ? 'gaokao' : 'mock';
  }

  function sourceName(q) {
    return q.source ? q.source.type : '来源未标注';
  }

  function sourceLink(q) {
    if (!q.source) return '';
    return '<a href="' + escapeHTML(q.source.url) + '" target="_blank" rel="noopener noreferrer" title="' +
      escapeHTML(q.source.sourceName) + '">查看出处 ' + icon('arrow-right') + '</a>';
  }

  function analysisLink(q) {
    if (!q.source || !q.source.analysisUrl) return '';
    return '<a class="analysis-link" href="' + escapeHTML(q.source.analysisUrl) + '" target="_blank" rel="noopener noreferrer" title="' +
      escapeHTML(q.source.analysisSource || '官方解析') + '">官方解析 ' + icon('arrow-right') + '</a>';
  }

  function renderSourceLine(q) {
    if (!q.source) {
      return '<div class="q-source">来源未标注</div>';
    }
    return '<div class="q-source">' +
      '<span class="tag source ' + sourceClass(q) + '">' + escapeHTML(q.source.type) + '</span>' +
      '<span class="source-label">' + escapeHTML(q.source.short) + '</span>' +
      '<span>第 ' + escapeHTML(q.sourceNo) + ' 题</span>' +
      '<span class="q-source-links">' + sourceLink(q) + analysisLink(q) + '</span>' +
      '</div>';
  }

  function renderQuestionFigure(q) {
    if (!q.image) return '';
    const caption = q.imageOption ? '原卷选项图片（A—D 见图）' : '本题原卷图片';
    return '<figure class="question-figure">' +
      '<a class="question-figure-link" href="' + escapeHTML(q.image) + '" target="_blank" rel="noopener noreferrer" title="点击查看大图">' +
      '<img src="' + escapeHTML(q.image) + '" alt="' + escapeHTML(caption) + '" loading="lazy"></a>' +
      '<figcaption>' + escapeHTML(caption) + ' · 点击图片查看大图</figcaption></figure>';
  }

  function difficultyMarkup(diff) {
    return '<span class="difficulty" title="难度 ' + diff + ' 星">难度' +
      [1, 2, 3].map(function (n) { return '<i class="' + (n <= diff ? 'on' : '') + '"></i>'; }).join('') +
      '</span>';
  }

  function recordsSeen(qid) {
    const record = state.records[qid];
    return !!(record && record.seen);
  }

  function correctCountFor(questions) {
    return questions.reduce(function (sum, q) {
      const record = state.records[q.id];
      return sum + (record ? record.correct : 0);
    }, 0);
  }

  function seenCountFor(questions) {
    return questions.filter(function (q) { return recordsSeen(q.id); }).length;
  }

  function totalSeen() {
    return Object.values(state.records).reduce(function (sum, record) { return sum + (record.seen || 0); }, 0);
  }

  function totalCorrect() {
    return Object.values(state.records).reduce(function (sum, record) { return sum + (record.correct || 0); }, 0);
  }

  function wrongCount() {
    return Object.keys(state.wrong).length;
  }

  function favoriteCount() {
    return Object.keys(state.favorites).length;
  }

  function overallAccuracy() {
    const seen = totalSeen();
    return seen ? Math.round((totalCorrect() / seen) * 100) : 0;
  }

  function todayData() {
    if (!state.daily[dateKey()]) state.daily[dateKey()] = { total: 0, correct: 0 };
    return state.daily[dateKey()];
  }

  function calcStreak() {
    let cursor = state.daily[dateKey()] && state.daily[dateKey()].total > 0 ? dateKey() : shiftDateKey(dateKey(), -1);
    let days = 0;
    while (state.daily[cursor] && state.daily[cursor].total > 0 && days < 3650) {
      days += 1;
      cursor = shiftDateKey(cursor, -1);
    }
    return days;
  }

  function activeDayCount() {
    return Object.keys(state.daily).filter(function (key) { return state.daily[key].total > 0; }).length;
  }

  function goalValue() {
    const goal = Number(state.settings.goal) || 20;
    return Math.max(5, Math.min(100, goal));
  }

  /* =======================================================
     Persistence
     ======================================================= */

  function defaultState() {
    return {
      version: 2,
      records: {},
      wrong: {},
      favorites: {},
      history: [],
      daily: {},
      settings: { goal: 20 }
    };
  }

  function filterKnownQuestions(map) {
    const result = {};
    if (!map || typeof map !== 'object') return result;
    Object.keys(map).forEach(function (id) {
      if (QUESTION_MAP[id]) result[id] = map[id];
    });
    return result;
  }

  function loadState() {
    const fallback = defaultState();
    try {
      const raw = localStorage.getItem(STORAGE_KEY);
      if (!raw) return fallback;
      const parsed = JSON.parse(raw);
      if (!parsed || typeof parsed !== 'object') return fallback;
      const version = Number(parsed.version) || 1;
      const records = filterKnownQuestions(parsed.records);
      const wrong = filterKnownQuestions(parsed.wrong);
      const favorites = filterKnownQuestions(parsed.favorites);
      const legacy = version < 2;
      return {
        version: 2,
        records: records,
        wrong: wrong,
        favorites: favorites,
        history: legacy ? [] : (Array.isArray(parsed.history) ? parsed.history : []),
        daily: legacy ? {} : (parsed.daily && typeof parsed.daily === 'object' ? parsed.daily : {}),
        settings: {
          goal: parsed.settings && Number(parsed.settings.goal) ? Number(parsed.settings.goal) : 20
        }
      };
    } catch (error) {
      return fallback;
    }
  }

  function saveState() {
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(state));
    } catch (error) {
      /* 隐私模式或 file:// 限制下仍可继续使用，只是不落盘 */
    }
  }

  function resetProgress() {
    const fresh = defaultState();
    Object.keys(state).forEach(function (key) { delete state[key]; });
    Object.assign(state, fresh);
    saveState();
    renderHome();
    updateGlobalChrome();
    updateBadges();
  }

  /* =======================================================
     Answer recording
     ======================================================= */

  function recordAnswer(q, selected, isCorrect, options) {
    const opts = options || {};
    const now = Date.now();
    const record = state.records[q.id] || { seen: 0, correct: 0, wrong: 0, streak: 0, last: 0, lastCorrect: false };
    record.seen += 1;
    record.last = now;
    record.lastCorrect = isCorrect;
    if (isCorrect) {
      record.correct += 1;
      record.streak = (record.streak || 0) + 1;
    } else {
      record.wrong += 1;
      record.streak = 0;
    }
    state.records[q.id] = record;

    let mastered = false;
    if (isCorrect) {
      if (state.wrong[q.id] && record.streak >= 2) {
        delete state.wrong[q.id];
        mastered = true;
      }
    } else {
      const wrongItem = state.wrong[q.id] || { count: 0, firstAt: now, lastAt: now };
      wrongItem.count += 1;
      wrongItem.lastAt = now;
      wrongItem.lastSelected = selected.slice();
      state.wrong[q.id] = wrongItem;
    }

    const key = dateKey();
    if (!state.daily[key]) state.daily[key] = { total: 0, correct: 0 };
    state.daily[key].total += 1;
    if (isCorrect) state.daily[key].correct += 1;

    if (opts.persist !== false) saveState();
    if (mastered && !opts.silent) {
      showToast('连续答对两次，已移出错题本');
    }
    return { mastered: mastered };
  }

  function toggleFavorite(qid) {
    if (state.favorites[qid]) {
      delete state.favorites[qid];
      showToast('已取消收藏');
    } else {
      state.favorites[qid] = { addedAt: Date.now() };
      showToast('已加入收藏');
    }
    saveState();
    updateBadges();
    renderLibraryIfVisible();
  }

  /* =======================================================
     Global chrome / home
     ======================================================= */

  function greetingText() {
    const hour = new Date().getHours();
    if (hour < 5) return '夜深了';
    if (hour < 11) return '早上好';
    if (hour < 13) return '中午好';
    if (hour < 18) return '下午好';
    return '晚上好';
  }

  function updateGlobalChrome() {
    const now = new Date();
    const today = todayData();
    const goal = goalValue();
    const percent = Math.min(100, Math.round((today.total / goal) * 100));
    const streak = calcStreak();

    els.topbarDate.textContent = formatFullDate(now);
    els.homeGreeting.textContent = greetingText() + ' · 今日读史';
    els.heroGoalCount.textContent = today.total;
    els.heroGoalRing.style.setProperty('--p', percent);
    els.heroGoalRing.setAttribute('aria-label', '今日目标完成 ' + percent + '%');
    els.sidebarGoalText.textContent = today.total + ' / ' + goal;
    els.sidebarGoalFill.style.width = percent + '%';
    els.sidebarGoalHint.textContent = percent >= 100 ? '目标达成，保持手感。' : '再刷 ' + Math.max(1, goal - today.total) + ' 道，保持手感。';
    els.streakPill.querySelector('span').textContent = streak + ' 天连续';
    els.navWrongBadge.textContent = wrongCount();
    els.navWrongBadge.hidden = wrongCount() === 0;

    if (today.total > 0) {
      els.dailyStatus.textContent = '今天已答 ' + today.total + ' 题，正确 ' + today.correct + ' 题。' +
        (today.total >= goal ? '今日目标已完成。' : '还差 ' + (goal - today.total) + ' 题完成目标。');
    } else {
      els.dailyStatus.textContent = '每天一组，题目按日期固定，适合检测当天状态。';
    }

    const wc = wrongCount();
    els.modeWrongDesc.textContent = wc ? '有 ' + wc + ' 道错题等你回看。' : '还没有错题，先去做一组。';
    const fc = favoriteCount();
    els.modeFavDesc.textContent = fc ? '已收藏 ' + fc + ' 道题，随时回看。' : '把值得回看的题留在手边。';
  }

  function updateBadges() {
    els.navWrongBadge.textContent = wrongCount();
    els.navWrongBadge.hidden = wrongCount() === 0;
    els.tabWrongCount.textContent = wrongCount();
    els.tabFavCount.textContent = favoriteCount();
    const reviewBtn = document.getElementById('btn-review-all');
    if (reviewBtn) reviewBtn.querySelector('span').textContent = libraryTab === 'fav' ? '复习收藏' : '重练全部';
  }

  function statCard(iconName, tone, label, value, unit) {
    return '<article class="stat-card">' +
      '<span class="stat-icon ' + tone + '">' + icon(iconName) + '</span>' +
      '<div class="stat-copy"><p>' + label + '</p><strong>' + value +
      (unit ? '<small>' + unit + '</small>' : '') + '</strong></div></article>';
  }

  function renderHomeStats() {
    const seen = totalSeen();
    const accuracy = overallAccuracy();
    const streak = calcStreak();
    const wc = wrongCount();
    els.homeStats.innerHTML = [
      statCard('pen', '', '累计答题', seen, '题'),
      statCard('target', 'green', '总正确率', accuracy, '%'),
      statCard('flame', 'gold', '连续练习', streak, '天'),
      statCard('book', 'ink', '待复习错题', wc, '题')
    ].join('');
  }

  function unitQuestions(unitId) {
    return QUESTIONS.filter(function (q) { return q.unit === unitId; });
  }

  function renderUnitGrid() {
    const units = UNITS.filter(function (unit) {
      return homeFilter === 'all' || unit.module === homeFilter;
    });
    els.unitGrid.innerHTML = units.map(function (unit) {
      const qs = unitQuestions(unit.id);
      const seen = seenCountFor(qs);
      const percent = qs.length ? Math.round((seen / qs.length) * 100) : 0;
      return '<button class="unit-card" data-unit="' + unit.id + '" aria-label="练习 ' + escapeHTML(unit.name) + '">' +
        '<span class="unit-top"><span class="unit-book">' + escapeHTML(unit.book) + ' · ' + escapeHTML(unit.module) + '</span>' +
        '<span class="unit-module">' + (seen ? '已练 ' + seen + ' 题' : '未开始') + '</span></span>' +
        '<span class="unit-name">' + escapeHTML(unit.name) + '</span>' +
        '<span class="unit-sub">' + escapeHTML(unit.subtitle) + '</span>' +
        '<span class="unit-period">' + escapeHTML(unit.period) + '</span>' +
        '<span class="unit-progress-row"><span class="unit-progress"><span style="width:' + percent + '%"></span></span>' +
        '<small>' + seen + '/' + qs.length + '</small></span>' +
        '<span class="unit-go">' + icon('arrow-right') + '</span></button>';
    }).join('');
  }

  function renderRecent() {
    const rows = state.history.slice(0, 4);
    if (!rows.length) {
      els.recentList.innerHTML = '<div class="recent-empty">还没有练习记录。完成第一组题，这里会留下你的足迹。</div>';
      return;
    }
    els.recentList.innerHTML = rows.map(function (row) {
      const meta = MODE_META[row.mode] ? MODE_META[row.mode].label : '练习';
      return '<div class="recent-item">' +
        '<span class="recent-icon">' + icon('book') + '</span>' +
        '<div class="recent-main"><strong>' + escapeHTML(row.title || meta) + '</strong>' +
        '<span>' + meta + ' · ' + formatShortDate(row.finishedAt) + '</span></div>' +
        '<span class="recent-score">' + row.correct + '<small> / ' + row.total + '</small></span></div>';
    }).join('');
  }

  function renderHome() {
    updateGlobalChrome();
    renderHomeStats();
    renderUnitGrid();
    renderRecent();
    renderRealHighlights();
    updateBadges();
  }

  function renderRealHighlights() {
    if (els.realCount) els.realCount.textContent = DATA.sourcedCount || 0;
    if (els.realTags) {
      const counts = {};
      EXAM_SETS.forEach(function (set) {
        const category = set.category || (set.type === '模拟题' ? '山东模拟' : '高考真题');
        counts[category] = (counts[category] || 0) + set.count;
      });
      els.realTags.innerHTML = Object.keys(counts).map(function (category) {
        return '<span>' + escapeHTML(category) + ' · ' + counts[category] + ' 题</span>';
      }).join('');
    }
  }

  /* =======================================================
     Questions selection
     ======================================================= */

  function shuffleQuestions(pool) {
    return shuffle(pool);
  }

  function unseenFirst(pool, count) {
    const unseen = shuffle(pool.filter(function (q) { return !recordsSeen(q.id); }));
    const seen = shuffle(pool.filter(function (q) { return recordsSeen(q.id); }));
    return unseen.concat(seen).slice(0, count);
  }

  function dailyQuestions() {
    const rng = mulberry32(hashString('qingjian-' + dateKey()));
    return shuffle(QUESTIONS, rng).slice(0, 10);
  }

  function examQuestions() {
    return shuffle(QUESTIONS).slice(0, 25);
  }

  /* =======================================================
     Practice entry
     ======================================================= */

  function renderPracticeEntry() {
    const seen = totalSeen();
    const accuracy = overallAccuracy();
    const wc = wrongCount();
    const fc = favoriteCount();
    const unitCards = UNITS.map(function (unit) {
      const qs = unitQuestions(unit.id);
      const done = seenCountFor(qs);
      const pct = qs.length ? Math.round((done / qs.length) * 100) : 0;
      return '<button class="unit-card" data-unit="' + unit.id + '">' +
        '<span class="unit-top"><span class="unit-book">' + escapeHTML(unit.book) + ' · ' + escapeHTML(unit.module) + '</span>' +
        '<span class="unit-module">' + qs.length + ' 题</span></span>' +
        '<span class="unit-name">' + escapeHTML(unit.name) + '</span>' +
        '<span class="unit-sub">' + escapeHTML(unit.subtitle) + '</span>' +
        '<span class="unit-period">' + escapeHTML(unit.period) + '</span>' +
        '<span class="unit-progress-row"><span class="unit-progress"><span style="width:' + pct + '%"></span></span>' +
        '<small>' + done + '/' + qs.length + '</small></span>' +
        '<span class="unit-go">' + icon('arrow-right') + '</span></button>';
    }).join('');

    els.practiceRoot.innerHTML =
      '<div class="page-heading">' +
        '<div><p class="eyebrow">练习中心</p><h2>开始一组练习</h2>' +
        '<p class="page-desc">已答 ' + seen + ' 题，总正确率 ' + accuracy + '%，错题本里还有 ' + wc + ' 道题。' +
        '不必贪多，一组十题刚刚好。</p></div>' +
        '<button class="btn btn-primary" data-action="start-random">' + icon('refresh') + '<span>随机十题</span></button>' +
      '</div>' +
      '<div class="mode-grid">' +
        '<article class="mode-card mode-card-red"><div class="mode-icon">' + icon('spark') + '</div>' +
          '<div class="mode-copy"><h3>今日一练</h3><p>按日期固定十题，中国史 6 题、世界史 4 题。</p></div>' +
          '<button class="mode-link" data-action="start-daily">开始练习 ' + icon('arrow-right') + '</button><span class="mode-watermark">01</span></article>' +
        '<article class="mode-card"><div class="mode-icon">' + icon('target') + '</div>' +
          '<div class="mode-copy"><h3>错题重练</h3><p>' + (wc ? '回看 ' + wc + ' 道做错的题，连续答对两次即掌握。' : '当前没有错题，先做一组新题。') + '</p></div>' +
          '<button class="mode-link" data-action="practice-wrong">开始复习 ' + icon('arrow-right') + '</button><span class="mode-watermark">02</span></article>' +
        '<article class="mode-card"><div class="mode-icon">' + icon('clock') + '</div>' +
          '<div class="mode-copy"><h3>模拟考试</h3><p>25 题，限时 30 分钟，交卷后统一查看解析与分数。</p></div>' +
          '<button class="mode-link" data-action="start-exam">进入考场 ' + icon('arrow-right') + '</button><span class="mode-watermark">03</span></article>' +
        '<article class="mode-card"><div class="mode-icon">' + icon('bookmark') + '</div>' +
          '<div class="mode-copy"><h3>收藏复习</h3><p>' + (fc ? '重做收藏的 ' + fc + ' 道题，检验是否真的记住。' : '还没有收藏，答题时点一下书签即可。') + '</p></div>' +
          '<button class="mode-link" data-action="practice-fav">查看收藏 ' + icon('arrow-right') + '</button><span class="mode-watermark">04</span></article>' +
      '</div>' +
      '<section class="content-section"><div class="section-head"><div><p class="kicker">按单元</p><h2>逐个单元击破</h2></div>' +
      '<span class="section-note">共 ' + QUESTIONS.length + ' 道题 · ' + UNITS.length + ' 个单元</span></div>' +
      '<div class="unit-grid">' + unitCards + '</div></section>';
  }

  /* =======================================================
     Real exam library
     ======================================================= */

  function renderExams() {
    const categories = ['新高考', '全国卷', '山东旧高考', '山东模拟'];
    const years = Array.from(new Set(EXAM_SETS.map(function (set) { return set.year; }))).sort(function (a, b) { return b - a; });
    const sets = EXAM_SETS.filter(function (set) {
      const category = set.category || (set.type === '模拟题' ? '山东模拟' : '高考真题');
      return (examCategory === 'all' || category === examCategory) &&
        (examYear === 'all' || String(set.year) === String(examYear));
    });
    const realCount = DATA.realCount || 0;
    const mockCount = DATA.mockCount || 0;
    const cards = sets.map(function (set) {
      const badgeClass = set.type === '高考真题' ? 'gaokao' : 'mock';
      return '<article class="paper-card">' +
        '<div class="paper-top"><span class="paper-badge ' + badgeClass + '">' + escapeHTML(set.category || set.type) + '</span>' +
        '<span class="paper-year">' + set.year + ' 年</span></div>' +
        '<h3>' + escapeHTML(set.paper) + '</h3>' +
        '<p class="paper-meta">' + escapeHTML(set.region) + ' · ' + escapeHTML(set.subject) + ' · ' + escapeHTML(set.questionRange) + '</p>' +
        '<p class="paper-source-name">来源：' + escapeHTML(set.sourceName) + '</p>' +
        '<div class="paper-foot"><span class="paper-count">已录入 ' + set.count + ' 题</span>' +
        '<div class="paper-actions"><a class="paper-source-link" href="' + escapeHTML(set.url) +
        '" target="_blank" rel="noopener noreferrer">出处 ' + icon('arrow-right') + '</a>' +
        '<button class="btn btn-primary" data-exam-set="' + set.id + '">练这组</button></div></div>' +
        '</article>';
    }).join('') || '<div class="empty-state"><span class="empty-icon">' + icon('scroll') + '</span>' +
      '<h3>这个筛选下还没有试卷</h3><p>换一个年份或类别看看。</p></div>';

    els.examsRoot.innerHTML =
      '<div class="page-heading">' +
        '<div><p class="eyebrow">REAL PAPERS</p><h2>真题与模拟</h2>' +
        '<p class="page-desc">收录 ' + DATA.sourcedCount + ' 道公开高考真题与高三模拟题，按原卷题号编排。' +
        '每道题都标注试卷、年份、题号与出处链接，适合用来检验真实水平。</p></div>' +
        '<div class="heading-actions">' +
          '<button class="btn btn-primary" data-action="start-real-mix">' + icon('scroll') + '<span>高考真题 20 题</span></button>' +
          '<button class="btn btn-quiet" data-action="start-mock-mix">' + icon('pen') + '<span>模拟题全练</span></button>' +
        '</div>' +
      '</div>' +
      '<div class="exam-summary">' +
        '<div class="exam-summary-item"><strong>' + realCount + '</strong><span>道高考真题</span></div>' +
        '<div class="exam-summary-item"><strong>' + mockCount + '</strong><span>道模拟题</span></div>' +
        '<div class="exam-summary-item"><strong>' + EXAM_SETS.length + '</strong><span>套来源试卷</span></div>' +
        '<p class="exam-summary-note">题目来自公开网络整理版；答案依据原卷参考答案，解析为简要说明。</p>' +
      '</div>' +
      '<div class="exam-filter-bar">' +
        '<div class="segmented" id="exam-filter" role="tablist" aria-label="筛选试卷类型">' +
          '<button class="' + (examCategory === 'all' ? 'is-active' : '') + '" data-exam-filter="all">全部</button>' +
          categories.map(function (category) {
            return '<button class="' + (examCategory === category ? 'is-active' : '') + '" data-exam-filter="' + category + '">' +
              escapeHTML(category) + '</button>';
          }).join('') +
        '</div>' +
        '<div class="exam-filter-side">' +
          '<label class="select-wrap"><span>年份</span><select id="exam-year">' +
            '<option value="all">全部年份</option>' +
            years.map(function (year) {
              return '<option value="' + year + '"' + (String(examYear) === String(year) ? ' selected' : '') + '>' + year + ' 年</option>';
            }).join('') +
          '</select></label>' +
          '<span class="filter-count">当前显示 ' + sets.length + ' 套试卷</span>' +
        '</div>' +
      '</div>' +
      '<div class="paper-grid">' + cards + '</div>' +
      '<p class="source-disclaimer"><strong>关于出处：</strong>题目文字、答案与试卷信息来自页面所列公开整理版，版权归原命题机构所有，本程序仅用于个人学习练习。' +
      '网络整理版可能存在录入差异；如发现题干或答案与官方原卷不一致，以官方试卷为准。' +
      '各题的具体来源链接可以在答题界面的题号下方打开。</p>';
  }

  /* =======================================================
     Session lifecycle
     ======================================================= */

  function beginSession(config) {
    stopTimer();
    session = {
      id: 'session-' + Date.now(),
      mode: config.mode,
      title: config.title,
      questions: config.questions,
      unitId: config.unitId || null,
      setId: config.setId || null,
      index: 0,
      answers: {},
      submitted: {},
      results: {},
      startedAt: Date.now(),
      finishedAt: null,
      timeLimit: config.timeLimit || 0,
      finished: false,
      historyRecorded: false
    };
    if (config.mode === 'exam') startTimer();
    showView('practice');
    window.scrollTo({ top: 0, behavior: 'auto' });
  }

  function startSession(config) {
    if (!config.questions || !config.questions.length) {
      showToast('暂时没有可用的题目');
      return;
    }
    const run = function () { beginSession(config); };
    if (session && !session.finished && (session.answers && Object.keys(session.answers).length > 0)) {
      showConfirm({
        title: '开始新的练习？',
        message: '当前有一组未完成的练习。开始新练习会放弃它的进度，已提交的题目记录不会丢失。',
        confirmText: '开始新练习',
        onConfirm: run
      });
      return;
    }
    run();
  }

  function startDaily() {
    startSession({ mode: 'daily', title: '今日一练', questions: dailyQuestions() });
  }

  function startRandom(count) {
    startSession({
      mode: 'random',
      title: '随机十题',
      questions: unseenFirst(QUESTIONS, count || 10)
    });
  }

  function startUnit(unitId) {
    const unit = UNIT_MAP[unitId];
    if (!unit) return;
    startSession({
      mode: 'unit',
      title: unit.name + ' · 单元精练',
      unitId: unitId,
      questions: shuffleQuestions(unitQuestions(unitId))
    });
  }

  function startWrong() {
    const qs = Object.keys(state.wrong).map(function (id) { return QUESTION_MAP[id]; }).filter(Boolean);
    if (!qs.length) {
      showToast('错题本是空的，先做一组新题');
      return;
    }
    startSession({ mode: 'wrong', title: '错题重练', questions: shuffleQuestions(qs) });
  }

  function startFavorites() {
    const qs = Object.keys(state.favorites).map(function (id) { return QUESTION_MAP[id]; }).filter(Boolean);
    if (!qs.length) {
      showToast('还没有收藏题目');
      return;
    }
    startSession({ mode: 'fav', title: '收藏复习', questions: shuffleQuestions(qs) });
  }

  function startExam() {
    startSession({
      mode: 'exam',
      title: '模拟考试',
      questions: examQuestions(),
      timeLimit: 30 * 60
    });
  }

  function startExamSet(setId) {
    const set = EXAM_SET_MAP[setId];
    const qs = QUESTIONS.filter(function (q) { return q.sourceId === setId; });
    if (!set || !qs.length) {
      showToast('这套试卷暂时没有可用的题目');
      return;
    }
    startSession({
      mode: set.type === '模拟题' ? 'mockset' : 'examset',
      title: set.short + (set.type === '模拟题' ? ' · 模拟精练' : ' · 真题精练'),
      questions: shuffleQuestions(qs),
      setId: setId
    });
  }

  function startRealMix() {
    const pool = QUESTIONS.filter(function (q) {
      return q.source && q.source.type === '高考真题';
    });
    startSession({
      mode: 'realmix',
      title: '高考真题精选',
      questions: unseenFirst(pool, 20)
    });
  }

  function startMockMix() {
    const pool = QUESTIONS.filter(function (q) {
      return q.source && q.source.type === '模拟题';
    });
    startSession({
      mode: 'mockmix',
      title: '模拟题精选',
      questions: shuffleQuestions(pool)
    });
  }

  function startCustom(questions, mode, title) {
    const qs = shuffleQuestions(questions);
    if (!qs.length) {
      showToast('没有可练习的题目');
      return;
    }
    startSession({ mode: mode || 'review', title: title || '专项练习', questions: qs });
  }

  function stopTimer() {
    if (timerHandle) {
      clearInterval(timerHandle);
      timerHandle = null;
    }
  }

  function startTimer() {
    stopTimer();
    timerHandle = setInterval(tickTimer, 500);
    tickTimer();
  }

  function remainingSeconds() {
    if (!session || !session.timeLimit) return 0;
    return Math.max(0, session.timeLimit - Math.floor((Date.now() - session.startedAt) / 1000));
  }

  function tickTimer() {
    if (!session || session.mode !== 'exam' || session.finished) {
      stopTimer();
      return;
    }
    const left = remainingSeconds();
    const timer = document.getElementById('practice-timer');
    const bigTimer = document.getElementById('exam-timer-big');
    const bigWrap = document.getElementById('exam-aside-timer');
    if (timer) {
      timer.querySelector('span').textContent = formatClock(left);
      timer.classList.toggle('is-urgent', left <= 300);
    }
    if (bigTimer) bigTimer.textContent = formatClock(left);
    if (bigWrap) bigWrap.classList.toggle('is-urgent', left <= 300);
    if (left <= 0) {
      showToast('考试时间到，已自动交卷');
      submitExam(true);
    }
  }

  function sessionCorrectCount() {
    if (!session) return 0;
    return session.questions.reduce(function (sum, q) {
      return sum + (session.results[q.id] ? 1 : 0);
    }, 0);
  }

  function sessionAnsweredCount() {
    if (!session) return 0;
    return session.questions.filter(function (q) {
      return session.submitted[q.id] || (session.answers[q.id] && session.answers[q.id].length);
    }).length;
  }

  function finishSession() {
    if (!session || session.finished) return;
    if (!els.drawer.hidden) closeDrawer();
    if (!els.modalRoot.hidden) closeModal();
    session.finished = true;
    session.finishedAt = Date.now();
    stopTimer();
    if (!session.historyRecorded) {
      state.history.unshift({
        id: session.id,
        mode: session.mode,
        title: session.title,
        total: session.questions.length,
        correct: sessionCorrectCount(),
        durationSec: Math.max(1, Math.round((session.finishedAt - session.startedAt) / 1000)),
        finishedAt: session.finishedAt
      });
      state.history = state.history.slice(0, 60);
      session.historyRecorded = true;
      saveState();
    }
    showView('result');
    window.scrollTo({ top: 0, behavior: 'auto' });
  }

  function requestFinishPractice() {
    if (!session) return;
    const unanswered = session.questions.filter(function (q) { return !session.submitted[q.id]; });
    if (!unanswered.length) {
      finishSession();
      return;
    }
    showConfirm({
      title: '还有 ' + unanswered.length + ' 题未作答',
      message: '交卷后，未作答的题目会按答错处理并收入错题本。也可以返回继续作答。',
      confirmText: '仍然交卷',
      onConfirm: function () {
        unanswered.forEach(function (q) {
          session.submitted[q.id] = true;
          session.results[q.id] = false;
          recordAnswer(q, [], false, { persist: false, silent: true });
        });
        saveState();
        updateGlobalChrome();
        finishSession();
      }
    });
  }

  function requestExitPractice() {
    if (!session || session.finished) {
      session = null;
      renderPracticeEntry();
      showView('practice');
      return;
    }
    showConfirm({
      title: '退出本组练习？',
      message: '未完成的进度不会保存，已经提交的答题记录仍会保留。',
      confirmText: '退出练习',
      danger: true,
      onConfirm: function () {
        stopTimer();
        session = null;
        showView('home');
      }
    });
  }

  /* =======================================================
     Practice rendering
     ======================================================= */

  function currentQuestion() {
    return session ? session.questions[session.index] : null;
  }

  function isQuestionSubmitted(q) {
    return !!(session && session.submitted[q.id]);
  }

  function optionStateClasses(q, index, selected, submitted) {
    const classes = ['option'];
    const picked = selected.indexOf(index) !== -1;
    if (picked) classes.push('is-selected');
    if (submitted) {
      const correct = q.answer.indexOf(index) !== -1;
      if (correct) {
        classes.push('is-correct');
      } else if (picked) {
        classes.push('is-wrong');
      } else {
        classes.push('is-dimmed');
      }
    }
    return classes.join(' ');
  }

  function renderOptions(q, selected, submitted) {
    return q.options.map(function (option, index) {
      const isCorrect = submitted && q.answer.indexOf(index) !== -1;
      const isWrong = submitted && selected.indexOf(index) !== -1 && q.answer.indexOf(index) === -1;
      const mark = isCorrect ? icon('check') : isWrong ? icon('x') : '';
      return '<button type="button" class="' + optionStateClasses(q, index, selected, submitted) + '"' +
        ' data-option="' + index + '" aria-pressed="' + (selected.indexOf(index) !== -1 ? 'true' : 'false') + '"' +
        (submitted ? ' disabled' : '') + '>' +
        '<span class="option-key">' + LETTERS[index] + '</span>' +
        '<span class="option-text">' + escapeHTML(option) + '</span>' +
        (mark ? '<span class="option-mark">' + mark + '</span>' : '') +
        '</button>';
    }).join('');
  }

  function renderFeedback(q, selected, isCorrect) {
    return '<div class="feedback ' + (isCorrect ? 'is-correct' : 'is-wrong') + '" role="status">' +
      '<div class="feedback-head">' +
        '<span class="feedback-status">' + icon(isCorrect ? 'check' : 'x') +
        (isCorrect ? '回答正确' : '回答错误') + '</span>' +
        '<span class="feedback-answer">正确答案：' + answerLetters(q.answer) +
        (selected.length ? ' · 你的答案：' + answerLetters(selected) : ' · 未作答') + '</span>' +
      '</div>' +
      '<div class="feedback-body"><p><strong>解析：</strong>' + escapeHTML(q.explain) + '</p>' +
      '<div class="feedback-tip">' + icon('spark') + '<span>考点：' + escapeHTML(q.topic) + ' · 连续答对两次，本题将移出错题本。</span></div>' +
      '</div></div>';
  }

  function renderQuestionMeta(q) {
    const unit = UNIT_MAP[q.unit];
    return '<div class="q-meta">' +
      '<span class="tag type">' + questionTypeLabel(q) + '</span>' +
      '<span class="tag module">' + escapeHTML(unit ? unit.module : '') + '</span>' +
      '<span class="tag">' + escapeHTML(unit ? unit.name : '') + '</span>' +
      '<span class="tag">' + escapeHTML(q.topic) + '</span>' +
      difficultyMarkup(q.diff) +
      '</div>';
  }

  function renderQDot(q, index, currentIndex) {
    const classes = ['q-dot'];
    const isCurrent = index === currentIndex;
    if (isCurrent) classes.push('is-current');
    if (session.mode === 'exam') {
      if (session.answers[q.id] && session.answers[q.id].length) classes.push('is-answered');
    } else if (session.submitted[q.id]) {
      classes.push(session.results[q.id] ? 'is-answered' : 'is-wrong');
    }
    return '<button type="button" class="' + classes.join(' ') + '" data-act="jump" data-index="' + index +
      '" aria-label="第 ' + (index + 1) + ' 题">' + (index + 1) + '</button>';
  }

  function renderPractice() {
    if (!session) {
      renderPracticeEntry();
      return;
    }
    const q = currentQuestion();
    const unit = UNIT_MAP[q.unit];
    const selected = session.answers[q.id] || [];
    const submitted = isQuestionSubmitted(q);
    const isCorrect = !!session.results[q.id];
    const isExam = session.mode === 'exam';
    const isFav = !!state.favorites[q.id];
    const answered = sessionAnsweredCount();
    const total = session.questions.length;
    const modeLabel = MODE_META[session.mode] ? MODE_META[session.mode].label : '练习';
    const progress = Math.round(((session.index + 1) / total) * 100);
    const tip = q.type === 'multi'
      ? '多选题：可点击多个选项，确认后判分。'
      : '单选题：选中一个选项后确认。';
    const left = remainingSeconds();

    const timerMarkup = isExam
      ? '<span class="timer-pill' + (left <= 300 ? ' is-urgent' : '') + '" id="practice-timer">' +
        icon('clock') + '<span>' + formatClock(left) + '</span></span>'
      : '';

    let actionMarkup = '';
    if (isExam) {
      actionMarkup = '<div class="exam-nav">' +
        '<div class="exam-nav-group">' +
        (session.index > 0 ? '<button class="btn btn-quiet" data-act="prev">' + icon('arrow-left') + '上一题</button>' : '') +
        '</div>' +
        '<div class="exam-nav-group">' +
        (session.index < total - 1
          ? '<button class="btn btn-primary" data-act="next">下一题' + icon('arrow-right') + '</button>'
          : '<button class="btn btn-primary" data-act="exam-submit">交卷</button>') +
        '</div></div>';
    } else if (submitted) {
      actionMarkup = '<span class="practice-hint">按 <kbd>Enter</kbd> 继续</span>' +
        '<button class="btn btn-primary" data-act="' + (session.index === total - 1 ? 'finish' : 'next') + '">' +
        (session.index === total - 1 ? '完成本组' : '下一题') + icon('arrow-right') + '</button>';
    } else {
      actionMarkup = '<span class="practice-hint">' + (q.type === 'multi' ? '可多选 · ' : '') +
        '按 <kbd>A</kbd>–<kbd>D</kbd> 选择，<kbd>Enter</kbd> 确认</span>' +
        '<button class="btn btn-primary" data-act="submit"' + (selected.length ? '' : ' disabled') + '>确认答案</button>';
    }

    const asideContent = isExam
      ? '<div class="exam-aside-timer' + (left <= 300 ? ' is-urgent' : '') + '" id="exam-aside-timer">' +
        '<p>剩余时间</p><strong id="exam-timer-big">' + formatClock(left) + '</strong><small>共 25 题 · 满分 100 分</small></div>' +
        '<div class="aside-card"><div class="aside-head"><h3>答题卡</h3><span>' + answered + ' / ' + total + '</span></div>' +
        '<div class="q-grid" id="aside-dots">' + session.questions.map(function (item, i) { return renderQDot(item, i, session.index); }).join('') + '</div>' +
        '<div class="aside-stats"><div class="aside-stat"><span>已作答</span><strong>' + answered + '<small> 题</small></strong></div>' +
        '<div class="aside-stat"><span>未作答</span><strong>' + (total - answered) + '<small> 题</small></strong></div></div>' +
        '<button class="btn btn-dark btn-block" style="margin-top:14px" data-act="exam-submit">提前交卷</button></div>'
      : '<div class="aside-card"><div class="aside-head"><h3>本组进度</h3><span>' + (session.index + 1) + ' / ' + total + '</span></div>' +
        '<div class="q-grid" id="aside-dots">' + session.questions.map(function (item, i) { return renderQDot(item, i, session.index); }).join('') + '</div>' +
        '<div class="aside-stats"><div class="aside-stat"><span>已答对</span><strong>' + sessionCorrectCount() + '<small> 题</small></strong></div>' +
        '<div class="aside-stat"><span>已答错</span><strong>' + Object.values(session.results).filter(function (v) { return v === false; }).length + '<small> 题</small></strong></div></div></div>' +
        '<div class="aside-note"><strong>一点提示</strong>' + (session.mode === 'daily' ? '本组题目由日期固定生成，明天会自动换一组。' : '同一道题连续答对两次，会自动移出错题本。') + '</div>';

    els.practiceRoot.innerHTML =
      '<div class="practice-top">' +
        '<div class="practice-heading">' +
          '<button class="back-btn" data-act="exit" aria-label="退出练习">' + icon('arrow-left') + '</button>' +
          '<div class="practice-title-wrap"><p class="practice-kicker"><span class="live-dot"></span>' +
          modeLabel + ' · 第 ' + (session.index + 1) + ' / ' + total + ' 题</p>' +
          '<h2 class="practice-title">' + escapeHTML(session.title) + '</h2></div>' +
        '</div>' +
        '<div class="practice-tools">' + timerMarkup +
          '<button class="tool-btn" data-act="open-drawer">' + icon('grid') + '答题卡 <span data-answered-count>' + answered + '</span></button>' +
          '<button class="tool-btn' + (isFav ? ' is-fav' : '') + '" data-act="favorite">' + icon('bookmark') +
          '<span>' + (isFav ? '已收藏' : '收藏') + '</span></button>' +
        '</div>' +
      '</div>' +
      '<div class="practice-progress"><span style="width:' + progress + '%"></span></div>' +
      '<div class="practice-layout">' +
        '<article class="question-card">' +
          renderQuestionMeta(q) +
          renderSourceLine(q) +
          (q.material ? '<blockquote class="q-material">' + escapeHTML(q.material) + '</blockquote>' : '') +
          '<h1 class="q-stem">' + escapeHTML(q.stem) + '</h1>' +
          renderQuestionFigure(q) +
          '<div class="option-list">' + renderOptions(q, selected, submitted) + '</div>' +
          (submitted ? renderFeedback(q, selected, isCorrect) : '') +
          '<div class="practice-actions">' + actionMarkup + '</div>' +
        '</article>' +
        '<aside class="practice-aside">' + asideContent + '</aside>' +
      '</div>';

    if (els.drawer.hidden === false) renderDrawer();
  }

  function updatePracticeSelection() {
    if (!session) return;
    const q = currentQuestion();
    const selected = session.answers[q.id] || [];
    document.querySelectorAll('#practice-root [data-option]').forEach(function (button) {
      const index = Number(button.dataset.option);
      const picked = selected.indexOf(index) !== -1;
      button.classList.toggle('is-selected', picked);
      button.setAttribute('aria-pressed', picked ? 'true' : 'false');
    });
    const submit = document.querySelector('#practice-root [data-act="submit"]');
    if (submit) submit.disabled = selected.length === 0;
    const counter = document.querySelector('#practice-root [data-answered-count]');
    if (counter) counter.textContent = sessionAnsweredCount();
    updateAsideDots();
    if (els.drawer.hidden === false) renderDrawer();
  }

  function updateAsideDots() {
    const wrap = document.getElementById('aside-dots');
    if (!wrap || !session) return;
    wrap.innerHTML = session.questions.map(function (q, index) {
      return renderQDot(q, index, session.index);
    }).join('');
  }

  function selectOption(index) {
    if (!session) return;
    const q = currentQuestion();
    if (session.submitted[q.id]) return;
    if (index < 0 || index >= q.options.length) return;
    const current = (session.answers[q.id] || []).slice();
    if (q.type === 'multi') {
      const at = current.indexOf(index);
      if (at === -1) current.push(index);
      else current.splice(at, 1);
    } else {
      current.length = 0;
      current.push(index);
    }
    session.answers[q.id] = current;
    updatePracticeSelection();
  }

  function submitCurrentAnswer() {
    if (!session) return;
    const q = currentQuestion();
    if (session.submitted[q.id]) return;
    const selected = session.answers[q.id] || [];
    if (!selected.length) {
      showToast('先选择一个答案');
      return;
    }
    const isCorrect = arraysEqual(selected, q.answer);
    session.submitted[q.id] = true;
    session.results[q.id] = isCorrect;
    recordAnswer(q, selected, isCorrect);
    updateGlobalChrome();
    updateBadges();
    renderPractice();
    requestAnimationFrame(function () {
      const feedback = document.querySelector('#practice-root .feedback');
      if (feedback) feedback.scrollIntoView({ behavior: 'smooth', block: 'nearest' });
    });
  }

  function nextQuestion() {
    if (!session) return;
    if (session.index < session.questions.length - 1) {
      session.index += 1;
      renderPractice();
      window.scrollTo({ top: 0, behavior: 'smooth' });
    } else if (session.mode === 'exam') {
      submitExam(false);
    } else {
      requestFinishPractice();
    }
  }

  function prevQuestion() {
    if (!session || session.index <= 0) return;
    session.index -= 1;
    renderPractice();
    window.scrollTo({ top: 0, behavior: 'smooth' });
  }

  function jumpToQuestion(index) {
    if (!session) return;
    if (index < 0 || index >= session.questions.length) return;
    session.index = index;
    closeDrawer();
    renderPractice();
    window.scrollTo({ top: 0, behavior: 'smooth' });
  }

  function submitExam(force) {
    if (!session || session.mode !== 'exam' || session.finished) return;
    const unanswered = session.questions.filter(function (q) { return !(session.answers[q.id] && session.answers[q.id].length); });
    if (!force && unanswered.length) {
      showConfirm({
        title: '还有 ' + unanswered.length + ' 题未作答',
        message: '确定要交卷吗？未作答的题目将按答错计入成绩，并收入错题本。',
        confirmText: '确认交卷',
        onConfirm: function () { doSubmitExam(); }
      });
      return;
    }
    doSubmitExam();
  }

  function doSubmitExam() {
    if (!session || session.finished) return;
    let mastered = 0;
    session.questions.forEach(function (q) {
      if (session.submitted[q.id]) return;
      const selected = session.answers[q.id] || [];
      const isCorrect = selected.length > 0 && arraysEqual(selected, q.answer);
      session.submitted[q.id] = true;
      session.results[q.id] = isCorrect;
      const result = recordAnswer(q, selected, isCorrect, { persist: false, silent: true });
      if (result.mastered) mastered += 1;
    });
    saveState();
    updateGlobalChrome();
    updateBadges();
    if (mastered) showToast('有 ' + mastered + ' 道题连续答对两次，已移出错题本');
    finishSession();
  }

  function renderDrawer() {
    if (!session) return;
    const total = session.questions.length;
    const answered = sessionAnsweredCount();
    const modeLabel = MODE_META[session.mode] ? MODE_META[session.mode].label : '练习';
    els.drawerTitle.textContent = modeLabel + ' · ' + answered + ' / ' + total;
    els.drawerGrid.innerHTML = session.questions.map(function (q, index) {
      return renderQDot(q, index, session.index);
    }).join('');
    els.drawerSubmit.hidden = session.mode !== 'exam';
  }

  function openDrawer() {
    if (!session) return;
    renderDrawer();
    els.drawer.hidden = false;
    els.drawerScrim.hidden = false;
    document.body.style.overflow = 'hidden';
  }

  function closeDrawer() {
    els.drawer.hidden = true;
    els.drawerScrim.hidden = true;
    if (els.modalRoot.hidden) document.body.style.overflow = '';
  }

  function toggleFavoriteCurrent() {
    if (!session) return;
    const q = currentQuestion();
    toggleFavorite(q.id);
    const button = document.querySelector('#practice-root [data-act="favorite"]');
    if (button) {
      const active = !!state.favorites[q.id];
      button.classList.toggle('is-fav', active);
      button.querySelector('span').textContent = active ? '已收藏' : '收藏';
    }
  }

  /* =======================================================
     Result
     ======================================================= */

  function renderResult() {
    if (!session) {
      showView('home');
      return;
    }
    const total = session.questions.length;
    const correct = sessionCorrectCount();
    const accuracy = total ? Math.round((correct / total) * 100) : 0;
    const wrongQuestions = session.questions.filter(function (q) { return !session.results[q.id]; });
    const duration = Math.max(1, Math.round(((session.finishedAt || Date.now()) - session.startedAt) / 1000));
    const modeLabel = MODE_META[session.mode] ? MODE_META[session.mode].label : '练习';
    let headline = ['功夫在平时', '把错题看一遍。'];
    let message = '把错题看一遍，再开始下一组。';
    if (accuracy >= 90) {
      headline = ['功底扎实', '继续保持。'];
      message = '这一组几乎全对。可以挑战限时模拟，检验综合状态。';
    } else if (accuracy >= 75) {
      headline = ['主线清晰', '再补细节。'];
      message = '整体不错，重点回看错题解析中的时间、人物和制度关键词。';
    } else if (accuracy >= 60) {
      headline = ['基础尚可', '错题要回看。'];
      message = '先别急着刷新题，把这一组的错题弄懂，比多做十题更有效。';
    } else {
      headline = ['慢一点', '也是在向前。'];
      message = '先回到单元精练，把这一单元的时间线理顺，再来挑战。';
    }

    const wrongMarkup = wrongQuestions.length
      ? '<section class="result-section"><div class="result-section-head"><h3>错题回看</h3><span>已收入错题本</span></div>' +
        '<div class="review-list">' + wrongQuestions.map(function (q) {
          const index = session.questions.indexOf(q) + 1;
          const selected = session.answers[q.id] || [];
          return '<article class="review-item"><div class="review-top"><span class="review-index">第 ' + index + ' 题</span>' +
            '<span class="tag">' + escapeHTML(q.topic) + '</span></div>' +
            '<p class="review-stem">' + escapeHTML(q.stem) + '</p>' +
            renderQuestionFigure(q) +
            '<div class="review-answers"><span>你的答案：<b class="bad">' + (selected.length ? answerLetters(selected) : '未作答') + '</b></span>' +
            '<span>正确答案：<b class="good">' + answerLetters(q.answer) + '</b></span></div>' +
            '<div class="review-explain">' + escapeHTML(q.explain) + '</div>' +
            '<div class="review-source">' + (q.source
              ? escapeHTML(q.source.type) + ' · ' + escapeHTML(q.source.short) + ' · 第 ' + escapeHTML(q.sourceNo) + ' 题 · ' +
                '<a href="' + escapeHTML(q.source.url) + '" target="_blank" rel="noopener noreferrer">出处</a>' +
                (q.source.analysisUrl
                  ? ' · <a href="' + escapeHTML(q.source.analysisUrl) + '" target="_blank" rel="noopener noreferrer">官方解析</a>'
                  : '')
              : '来源未标注') + '</div></article>';
        }).join('') + '</div></section>'
      : '<section class="result-section"><div class="empty-state" style="padding:36px 20px">' +
        '<span class="empty-icon">' + icon('check') + '</span><h3>本组全对</h3>' +
        '<p>没有需要回看的错题，可以挑战更高难度或开始下一组。</p></div></section>';

    els.resultRoot.innerHTML =
      '<div class="result-hero">' +
        '<div class="score-ring" style="--score:' + accuracy + '">' +
          '<div class="score-ring-inner"><strong>' + accuracy + '</strong><span>得分 / 100</span></div>' +
        '</div>' +
        '<div class="result-copy"><p class="eyebrow">' + modeLabel + ' · 已完成</p>' +
          '<h2><span>' + headline[0] + '，</span><span>' + headline[1] + '</span></h2><p>' + message + '</p>' +
          '<div class="result-actions">' +
            '<button class="btn btn-primary" data-result="retry">' + icon('refresh') + '再来一组</button>' +
            (wrongQuestions.length ? '<button class="btn btn-ghost-light" data-result="review-wrong">只练错题 · ' + wrongQuestions.length + '</button>' : '') +
            '<button class="btn btn-ghost-light" data-result="home">返回首页</button>' +
          '</div></div>' +
      '</div>' +
      '<div class="result-stats">' +
        '<div class="result-stat"><span>答对</span><strong>' + correct + '<small> / ' + total + ' 题</small></strong></div>' +
        '<div class="result-stat"><span>正确率</span><strong>' + accuracy + '<small>%</small></strong></div>' +
        '<div class="result-stat"><span>用时</span><strong style="font-size:18px">' + formatDuration(duration) + '</strong></div>' +
        '<div class="result-stat"><span>错题</span><strong>' + wrongQuestions.length + '<small> 题</small></strong></div>' +
      '</div>' +
      wrongMarkup +
      '<div style="display:flex;justify-content:center;margin-top:30px">' +
        '<button class="btn btn-quiet" data-result="wrong-book">' + icon('book') + '打开错题本</button>' +
      '</div>';
  }

  function retrySession() {
    if (!session) return;
    const finishedSession = session;
    switch (finishedSession.mode) {
      case 'daily':
        startRandom(10);
        break;
      case 'unit':
        startUnit(finishedSession.unitId);
        break;
      case 'wrong':
        startWrong();
        break;
      case 'fav':
        startFavorites();
        break;
      case 'exam':
        startExam();
        break;
      case 'examset':
        startExamSet(finishedSession.setId);
        break;
      case 'mockset':
        startExamSet(finishedSession.setId);
        break;
      case 'realmix':
        startRealMix();
        break;
      case 'mockmix':
        startMockMix();
        break;
      case 'review':
      case 'single':
        startCustom(finishedSession.questions, finishedSession.mode === 'single' ? 'single' : 'review',
          finishedSession.mode === 'single' ? '单题精练' : '错题回顾');
        break;
      default:
        startRandom(10);
    }
  }

  /* =======================================================
     Library
     ======================================================= */

  function libraryItems() {
    if (libraryTab === 'fav') {
      return Object.keys(state.favorites).map(function (id) {
        return { q: QUESTION_MAP[id], meta: state.favorites[id] };
      }).filter(function (item) {
        return item.q && (libraryUnit === 'all' || item.q.unit === libraryUnit);
      });
    }
    return Object.keys(state.wrong).map(function (id) {
      return { q: QUESTION_MAP[id], meta: state.wrong[id] };
    }).filter(function (item) {
      return item.q && (libraryUnit === 'all' || item.q.unit === libraryUnit);
    });
  }

  function sortLibrary(items) {
    const sort = els.librarySort.value;
    return items.slice().sort(function (a, b) {
      if (sort === 'wrong') {
        return (b.meta.count || 0) - (a.meta.count || 0);
      }
      if (sort === 'unit') {
        return UNIT_ORDER[a.q.unit] - UNIT_ORDER[b.q.unit] || a.q.id.localeCompare(b.q.id);
      }
      const aTime = a.meta.lastAt || a.meta.addedAt || 0;
      const bTime = b.meta.lastAt || b.meta.addedAt || 0;
      return bTime - aTime;
    });
  }

  function populateLibraryUnits() {
    if (els.libraryUnit.options.length > 1) return;
    const fragment = UNITS.map(function (unit) {
      return '<option value="' + unit.id + '">' + escapeHTML(unit.module + ' · ' + unit.name) + '</option>';
    }).join('');
    els.libraryUnit.insertAdjacentHTML('beforeend', fragment);
  }

  function renderLibraryHeading() {
    const heading = document.querySelector('#view-wrong .page-heading h2');
    const desc = document.querySelector('#view-wrong .page-desc');
    const button = document.getElementById('btn-review-all');
    if (libraryTab === 'fav') {
      heading.textContent = '收藏夹';
      desc.textContent = '收藏的题不一定是错题，但通常值得再看一眼。';
      button.querySelector('span').textContent = '复习收藏';
    } else {
      heading.textContent = '错题本';
      desc.textContent = '答错的题会自动收进来。同一道题连续答对两次，就算真正掌握。';
      button.querySelector('span').textContent = '重练全部';
    }
  }

  function renderLibrary() {
    populateLibraryUnits();
    renderLibraryHeading();
    updateBadges();
    const items = sortLibrary(libraryItems());
    els.libraryCount.textContent = items.length ? '共 ' + items.length + ' 道' : '';
    if (!items.length) {
      const isFav = libraryTab === 'fav';
      els.libraryList.innerHTML = '<div class="empty-state"><span class="empty-icon">' + icon(isFav ? 'bookmark' : 'book') + '</span>' +
        '<h3>' + (isFav ? '还没有收藏题目' : '错题本是空的') + '</h3>' +
        '<p>' + (isFav ? '答题时点击右上角的“收藏”，就能把题目留在这里。' : '做错的题会自动出现在这里；也可以先去完成一组练习。') + '</p>' +
        '<button class="btn btn-primary" data-action="start-random">去刷十题</button></div>';
      return;
    }

    els.libraryList.innerHTML = items.map(function (item) {
      const q = item.q;
      const unit = UNIT_MAP[q.unit];
      const selected = item.meta.lastSelected || [];
      const isFav = libraryTab === 'fav';
      const record = state.records[q.id];
      return '<article class="library-item">' +
        '<div class="lib-top"><span class="tag type">' + questionTypeLabel(q) + '</span>' +
          '<span class="tag module">' + escapeHTML(unit.module) + '</span>' +
          '<span class="tag">' + escapeHTML(unit.name) + '</span>' +
          '<span class="tag">' + escapeHTML(q.topic) + '</span>' +
          '<span class="tag source ' + sourceClass(q) + '">' + escapeHTML(sourceName(q)) + '</span>' +
          (!isFav && item.meta.count ? '<span class="lib-wrong-count">做错 ' + item.meta.count + ' 次</span>' : '') +
        '</div>' +
        '<p class="lib-stem">' + escapeHTML(q.stem) + '</p>' +
        '<div class="lib-answers">' +
          (!isFav ? '<div class="lib-answer bad">' + (selected.length ? '上次错选' : '上次作答') + '：<strong>' + (selected.length ? answerLetters(selected) : '未作答') + '</strong></div>' : '') +
          '<div class="lib-answer good">正确答案：<strong>' + answerLetters(q.answer) + '</strong></div>' +
          (isFav && record ? '<div class="lib-answer">最近作答：' + (record.lastCorrect ? '正确' : '错误') + '</div>' : '') +
        '</div>' +
        '<p class="lib-source">' + (q.source
          ? escapeHTML(q.source.short) + ' · 第 ' + escapeHTML(q.sourceNo) + ' 题'
          : '来源未标注') + '</p>' +
        '<details class="lib-explain"><summary>查看解析</summary><p>' + escapeHTML(q.explain) + '</p></details>' +
        '<div class="lib-actions">' +
          '<button class="btn btn-quiet" data-lib-action="review" data-id="' + q.id + '">' + icon('refresh') + '再练一次</button>' +
          '<button class="btn btn-danger" data-lib-action="remove" data-id="' + q.id + '">' + icon('trash') +
          (isFav ? '取消收藏' : '移出错题本') + '</button>' +
        '</div></article>';
    }).join('');
  }

  function renderLibraryIfVisible() {
    if (viewName === 'wrong') renderLibrary();
  }

  function removeLibraryItem(qid) {
    if (libraryTab === 'fav') {
      delete state.favorites[qid];
      showToast('已取消收藏');
    } else {
      delete state.wrong[qid];
      showToast('已移出错题本');
    }
    saveState();
    updateBadges();
    renderLibrary();
  }

  /* =======================================================
     Stats
     ======================================================= */

  function renderStats() {
    const seen = totalSeen();
    const correct = totalCorrect();
    const accuracy = overallAccuracy();
    const streak = calcStreak();
    const days = activeDayCount();
    const wc = wrongCount();
    const history = state.history;

    const weeks = [];
    for (let offset = 6; offset >= 0; offset -= 1) {
      const key = shiftDateKey(dateKey(), -offset);
      const d = new Date(key + 'T00:00:00');
      weeks.push({
        key: key,
        label: offset === 0 ? '今天' : ['日', '一', '二', '三', '四', '五', '六'][d.getDay()],
        count: state.daily[key] ? state.daily[key].total : 0,
        correct: state.daily[key] ? state.daily[key].correct : 0
      });
    }
    const maxWeek = Math.max(1, ...weeks.map(function (d) { return d.count; }));
    const chart = '<div class="week-chart">' + weeks.map(function (d, index) {
      const height = d.count ? Math.max(7, Math.round((d.count / maxWeek) * 100)) : 2;
      return '<div class="bar-col ' + (index === 6 ? 'is-today' : '') + (d.count ? '' : ' is-empty') + '">' +
        '<span class="bar-count">' + (d.count || '') + '</span>' +
        '<span class="bar" style="height:' + height + '%"></span>' +
        '<span class="bar-label">' + d.label + '</span></div>';
    }).join('') + '</div>';

    const mastery = UNITS.map(function (unit) {
      const qs = unitQuestions(unit.id);
      let attempts = 0;
      let right = 0;
      qs.forEach(function (q) {
        const record = state.records[q.id];
        if (record) {
          attempts += record.seen || 0;
          right += record.correct || 0;
        }
      });
      return { unit: unit, pct: attempts ? Math.round((right / attempts) * 100) : null, attempts: attempts };
    }).sort(function (a, b) {
      if (a.pct === null && b.pct === null) return UNIT_ORDER[a.unit.id] - UNIT_ORDER[b.unit.id];
      if (a.pct === null) return 1;
      if (b.pct === null) return -1;
      return a.pct - b.pct;
    });

    const masteryRows = mastery.map(function (item) {
      const low = item.pct !== null && item.pct < 60;
      return '<div class="mastery-row' + (low ? ' is-low' : '') + '">' +
        '<span class="mastery-name" title="' + escapeHTML(item.unit.name) + '">' + escapeHTML(item.unit.name) + '</span>' +
        '<span class="mastery-track"><span style="width:' + (item.pct || 0) + '%"></span></span>' +
        '<span class="mastery-value">' + (item.pct === null ? '—' : item.pct + '%') + '</span></div>';
    }).join('');

    const achievements = [
      { name: '初读青简', desc: '完成第一道题', ok: seen >= 1, icon: 'spark' },
      { name: '五十题', desc: '累计答题 50 道', ok: seen >= 50, icon: 'pen' },
      { name: '百题斩', desc: '累计答题 100 道', ok: seen >= 100, icon: 'book' },
      { name: '稳扎稳打', desc: '答满 20 题且正确率 ≥ 80%', ok: seen >= 20 && accuracy >= 80, icon: 'target' },
      { name: '七日不辍', desc: '连续练习 7 天', ok: streak >= 7, icon: 'flame' },
      { name: '错题清零', desc: '答满 10 题且错题本清空', ok: seen >= 10 && wc === 0, icon: 'check' }
    ];
    const achievementRows = achievements.map(function (item) {
      return '<div class="achievement' + (item.ok ? '' : ' is-locked') + '"><span class="achievement-icon">' + icon(item.icon) + '</span>' +
        '<div><strong>' + item.name + '</strong><span>' + item.desc + '</span></div></div>';
    }).join('');

    const historyRows = history.slice(0, 8).map(function (row) {
      const meta = MODE_META[row.mode] ? MODE_META[row.mode].label : '练习';
      return '<div class="history-row"><div class="history-name"><strong>' + escapeHTML(row.title) + '</strong>' +
        '<span>' + formatShortDate(row.finishedAt) + '</span></div>' +
        '<span class="history-mode">' + meta + '</span>' +
        '<span class="history-score">' + row.correct + ' / ' + row.total + ' <small>题</small></span>' +
        '<span class="history-date">' + formatDuration(row.durationSec) + '</span></div>';
    }).join('');

    els.statsRoot.innerHTML =
      '<div class="stats-overview">' +
        '<div class="overview-card"><p>累计答题</p><strong>' + seen + '<small> 题</small></strong><span>学习 ' + days + ' 天</span></div>' +
        '<div class="overview-card"><p>总正确率</p><strong>' + accuracy + '<small>%</small></strong><span>答对 ' + correct + ' 题</span></div>' +
        '<div class="overview-card"><p>连续练习</p><strong>' + streak + '<small> 天</small></strong><span>保持节奏</span></div>' +
        '<div class="overview-card"><p>待复习</p><strong>' + wc + '<small> 题</small></strong><span>来自错题本</span></div>' +
      '</div>' +
      '<div class="dashboard-grid">' +
        '<section class="panel"><div class="panel-head"><h3>近七天答题量</h3><span>每天 0 点刷新</span></div>' + chart + '</section>' +
        '<section class="panel"><div class="panel-head"><h3>单元掌握度</h3><span>按正确率从低到高</span></div>' +
        '<div class="mastery-list">' + masteryRows + '</div></section>' +
      '</div>' +
      '<div class="dashboard-grid">' +
        '<section class="panel"><div class="panel-head"><h3>练习记录</h3><span>最近 ' + Math.min(8, history.length) + ' 次</span></div>' +
        '<div class="history-list">' + (historyRows || '<div class="recent-empty">还没有练习记录。</div>') + '</div></section>' +
        '<section class="panel"><div class="panel-head"><h3>成就</h3><span>' +
        achievements.filter(function (a) { return a.ok; }).length + ' / ' + achievements.length + ' 已解锁</span></div>' +
        '<div class="achievement-grid">' + achievementRows + '</div></section>' +
      '</div>';
  }

  /* =======================================================
     Navigation
     ======================================================= */

  function closeMobileNav() {
    els.sidebar.classList.remove('is-open');
    els.navScrim.hidden = true;
    if (els.drawer.hidden && els.modalRoot.hidden) document.body.style.overflow = '';
  }

  function openMobileNav() {
    els.sidebar.classList.add('is-open');
    els.navScrim.hidden = false;
    document.body.style.overflow = 'hidden';
  }

  function showView(name) {
    if (name === 'result' && !session) name = 'home';
    if (name === 'practice') {
      if (session && !session.finished) renderPractice();
      else renderPracticeEntry();
    }
    if (name === 'home') renderHome();
    if (name === 'exams') renderExams();
    if (name === 'wrong') renderLibrary();
    if (name === 'stats') renderStats();
    if (name === 'result') renderResult();

    viewName = name;
    document.querySelectorAll('.view').forEach(function (view) {
      view.classList.toggle('is-active', view.dataset.view === name);
    });
    const activeNav = name === 'result'
      ? (session && ['examset', 'mockset', 'realmix', 'mockmix'].indexOf(session.mode) !== -1 ? 'exams' : 'practice')
      : name;
    document.querySelectorAll('.nav-item').forEach(function (item) {
      item.classList.toggle('is-active', item.dataset.nav === activeNav);
    });
    const titles = {
      home: '今日读史',
      practice: '刷题',
      exams: '真题',
      result: '练习结果',
      wrong: '错题本',
      stats: '学情'
    };
    els.topbarTitle.textContent = titles[name] || '青简';
    closeMobileNav();
    window.scrollTo({ top: 0, behavior: 'auto' });
  }

  function goTo(name) {
    showView(name);
  }

  /* =======================================================
     Modals & toast
     ======================================================= */

  function openModal(config) {
    els.modalKicker.textContent = config.kicker || '青简';
    els.modalTitle.textContent = config.title || '';
    els.modalBody.innerHTML = config.body || '';
    els.modalFoot.innerHTML = config.foot || '';
    els.modalRoot.hidden = false;
    document.body.style.overflow = 'hidden';
    if (config.onMount) config.onMount();
  }

  function closeModal() {
    els.modalRoot.hidden = true;
    els.modalBody.innerHTML = '';
    els.modalFoot.innerHTML = '';
    modalConfirmAction = null;
    if (els.drawer.hidden) document.body.style.overflow = '';
  }

  function showConfirm(config) {
    modalConfirmAction = config.onConfirm || null;
    openModal({
      kicker: config.kicker || '请确认',
      title: config.title,
      body: '<div class="modal-icon">' + icon(config.icon || 'refresh') + '</div><p>' + escapeHTML(config.message) + '</p>',
      foot: '<button class="btn btn-quiet" data-close-modal>取消</button>' +
        '<button class="btn ' + (config.danger ? 'btn-danger' : 'btn-primary') + '" data-modal-confirm>' +
        escapeHTML(config.confirmText || '确定') + '</button>'
    });
  }

  function openSettings() {
    const goal = goalValue();
    openModal({
      kicker: '偏好',
      title: '学习设置',
      body: '<div class="setting-group"><div class="setting-label"><strong>每日目标</strong><span>每天计划完成多少题</span></div>' +
        '<div class="choice-row">' + [10, 20, 30, 50].map(function (value) {
          return '<button class="choice-chip' + (goal === value ? ' is-active' : '') + '" data-goal="' + value + '">' + value + ' 题</button>';
        }).join('') + '</div></div>' +
        '<div class="setting-group"><div class="setting-label"><strong>数据保存</strong><span>仅存于本机</span></div>' +
        '<p style="margin:0">答题记录、错题本和收藏都保存在当前浏览器的 localStorage 中，不会上传到网络。清除浏览器数据会同时清除记录。</p></div>' +
        '<div class="setting-group danger-zone"><div><strong>清除学习记录</strong><p>删除全部答题、错题、收藏与历史。</p></div>' +
        '<button class="btn btn-danger" data-modal-reset>清除</button></div>',
      foot: '<button class="btn btn-primary" data-close-modal>完成</button>'
    });
  }

  function requestReset() {
    showConfirm({
      kicker: '危险操作',
      title: '清除全部学习记录？',
      message: '答题记录、错题本、收藏和练习历史都会被删除，且无法恢复。',
      confirmText: '确认清除',
      danger: true,
      icon: 'trash',
      onConfirm: function () {
        resetProgress();
        showToast('学习记录已清除');
        if (viewName === 'stats') renderStats();
        if (viewName === 'wrong') renderLibrary();
        if (viewName === 'practice' && !session) renderPracticeEntry();
      }
    });
  }

  function showToast(message) {
    els.toastText.textContent = message;
    els.toast.classList.add('is-show');
    if (toastTimer) clearTimeout(toastTimer);
    toastTimer = setTimeout(function () {
      els.toast.classList.remove('is-show');
    }, 2400);
  }

  /* =======================================================
     Event wiring
     ======================================================= */

  document.addEventListener('click', function (event) {
    const nav = event.target.closest('[data-nav]');
    if (nav) {
      event.preventDefault();
      goTo(nav.dataset.nav);
      return;
    }

    const filter = event.target.closest('[data-filter]');
    if (filter) {
      homeFilter = filter.dataset.filter;
      document.querySelectorAll('#unit-filter button').forEach(function (btn) {
        btn.classList.toggle('is-active', btn === filter);
      });
      renderUnitGrid();
      return;
    }

    const unit = event.target.closest('[data-unit]');
    if (unit) {
      startUnit(unit.dataset.unit);
      return;
    }

    const examSet = event.target.closest('[data-exam-set]');
    if (examSet) {
      startExamSet(examSet.dataset.examSet);
      return;
    }

    const examFilterButton = event.target.closest('[data-exam-filter]');
    if (examFilterButton) {
      examCategory = examFilterButton.dataset.examFilter;
      renderExams();
      return;
    }

    const action = event.target.closest('[data-action]');
    if (action) {
      const type = action.dataset.action;
      if (type === 'scroll-units') {
        document.getElementById('units-section').scrollIntoView({ behavior: 'smooth', block: 'start' });
      } else if (type === 'start-daily') {
        startDaily();
      } else if (type === 'start-random') {
        startRandom(10);
      } else if (type === 'practice-wrong') {
        startWrong();
      } else if (type === 'practice-fav') {
        startFavorites();
      } else if (type === 'start-exam') {
        startExam();
      } else if (type === 'start-real-mix') {
        startRealMix();
      } else if (type === 'start-mock-mix') {
        startMockMix();
      }
      return;
    }
  });

  els.practiceRoot.addEventListener('click', function (event) {
    const option = event.target.closest('[data-option]');
    if (option) {
      selectOption(Number(option.dataset.option));
      return;
    }
    const trigger = event.target.closest('[data-act]');
    if (!trigger) return;
    const action = trigger.dataset.act;
    if (action === 'exit') requestExitPractice();
    else if (action === 'open-drawer') openDrawer();
    else if (action === 'favorite') toggleFavoriteCurrent();
    else if (action === 'submit') submitCurrentAnswer();
    else if (action === 'next') nextQuestion();
    else if (action === 'prev') prevQuestion();
    else if (action === 'finish') requestFinishPractice();
    else if (action === 'exam-submit') submitExam(false);
    else if (action === 'jump') jumpToQuestion(Number(trigger.dataset.index));
  });

  els.resultRoot.addEventListener('click', function (event) {
    const button = event.target.closest('[data-result]');
    if (!button) return;
    const action = button.dataset.result;
    if (action === 'retry') retrySession();
    else if (action === 'review-wrong') {
      const wrongQs = session.questions.filter(function (q) { return !session.results[q.id]; });
      startCustom(wrongQs, 'review', '错题回顾');
    } else if (action === 'home') {
      goTo('home');
    } else if (action === 'wrong-book') {
      libraryTab = 'wrong';
      els.libraryTabs.querySelectorAll('button').forEach(function (btn) {
        btn.classList.toggle('is-active', btn.dataset.tab === 'wrong');
      });
      goTo('wrong');
    }
  });

  els.libraryTabs.addEventListener('click', function (event) {
    const tab = event.target.closest('[data-tab]');
    if (!tab) return;
    libraryTab = tab.dataset.tab;
    libraryUnit = 'all';
    els.libraryUnit.value = 'all';
    els.libraryTabs.querySelectorAll('button').forEach(function (btn) {
      btn.classList.toggle('is-active', btn === tab);
    });
    renderLibrary();
  });

  els.libraryUnit.addEventListener('change', function () {
    libraryUnit = els.libraryUnit.value;
    renderLibrary();
  });

  els.librarySort.addEventListener('change', renderLibrary);

  document.addEventListener('change', function (event) {
    if (event.target && event.target.id === 'exam-year') {
      examYear = event.target.value;
      renderExams();
    }
  });

  els.libraryList.addEventListener('click', function (event) {
    const button = event.target.closest('[data-lib-action]');
    if (!button) return;
    const qid = button.dataset.id;
    if (button.dataset.libAction === 'review') {
      const q = QUESTION_MAP[qid];
      if (q) startCustom([q], 'single', '单题精练');
    } else if (button.dataset.libAction === 'remove') {
      removeLibraryItem(qid);
    }
  });

  document.getElementById('btn-review-all').addEventListener('click', function () {
    const items = sortLibrary(libraryItems());
    if (!items.length) {
      showToast(libraryTab === 'fav' ? '还没有收藏题目' : '错题本是空的');
      return;
    }
    startCustom(items.map(function (item) { return item.q; }), libraryTab === 'fav' ? 'fav' : 'wrong',
      libraryTab === 'fav' ? '收藏复习' : '错题重练');
  });

  document.getElementById('btn-daily').addEventListener('click', startDaily);
  document.getElementById('btn-random').addEventListener('click', function () { startRandom(10); });
  document.getElementById('btn-settings').addEventListener('click', openSettings);
  document.getElementById('btn-avatar').addEventListener('click', openSettings);
  document.getElementById('btn-mobile-menu').addEventListener('click', openMobileNav);
  els.navScrim.addEventListener('click', closeMobileNav);

  document.getElementById('btn-stats-reset').addEventListener('click', requestReset);

  document.getElementById('btn-drawer-close').addEventListener('click', closeDrawer);
  document.getElementById('btn-drawer-close-2').addEventListener('click', closeDrawer);
  els.drawerScrim.addEventListener('click', closeDrawer);
  document.getElementById('btn-drawer-submit').addEventListener('click', function () {
    closeDrawer();
    submitExam(false);
  });
  els.drawerGrid.addEventListener('click', function (event) {
    const dot = event.target.closest('[data-act="jump"]');
    if (dot) jumpToQuestion(Number(dot.dataset.index));
  });

  els.modalRoot.addEventListener('click', function (event) {
    if (event.target.closest('[data-close-modal]')) {
      closeModal();
      return;
    }
    if (event.target.closest('[data-modal-confirm]')) {
      const action = modalConfirmAction;
      closeModal();
      if (action) action();
      return;
    }
    if (event.target.closest('[data-modal-reset]')) {
      closeModal();
      requestReset();
      return;
    }
    const goal = event.target.closest('[data-goal]');
    if (goal) {
      state.settings.goal = Number(goal.dataset.goal);
      saveState();
      updateGlobalChrome();
      els.modalRoot.querySelectorAll('[data-goal]').forEach(function (chip) {
        chip.classList.toggle('is-active', chip === goal);
      });
      return;
    }
  });

  document.addEventListener('keydown', function (event) {
    if (event.key === 'Escape') {
      if (!els.modalRoot.hidden) closeModal();
      else if (!els.drawer.hidden) closeDrawer();
      else if (els.sidebar.classList.contains('is-open')) closeMobileNav();
      return;
    }
    if (!els.modalRoot.hidden || !els.drawer.hidden) return;
    if (viewName !== 'practice' || !session || session.finished) return;
    if (event.metaKey || event.ctrlKey || event.altKey) return;
    const target = event.target;
    if (target && target.closest && target.closest('input, textarea, select')) return;

    const q = currentQuestion();
    const submitted = isQuestionSubmitted(q);
    const key = event.key.toLowerCase();
    const letterIndex = ['a', 'b', 'c', 'd'].indexOf(key);
    const numberIndex = ['1', '2', '3', '4'].indexOf(key);

    if (letterIndex !== -1 || numberIndex !== -1) {
      const index = letterIndex !== -1 ? letterIndex : numberIndex;
      if (!submitted) selectOption(index);
      event.preventDefault();
      return;
    }

    if (key === 'f') {
      toggleFavoriteCurrent();
      event.preventDefault();
      return;
    }

    if (event.key === 'Enter') {
      if (target && target.closest && target.closest('[data-option]')) {
        submitCurrentAnswer();
        event.preventDefault();
        return;
      }
      if (target && target.closest && target.closest('button, a')) return;
      if (session.mode === 'exam') {
        if (session.index < session.questions.length - 1) nextQuestion();
        else submitExam(false);
      } else if (submitted) {
        nextQuestion();
      } else {
        submitCurrentAnswer();
      }
      event.preventDefault();
      return;
    }

    if (event.key === 'ArrowRight') {
      if (session.mode === 'exam' || submitted) {
        nextQuestion();
        event.preventDefault();
      }
    } else if (event.key === 'ArrowLeft') {
      if (session.mode === 'exam' && session.index > 0) {
        prevQuestion();
        event.preventDefault();
      }
    }
  });

  /* =======================================================
     Init
     ======================================================= */

  function init() {
    const invalid = QUESTIONS.filter(function (q) {
      return !q.id || !UNIT_MAP[q.unit] || !Array.isArray(q.answer) || !q.answer.length ||
        !Array.isArray(q.options) || q.answer.some(function (i) { return i < 0 || i >= q.options.length; });
    });
    if (invalid.length) console.warn('题库校验未通过：', invalid);

    saveState();
    const collectionNote = document.querySelector('.sidebar-foot p');
    if (collectionNote) collectionNote.textContent = '收录 ' + QUESTIONS.length + ' 题 · 离线可用';
    renderHome();
    updateBadges();
    showView('home');
  }

  init();
})();
