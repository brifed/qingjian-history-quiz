/* 题库元数据：单元、时代与题量 */
(function () {
  const units = [
    {
      id: 'cn-01', module: '中国史', book: '纲要上', name: '先秦',
      subtitle: '中华文明起源与早期国家', period: '约170万年前—前221年'
    },
    {
      id: 'cn-02', module: '中国史', book: '纲要上', name: '秦汉',
      subtitle: '统一多民族国家的建立与巩固', period: '前221—220年'
    },
    {
      id: 'cn-03', module: '中国史', book: '纲要上', name: '魏晋隋唐',
      subtitle: '民族交融与繁荣开放', period: '220—907年'
    },
    {
      id: 'cn-04', module: '中国史', book: '纲要上', name: '辽宋夏金元',
      subtitle: '政权并立与经济文化发展', period: '916—1368年'
    },
    {
      id: 'cn-05', module: '中国史', book: '纲要上', name: '明清',
      subtitle: '统一多民族国家的巩固与危机', period: '1368—1840年'
    },
    {
      id: 'cn-06', module: '中国史', book: '纲要上', name: '晚清',
      subtitle: '内忧外患与救亡图存', period: '1840—1912年'
    },
    {
      id: 'cn-07', module: '中国史', book: '纲要上', name: '民国与国民革命',
      subtitle: '辛亥革命与思想解放', period: '1912—1927年'
    },
    {
      id: 'cn-08', module: '中国史', book: '纲要上', name: '新民主主义革命',
      subtitle: '中国共产党领导革命走向胜利', period: '1919—1949年'
    },
    {
      id: 'cn-09', module: '中国史', book: '纲要上', name: '中华人民共和国',
      subtitle: '社会主义建设与改革开放', period: '1949年至今'
    },
    {
      id: 'wd-01', module: '世界史', book: '纲要下', name: '古代与中古世界',
      subtitle: '多元文明与中古世界', period: '远古—15世纪'
    },
    {
      id: 'wd-02', module: '世界史', book: '纲要下', name: '走向近代',
      subtitle: '资本主义的产生与发展', period: '14—18世纪'
    },
    {
      id: 'wd-03', module: '世界史', book: '纲要下', name: '工业革命与资本主义',
      subtitle: '工业革命与资本主义制度扩展', period: '18世纪60年代—19世纪末'
    },
    {
      id: 'wd-04', module: '世界史', book: '纲要下', name: '殖民体系与民族独立',
      subtitle: '世界殖民体系与亚非拉民族独立', period: '19世纪—20世纪'
    },
    {
      id: 'wd-05', module: '世界史', book: '纲要下', name: '两次世界大战与冷战',
      subtitle: '战争、革命与国际秩序', period: '1914—1991年'
    },
    {
      id: 'wd-06', module: '世界史', book: '纲要下', name: '当代世界',
      subtitle: '当代发展与全球问题', period: '1991年至今'
    },
    {
      id: 'gk-new', module: '真题', book: '2020—2026', name: '新高考真题',
      subtitle: '各省新高考历史选择题', period: '2020—2026年'
    },
    {
      id: 'sd-old', module: '真题', book: '2007—2015', name: '山东旧高考',
      subtitle: '山东文综历史自主命题选择题', period: '2007—2015年'
    },
    {
      id: 'sd-mock', module: '真题', book: '2025—2026', name: '山东模拟',
      subtitle: '山东高三模拟历史选择题', period: '2025—2026年'
    }
  ];

  const examSets = (window.EXAM_SETS || [])
    .concat(window.GENERATED_EXAM_SETS || []);
  const examSetMap = {};
  examSets.forEach(function (set) {
    examSetMap[set.id] = set;
    set.count = 0;
  });

  const examQuestions = (window.EXAM_QUESTIONS || [])
    .concat(window.GENERATED_QUESTIONS || [])
    .concat(window.BASE_ADD_QUESTIONS || []);
  examQuestions.forEach(function (q) {
    q.source = examSetMap[q.sourceId] || null;
    if (q.source) q.source.count += 1;
  });

  const questions = examQuestions;
  const counts = {};
  questions.forEach(function (q) {
    counts[q.unit] = (counts[q.unit] || 0) + 1;
  });
  const activeUnits = units.filter(function (u) {
    return (counts[u.id] || 0) > 0;
  });
  activeUnits.forEach(function (u) {
    u.count = counts[u.id] || 0;
  });

  const realCount = examQuestions.filter(function (q) {
    return q.source && q.source.type === '高考真题';
  }).length;
  const mockCount = examQuestions.filter(function (q) {
    return q.source && q.source.type === '模拟题';
  }).length;

  window.QUIZ_DATA = {
    units: activeUnits,
    questions: questions,
    total: questions.length,
    examSets: examSets,
    examQuestions: examQuestions,
    realCount: realCount,
    mockCount: mockCount,
    sourcedCount: examQuestions.length
  };
})();
