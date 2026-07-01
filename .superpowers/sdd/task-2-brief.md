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

### Task 2: IndexedDB data layer

**Files:**
- Modify: `summer-ai-planner/js/db.js`

**Produces:**
- `openDB(): Promise<IDBDatabase>` — open/upgrade database
- `initKids(db): Promise<void>` — seed kid records
- `getKid(db, kidId): Promise<object>` — read one kid
- `getTodayTasks(db, kidId): Promise<Array>` — today's 5 tasks (auto-create if missing)
- `completeTask(db, kidId, taskId): Promise<object>` — mark done, update kid stats
- `getWeekLogs(db, kidId): Promise<Array>` — 7-day task logs
- `getAllLogs(db, kidId): Promise<Array>` — all task logs for heatmap
- `exportBackup(db): Promise<string>` — JSON backup
- `importBackup(db, json): Promise<void>` — restore

- [ ] **Step 1: Write the test (manual — open in browser Console)**

```bash
# Start local server
cd summer-ai-planner && python3 -m http.server 8000 &
```

In Safari/Chrome Console on `localhost:8000`:

```javascript
// Test: open database
const { openDB, initKids, getKid, getTodayTasks, completeTask } = await import('./js/db.js');
const db = await openDB();
console.assert(db.objectStoreNames.contains('kids'), 'kids store exists');
console.assert(db.objectStoreNames.contains('task_logs'), 'task_logs store exists');

// Test: init kids
await initKids(db);
const gege = await getKid(db, 1);
const didi = await getKid(db, 2);
console.assert(gege.name === '哥哥', 'gege name');
console.assert(didi.name === '弟弟', 'didi name');
console.assert(gege.color === '#f0a040', 'gege color');
console.assert(didi.color === '#40a0f0', 'didi color');

// Test: get today's tasks (auto-create)
const tasks = await getTodayTasks(db, 1);
console.assert(tasks.length === 5, '5 tasks created');
console.assert(tasks.every(t => t.status === 'pending'), 'all pending');
console.log('All assertions passed ✅');
```

- [ ] **Step 2: Write minimal `db.js` implementation**

Create `summer-ai-planner/js/db.js`:

```javascript
const DB_NAME = 'aiPlannerDB';
const DB_VERSION = 1;
const TASK_TYPES = ['reading', 'exercise', 'homework', 'chore', 'hobby'];

function openDB() {
  return new Promise((resolve, reject) => {
    const req = indexedDB.open(DB_NAME, DB_VERSION);
    req.onupgradeneeded = (e) => {
      const db = e.target.result;
      if (!db.objectStoreNames.contains('kids')) {
        const kidsStore = db.createObjectStore('kids', { keyPath: 'id' });
      }
      if (!db.objectStoreNames.contains('task_logs')) {
        const logsStore = db.createObjectStore('task_logs', { keyPath: 'id', autoIncrement: true });
        logsStore.createIndex('kidId', 'kidId', { unique: false });
        logsStore.createIndex('kidDate', ['kidId', 'date'], { unique: false });
      }
    };
    req.onsuccess = (e) => resolve(e.target.result);
    req.onerror = (e) => reject(e.target.error);
  });
}

function initKids(db) {
  return new Promise((resolve, reject) => {
    const tx = db.transaction('kids', 'readwrite');
    const store = tx.objectStore('kids');
    const kids = [
      { id: 1, name: '哥哥', aiLevel: 1, totalTasks: 0, streak: 0, lastActiveDate: null, color: '#f0a040', partnerId: 2 },
      { id: 2, name: '弟弟', aiLevel: 1, totalTasks: 0, streak: 0, lastActiveDate: null, color: '#40a0f0', partnerId: 1 },
    ];
    kids.forEach(k => {
      const getReq = store.get(k.id);
      getReq.onsuccess = () => {
        if (!getReq.result) store.put(k);
      };
    });
    tx.oncomplete = () => resolve();
    tx.onerror = (e) => reject(e.target.error);
  });
}

function getKid(db, id) {
  return new Promise((resolve, reject) => {
    const tx = db.transaction('kids', 'readonly');
    const req = tx.objectStore('kids').get(id);
    req.onsuccess = () => resolve(req.result);
    req.onerror = (e) => reject(e.target.error);
  });
}

function updateKid(db, kid) {
  return new Promise((resolve, reject) => {
    const tx = db.transaction('kids', 'readwrite');
    const req = tx.objectStore('kids').put(kid);
    tx.oncomplete = () => resolve();
    tx.onerror = (e) => reject(e.target.error);
  });
}

function todayStr() {
  return new Date().toISOString().slice(0, 10);
}

function getTodayTasks(db, kidId) {
  return new Promise(async (resolve, reject) => {
    const date = todayStr();
    const tx = db.transaction('task_logs', 'readonly');
    const idx = tx.objectStore('task_logs').index('kidDate');
    const req = idx.getAll([kidId, date]);
    req.onsuccess = async () => {
      let tasks = req.result;
      if (tasks.length === 0) {
        tasks = await createTodayTasks(db, kidId, date);
      }
      resolve(tasks);
    };
    req.onerror = (e) => reject(e.target.error);
  });
}

function createTodayTasks(db, kidId, date) {
  return new Promise((resolve, reject) => {
    const tx = db.transaction('task_logs', 'readwrite');
    const store = tx.objectStore('task_logs');
    const tasks = [];
    TASK_TYPES.forEach((type, i) => {
      const task = { kidId, date, taskType: type, status: 'pending', doneAt: null };
      const req = store.add(task);
      req.onsuccess = () => {
        task.id = req.result;
        tasks.push(task);
        if (tasks.length === TASK_TYPES.length) resolve(tasks);
      };
      req.onerror = (e) => reject(e.target.error);
    });
  });
}

async function completeTask(db, kidId, taskId) {
  const tx = db.transaction(['task_logs', 'kids'], 'readwrite');
  const logsStore = tx.objectStore('task_logs');
  const kidsStore = tx.objectStore('kids');

  const taskReq = logsStore.get(taskId);
  const task = await new Promise((r, j) => { taskReq.onsuccess = () => r(taskReq.result); taskReq.onerror = j; });
  if (!task || task.status === 'done') throw new Error('Task already done or not found');

  task.status = 'done';
  task.doneAt = new Date().toISOString();
  logsStore.put(task);

  const kidReq = kidsStore.get(kidId);
  const kid = await new Promise((r, j) => { kidReq.onsuccess = () => r(kidReq.result); kidReq.onerror = j; });
  kid.totalTasks += 1;

  const date = task.date;
  if (kid.lastActiveDate) {
    const last = new Date(kid.lastActiveDate);
    const yesterday = new Date(date);
    yesterday.setDate(yesterday.getDate() - 1);
    const yesterdayStr = yesterday.toISOString().slice(0, 10);
    if (kid.lastActiveDate === yesterdayStr) {
      kid.streak += 1;
    } else if (kid.lastActiveDate !== date) {
      kid.streak = 1;
    }
  } else {
    kid.streak = 1;
  }
  kid.lastActiveDate = date;
  kidsStore.put(kid);

  return new Promise((resolve, reject) => {
    tx.oncomplete = () => resolve({ task, kid });
    tx.onerror = (e) => reject(e.target.error);
  });
}

function getWeekLogs(db, kidId) {
  return new Promise((resolve, reject) => {
    const dates = [];
    for (let i = 6; i >= 0; i--) {
      const d = new Date();
      d.setDate(d.getDate() - i);
      dates.push(d.toISOString().slice(0, 10));
    }
    const tx = db.transaction('task_logs', 'readonly');
    const idx = tx.objectStore('task_logs').index('kidId');
    const req = idx.getAll(kidId);
    req.onsuccess = () => {
      const logs = req.result.filter(l => dates.includes(l.date));
      resolve({ dates, logs });
    };
    req.onerror = (e) => reject(e.target.error);
  });
}

function getAllLogs(db, kidId) {
  return new Promise((resolve, reject) => {
    const tx = db.transaction('task_logs', 'readonly');
    const idx = tx.objectStore('task_logs').index('kidId');
    const req = idx.getAll(kidId);
    req.onsuccess = () => resolve(req.result);
    req.onerror = (e) => reject(e.target.error);
  });
}

function exportBackup(db) {
  return new Promise(async (resolve, reject) => {
    const kids = await new Promise((r, j) => {
      const tx = db.transaction('kids', 'readonly');
      const req = tx.objectStore('kids').getAll();
      req.onsuccess = () => r(req.result);
      req.onerror = j;
    });
    const logs = await new Promise((r, j) => {
      const tx = db.transaction('task_logs', 'readonly');
      const req = tx.objectStore('task_logs').getAll();
      req.onsuccess = () => r(req.result);
      req.onerror = j;
    });
    const json = JSON.stringify({ kids, logs, exportedAt: new Date().toISOString() });
    resolve(json);
  });
}

function importBackup(db, json) {
  return new Promise(async (resolve, reject) => {
    const data = JSON.parse(json);
    const tx = db.transaction(['kids', 'task_logs'], 'readwrite');
    const kidsStore = tx.objectStore('kids');
    const logsStore = tx.objectStore('task_logs');

    await new Promise((r, j) => {
      const req = kidsStore.clear();
      req.onsuccess = r;
      req.onerror = j;
    });
    await new Promise((r, j) => {
      const req = logsStore.clear();
      req.onsuccess = r;
      req.onerror = j;
    });

    data.kids.forEach(k => kidsStore.put(k));
    data.logs.forEach(l => logsStore.put(l));

    tx.oncomplete = () => resolve();
    tx.onerror = (e) => reject(e.target.error);
  });
}

// Recalculate AI level from totalTasks and streak
function calcAILevel(streak) {
  if (streak >= 42) return 4;
  if (streak >= 21) return 3;
  if (streak >= 7) return 2;
  return 1;
}

function getLevelName(level) {
  return ['', '数据感知', '规律识别', '智能涌现', '完整形态'][level];
}

export { openDB, initKids, getKid, updateKid, getTodayTasks, completeTask, getWeekLogs, getAllLogs, exportBackup, importBackup, calcAILevel, getLevelName };
```

- [ ] **Step 3: Verify in browser**

Open `localhost:8000` Console, repeat Step 1 assertions. All must pass.

- [ ] **Step 4: Commit**

```bash
cd summer-ai-planner && git add js/db.js && git commit -m "feat: add IndexedDB data layer with full CRUD"
```

---

