// Shared task metadata and AI evolution logic

const TASK_META = {
  reading:  { emoji: '📖', label: '阅读', color: '#f0c040' },
  exercise: { emoji: '🏃', label: '运动', color: '#f06040' },
  homework: { emoji: '✏️', label: '作业', color: '#9060f0' },
  chore:    { emoji: '🧹', label: '家务', color: '#40d0a0' },
  hobby:    { emoji: '🎨', label: '兴趣', color: '#f060a0' },
};

const TASK_ORDER = ['reading', 'exercise', 'homework', 'chore', 'hobby'];

// Dual-path AI evolution: streak OR totalTasks
// Stage 1: streak < 7   AND totalTasks < 35
// Stage 2: streak >= 7  OR  totalTasks >= 35
// Stage 3: streak >= 21 OR  totalTasks >= 105
// Stage 4: streak >= 42 OR  totalTasks >= 210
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

export { TASK_META, TASK_ORDER, calcAILevel, getLevelName };
