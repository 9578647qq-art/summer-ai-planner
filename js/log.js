import { openDB, initKids, getKid, getWeekLogs, getAllLogs, getTodayRecords } from './db.js';
import { TASK_META, TASK_ORDER, TIME_PERIODS } from './constants.js';

const DAY_LABELS = ['一', '二', '三', '四', '五', '六', '日'];

// Dual-path ability thresholds: streak OR totalTasks
const ABILITIES = [
  { name: '数据感知', streak: 0, totalTasks: 0, desc: '开始收集你的第一份成长数据' },
  { name: '规律识别', streak: 7, totalTasks: 35, desc: 'AI 识别出你的日常节奏' },
  { name: '智能涌现', streak: 21, totalTasks: 105, desc: 'AI 能主动提醒和推荐' },
  { name: '完整形态', streak: 42, totalTasks: 210, desc: 'AI 伙伴进化到最终形态' },
];

let db, kid;

async function init() {
  const params = new URLSearchParams(window.location.search);
  const kidId = parseInt(params.get('kid')) || 1;

  db = await openDB();
  await initKids(db);
  kid = await getKid(db, kidId);

  renderTodayRecords();
  renderHeatmap();
  renderAbilities();
  renderComparison();
}

async function renderTodayRecords() {
  const container = document.getElementById('today-records');
  if (!container) return;
  try {
    const records = await getTodayRecords(db, kid.id);
    if (records.length === 0) {
      container.innerHTML = '<div class="text-caption">今日暂无完成记录</div>';
      return;
    }
    container.innerHTML = records.map(r => {
      const meta = TASK_META[r.taskType] || TASK_META.reading;
      const time = r.doneAt ? new Date(r.doneAt).toLocaleTimeString('zh-CN', { hour: '2-digit', minute: '2-digit' }) : '';
      const periodLabel = TIME_PERIODS[r.timePeriod] ? TIME_PERIODS[r.timePeriod].label : '';
      return `
        <div class="record-item">
          <span class="r-time">${time}</span>
          <span>${meta.emoji}</span>
          <span class="r-content">${r.content || meta.label}</span>
          <span class="r-period">${periodLabel}</span>
          <span>✅</span>
        </div>
      `;
    }).join('');
  } catch (e) {
    container.innerHTML = '<div class="text-caption">加载失败</div>';
  }
}

async function renderHeatmap() {
  const { dates, logs } = await getWeekLogs(db, kid.id);
  const grid = document.getElementById('heatmap-grid');

  // Header row
  grid.innerHTML = '<div></div>' + DAY_LABELS.map(d =>
    `<div class="heatmap-header">${d}</div>`
  ).join('');

  // Task rows
  let totalDone = 0;
  let totalPossible = 0;
  const dayCounts = DAY_LABELS.map(() => 0);
  const dayDones = DAY_LABELS.map(() => 0);

  TASK_ORDER.forEach(taskType => {
    const meta = TASK_META[taskType];
    grid.innerHTML += `<div class="heatmap-label">${meta.emoji} ${meta.label}</div>`;

    dates.forEach((date, di) => {
      const log = logs.find(l => l.date === date && l.taskType === taskType);
      const done = log && log.status === 'done';
      totalPossible++;
      if (done) {
        totalDone++;
        dayDones[di]++;
      }
      dayCounts[di]++;
      grid.innerHTML += `
        <div class="heatmap-dot ${done ? '' : 'empty'}"
             style="${done ? `background:${meta.color};box-shadow:0 0 12px ${meta.color}66;width:20px;height:20px` : ''}">
        </div>`;
    });
  });

  const rate = totalPossible > 0 ? Math.round((totalDone / totalPossible) * 100) : 0;
  const bestDayIdx = dayDones.indexOf(Math.max(...dayDones));
  document.getElementById('heatmap-rate').textContent = `完成率: ${rate}%`;
  document.getElementById('heatmap-best').textContent =
    `最佳: 周${DAY_LABELS[bestDayIdx]}`;
}

function renderAbilities() {
  const tree = document.getElementById('ability-tree');
  tree.innerHTML = ABILITIES.map((a, i) => {
    // Dual-path check: unlocked if either streak OR totalTasks meets threshold
    const unlocked = kid.streak >= a.streak || kid.totalTasks >= a.totalTasks;
    const streakRemaining = Math.max(0, a.streak - kid.streak);
    const tasksRemaining = Math.max(0, a.totalTasks - kid.totalTasks);
    const remaining = Math.min(streakRemaining, tasksRemaining);
    return `
      <div class="ability-node">
        <div class="ability-dot ${unlocked ? 'unlocked' : 'locked'}">
          ${unlocked ? '✅' : '🔒'}
        </div>
        <div class="ability-info">
          <div class="ability-name">${a.name}</div>
          <div class="ability-hint">
            ${unlocked ? a.desc : `还差 ${remaining} ${streakRemaining < tasksRemaining ? '天' : '个任务'} · ${a.desc}`}
          </div>
        </div>
      </div>
    `;
  }).join('');
}

async function renderComparison() {
  const comp = document.getElementById('comparison');

  try {
    const partner = await getKid(db, kid.partnerId);
    const myLogs = await getWeekLogs(db, kid.id);
    const partnerLogs = await getWeekLogs(db, kid.partnerId);

    const myDone = myLogs.logs.filter(l => l.status === 'done').length;
    const partnerDone = partnerLogs.logs.filter(l => l.status === 'done').length;
    const maxDone = Math.max(myDone, partnerDone, 1);

    const diff = myDone - partnerDone;

    comp.innerHTML = `
      <div class="comp-bar-wrap">
        <span class="comp-label">${kid.name}</span>
        <div class="comp-bar gege" style="width: ${(myDone / 35) * 100}%; min-width: fit-content;">
          ${myDone}
        </div>
      </div>
      <div class="comp-bar-wrap">
        <span class="comp-label">${partner.name}</span>
        <div class="comp-bar didi" style="width: ${(partnerDone / 35) * 100}%; min-width: fit-content;">
          ${partnerDone}
        </div>
      </div>
      <div class="comp-summary">
        本周差距: ${kid.name} ${diff > 0 ? '+' + diff : diff}
      </div>
    `;
  } catch (e) {
    comp.innerHTML = '<div class="text-caption">无法加载兄弟数据</div>';
  }
}

init();
