// Shared task metadata, time periods, and AI evolution logic

const TASK_META = {
  reading:  { emoji: '📖', label: '阅读', color: '#f0c040' },
  exercise: { emoji: '🏃', label: '运动', color: '#f06040' },
  homework: { emoji: '✏️', label: '作业', color: '#9060f0' },
  chore:    { emoji: '🧹', label: '家务', color: '#40d0a0' },
  hobby:    { emoji: '🎨', label: '兴趣', color: '#f060a0' },
};

const TASK_ORDER = ['reading', 'exercise', 'homework', 'chore', 'hobby'];

// Time period structure for daily schedule
const TIME_PERIODS = {
  morning:   { label: '🌅 早上', range: '06:00-08:00', order: 0 },
  forenoon:  { label: '☀️ 上午', range: '08:00-12:00', order: 1 },
  afternoon: { label: '🌤 下午', range: '14:00-17:00', order: 2 },
  evening:   { label: '🌙 晚上', range: '19:00-21:00', order: 3 },
};

const PERIOD_ORDER = ['morning', 'forenoon', 'afternoon', 'evening'];

// Default task templates for each kid — seeds their first schedule
const DEFAULT_TEMPLATES = [
  // 哥哥 (kidId=1)
  { kidId: 1, content: '晨读课文或古诗', timePeriod: 'morning', taskType: 'reading', sortOrder: 0, active: true },
  { kidId: 1, content: '暑假作业 2 页', timePeriod: 'forenoon', taskType: 'homework', sortOrder: 0, active: true },
  { kidId: 1, content: '运动 30 分钟', timePeriod: 'afternoon', taskType: 'exercise', sortOrder: 0, active: true },
  { kidId: 1, content: '做一件家务', timePeriod: 'afternoon', taskType: 'chore', sortOrder: 1, active: true },
  { kidId: 1, content: '自由阅读时间', timePeriod: 'evening', taskType: 'reading', sortOrder: 0, active: true },
  { kidId: 1, content: '兴趣练习', timePeriod: 'evening', taskType: 'hobby', sortOrder: 1, active: true },
  // 弟弟 (kidId=2)
  { kidId: 2, content: '晨读课文', timePeriod: 'morning', taskType: 'reading', sortOrder: 0, active: true },
  { kidId: 2, content: '暑假作业 1 页', timePeriod: 'forenoon', taskType: 'homework', sortOrder: 0, active: true },
  { kidId: 2, content: '户外运动 20 分钟', timePeriod: 'afternoon', taskType: 'exercise', sortOrder: 0, active: true },
  { kidId: 2, content: '收拾书桌', timePeriod: 'afternoon', taskType: 'chore', sortOrder: 1, active: true },
  { kidId: 2, content: '看绘本', timePeriod: 'evening', taskType: 'reading', sortOrder: 0, active: true },
  { kidId: 2, content: '画画或手工', timePeriod: 'evening', taskType: 'hobby', sortOrder: 1, active: true },
];

// Dual-path AI evolution: streak OR totalTasks
function calcAILevel(streak, totalTasks = 0) {
  if (streak >= 42 || totalTasks >= 210) return 4;
  if (streak >= 21 || totalTasks >= 105) return 3;
  if (streak >= 7 || totalTasks >= 35) return 2;
  return 1;
}

function getLevelName(kid) {
  const names = ['', '数据感知', '规律识别', '智能涌现', '完整形态'];
  const level = typeof kid === 'number' ? kid : calcAILevel(kid.streak, kid.totalTasks);
  return names[level];
}

export { TASK_META, TASK_ORDER, TIME_PERIODS, PERIOD_ORDER, DEFAULT_TEMPLATES, calcAILevel, getLevelName };
