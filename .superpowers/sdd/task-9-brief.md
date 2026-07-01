# AI 成长伙伴 Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** 为两名小学生（二年级+四年级）构建暑期 AI 伙伴日程管理 PWA，通过 HTML/CSS/JS + IndexedDB + Canvas 实现 AI 训练控制台体验。

**Architecture:** 纯静态前端，三个 HTML 页面（欢迎/训练/日志）共享 IndexedDB 数据层和 Canvas AI 伙伴渲染引擎。PWA 部署到 GitHub Pages，iPad Safari 添加到主屏幕使用。无框架、无构建工具、无后端。

**Tech Stack:** HTML5, CSS3 (custom properties, glass morphism, animations), Vanilla JS (ES6+), IndexedDB, Canvas 2D API, Service Worker, GitHub Pages

## Global Constraints

- 纯 HTML/CSS/JS，零依赖，零构建步骤
- iPad Safari 横屏为主（`landscape-primary`），最小触控区域 60px
- 配色深色基底 `#0a0e17`，哥哥琥珀金 `#f0a040`，弟弟青蓝电光 `#40a0f0`
- 动画仅使用 `transform` + `opacity`，不触发布局重排
- 所有文案中文简体
- IndexedDB 数据库名 `aiPlannerDB`，版本 1
- 两个 kid id：1=哥哥，2=弟弟
- 5 种任务类型：reading, exercise, homework, chore, hobby
- AI 四阶段进化：阶段1 (0-6天), 阶段2 (7-20天), 阶段3 (21-41天), 阶段4 (42天+)
- Canvas 最大 300×300px，粒子总数 ≤ 120
- 尊重 `prefers-reduced-motion`

---

### Task 9: Log.js — heatmap, ability tree, comparison

**Files:**
- Modify: `summer-ai-planner/js/log.js`

**Consumes:** `openDB, initKids, getKid, getWeekLogs, getAllLogs` from `db.js`

**Produces:**
- Week heatmap with colored dots
- Ability tree with lock/unlock states
- Sibling comparison bars

- [ ] **Step 1: Write log.js**

Create `summer-ai-planner/js/log.js`:

```javascript
import { openDB, initKids, getKid, getWeekLogs, getAllLogs } from './db.js';

const TASK_META = {
  reading:  { emoji: '📖', label: '阅读', color: '#f0c040' },
  exercise: { emoji: '🏃', label: '运动', color: '#f06040' },
  homework: { emoji: '✏️', label: '作业', color: '#9060f0' },
  chore:    { emoji: '🧹', label: '家务', color: '#40d0a0' },
  hobby:    { emoji: '🎨', label: '兴趣', color: '#f060a0' },
};

const TASK_ORDER = ['reading', 'exercise', 'homework', 'chore', 'hobby'];
const DAY_LABELS = ['一', '二', '三', '四', '五', '六', '日'];

const ABILITIES = [
  { name: '数据感知', streak: 0, desc: '开始收集你的第一份成长数据' },
  { name: '规律识别', streak: 7, desc: 'AI 识别出你的日常节奏' },
  { name: '智能提醒', streak: 14, desc: 'AI 学会在合适的时间提醒你' },
  { name: '成长预测', streak: 21, desc: 'AI 能预测你的成长轨迹' },
  { name: '完整形态', streak: 30, desc: 'AI 伙伴进化到最终形态' },
];

let db, kid;

async function init() {
  const params = new URLSearchParams(window.location.search);
  const kidId = parseInt(params.get('kid')) || 1;

  db = await openDB();
  await initKids(db);
  kid = await getKid(db, kidId);

  renderHeatmap();
  renderAbilities();
  renderComparison();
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
    const unlocked = kid.streak >= a.streak;
    const remaining = Math.max(0, a.streak - kid.streak);
    return `
      <div class="ability-node">
        <div class="ability-dot ${unlocked ? 'unlocked' : 'locked'}">
          ${unlocked ? '✅' : '🔒'}
        </div>
        <div class="ability-info">
          <div class="ability-name">${a.name}</div>
          <div class="ability-hint">
            ${unlocked ? a.desc : `还差 ${remaining} 天 · ${a.desc}`}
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
```

- [ ] **Step 2: Verify**

Open `http://localhost:8000/log.html?kid=1`:
- Heatmap shows 5×7 grid with done/pending dots
- Ability tree shows unlocked/locked states based on streak
- Comparison bars show both kids' stats

- [ ] **Step 3: Commit**

```bash
cd summer-ai-planner && git add js/log.js && git commit -m "feat: add log page with heatmap, ability tree, and comparison"
```

---

## Phase 5: PWA & Deployment

