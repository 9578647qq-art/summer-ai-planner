import { calcAILevel, getLevelName, DEFAULT_TEMPLATES } from './constants.js';

const DB_NAME = 'aiPlannerDB';
const DB_VERSION = 2;

function openDB() {
  return new Promise((resolve, reject) => {
    const req = indexedDB.open(DB_NAME, DB_VERSION);
    req.onupgradeneeded = (e) => {
      const db = e.target.result;
      const oldVersion = e.oldVersion;

      // v1 schema
      if (oldVersion < 1) {
        if (!db.objectStoreNames.contains('kids')) {
          db.createObjectStore('kids', { keyPath: 'id' });
        }
        if (!db.objectStoreNames.contains('task_logs')) {
          const logsStore = db.createObjectStore('task_logs', { keyPath: 'id', autoIncrement: true });
          logsStore.createIndex('kidId', 'kidId', { unique: false });
          logsStore.createIndex('kidDate', ['kidId', 'date'], { unique: false });
        }
      }

      // v2: add task templates + new task_logs fields
      if (oldVersion < 2) {
        if (!db.objectStoreNames.contains('task_templates')) {
          const templatesStore = db.createObjectStore('task_templates', { keyPath: 'id', autoIncrement: true });
          templatesStore.createIndex('kidId', 'kidId', { unique: false });
        }
        // Note: existing task_logs records won't have content/timePeriod/duration
        // Newly created tasks will include them.
      }
    };
    req.onsuccess = (e) => {
      const db = e.target.result;
      // After upgrade, seed default templates if not already present
      seedDefaultTemplates(db).then(() => resolve(db)).catch(() => resolve(db));
    };
    req.onerror = (e) => reject(e.target.error);
  });
}

// Seed default templates for each kid if they don't have any yet
function seedDefaultTemplates(db) {
  return new Promise((resolve) => {
    const tx = db.transaction('task_templates', 'readwrite');
    const store = tx.objectStore('task_templates');
    const idx = store.index('kidId');

    let checked = 0;
    [1, 2].forEach(kidId => {
      const req = idx.getAll(kidId);
      req.onsuccess = () => {
        if (req.result.length === 0) {
          DEFAULT_TEMPLATES.filter(t => t.kidId === kidId).forEach(t => {
            store.add({ ...t });
          });
        }
        checked++;
        if (checked === 2) resolve();
      };
      req.onerror = () => {
        checked++;
        if (checked === 2) resolve();
      };
    });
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

// ─── Task Templates ───────────────────────────────────────────

function getTemplates(db, kidId) {
  return new Promise((resolve, reject) => {
    const tx = db.transaction('task_templates', 'readonly');
    const idx = tx.objectStore('task_templates').index('kidId');
    const req = idx.getAll(kidId);
    req.onsuccess = () => resolve(req.result.filter(t => t.active));
    req.onerror = (e) => reject(e.target.error);
  });
}

function saveTemplate(db, template) {
  return new Promise((resolve, reject) => {
    const tx = db.transaction('task_templates', 'readwrite');
    const store = tx.objectStore('task_templates');
    const req = template.id ? store.put(template) : store.add(template);
    req.onsuccess = () => resolve(req.result);
    req.onerror = (e) => reject(e.target.error);
  });
}

function deleteTemplate(db, id) {
  return new Promise((resolve, reject) => {
    const tx = db.transaction('task_templates', 'readwrite');
    const req = tx.objectStore('task_templates').delete(id);
    tx.oncomplete = () => resolve();
    tx.onerror = (e) => reject(e.target.error);
  });
}

// ─── Daily Tasks (now driven by templates) ────────────────────

function getTodayTasks(db, kidId) {
  return new Promise(async (resolve, reject) => {
    const date = todayStr();
    const tx = db.transaction('task_logs', 'readonly');
    const idx = tx.objectStore('task_logs').index('kidDate');
    const req = idx.getAll([kidId, date]);
    req.onsuccess = async () => {
      let tasks = req.result;
      if (tasks.length === 0) {
        tasks = await generateTodayFromTemplates(db, kidId, date);
      }
      // Sort by time period order
      const periodOrder = ['morning', 'forenoon', 'afternoon', 'evening'];
      tasks.sort((a, b) => {
        const pa = periodOrder.indexOf(a.timePeriod || '');
        const pb = periodOrder.indexOf(b.timePeriod || '');
        if (pa !== pb) return pa - pb;
        return (a.sortOrder || 0) - (b.sortOrder || 0);
      });
      resolve(tasks);
    };
    req.onerror = (e) => reject(e.target.error);
  });
}

function generateTodayFromTemplates(db, kidId, date) {
  return new Promise(async (resolve, reject) => {
    const templates = await getTemplates(db, kidId);
    if (templates.length === 0) {
      resolve([]);
      return;
    }
    const tx = db.transaction('task_logs', 'readwrite');
    const store = tx.objectStore('task_logs');
    const tasks = [];
    let added = 0;
    templates.forEach((tpl, i) => {
      const task = {
        kidId,
        date,
        taskType: tpl.taskType,
        content: tpl.content,
        timePeriod: tpl.timePeriod,
        duration: null,
        sortOrder: tpl.sortOrder,
        status: 'pending',
        doneAt: null,
      };
      const req = store.add(task);
      req.onsuccess = () => {
        task.id = req.result;
        tasks.push(task);
        added++;
        if (added === templates.length) resolve(tasks);
      };
      req.onerror = (e) => reject(e.target.error);
    });
  });
}

// ─── Task Completion ──────────────────────────────────────────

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
  kid.aiLevel = calcAILevel(kid.streak, kid.totalTasks);
  kidsStore.put(kid);

  return new Promise((resolve, reject) => {
    tx.oncomplete = () => resolve({ task, kid });
    tx.onerror = (e) => reject(e.target.error);
  });
}

function updateTaskDuration(db, taskId, minutes) {
  return new Promise((resolve, reject) => {
    const tx = db.transaction('task_logs', 'readwrite');
    const store = tx.objectStore('task_logs');
    const req = store.get(taskId);
    req.onsuccess = () => {
      const task = req.result;
      if (task) {
        task.duration = minutes;
        store.put(task);
      }
    };
    tx.oncomplete = () => resolve();
    tx.onerror = (e) => reject(e.target.error);
  });
}

// ─── Query Functions ──────────────────────────────────────────

function getTodayRecords(db, kidId) {
  return new Promise((resolve, reject) => {
    const date = todayStr();
    const tx = db.transaction('task_logs', 'readonly');
    const idx = tx.objectStore('task_logs').index('kidDate');
    const req = idx.getAll([kidId, date]);
    req.onsuccess = () => {
      const done = req.result
        .filter(t => t.status === 'done')
        .sort((a, b) => (a.doneAt || '').localeCompare(b.doneAt || ''));
      resolve(done);
    };
    req.onerror = (e) => reject(e.target.error);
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

// ─── Backup / Restore ─────────────────────────────────────────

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
    const templates = await new Promise((r, j) => {
      const tx = db.transaction('task_templates', 'readonly');
      const req = tx.objectStore('task_templates').getAll();
      req.onsuccess = () => r(req.result);
      req.onerror = j;
    });
    const json = JSON.stringify({ kids, logs, templates, exportedAt: new Date().toISOString() });
    resolve(json);
  });
}

function importBackup(db, json) {
  return new Promise(async (resolve, reject) => {
    let data;
    try {
      data = JSON.parse(json);
    } catch (e) {
      return reject(new Error('Invalid backup file: not valid JSON'));
    }
    if (!data || typeof data !== 'object') {
      return reject(new Error('Invalid backup file: not an object'));
    }
    if (!Array.isArray(data.kids) || !Array.isArray(data.logs)) {
      return reject(new Error('Invalid backup file: missing kids or logs arrays'));
    }

    const stores = ['kids', 'task_logs'];
    if (data.templates && Array.isArray(data.templates)) stores.push('task_templates');

    const tx = db.transaction(stores, 'readwrite');
    const kidsStore = tx.objectStore('kids');
    const logsStore = tx.objectStore('task_logs');

    await new Promise((r, j) => { const req = kidsStore.clear(); req.onsuccess = r; req.onerror = j; });
    await new Promise((r, j) => { const req = logsStore.clear(); req.onsuccess = r; req.onerror = j; });

    data.kids.forEach(k => kidsStore.put(k));
    data.logs.forEach(l => logsStore.put(l));

    if (data.templates && tx.objectStoreNames.contains('task_templates')) {
      const tplStore = tx.objectStore('task_templates');
      await new Promise((r, j) => { const req = tplStore.clear(); req.onsuccess = r; req.onerror = j; });
      data.templates.forEach(t => tplStore.put(t));
    }

    tx.oncomplete = () => resolve();
    tx.onerror = (e) => reject(e.target.error);
  });
}

export {
  openDB, initKids, getKid, updateKid,
  getTemplates, saveTemplate, deleteTemplate,
  getTodayTasks, generateTodayFromTemplates, completeTask, updateTaskDuration,
  getTodayRecords, getWeekLogs, getAllLogs,
  exportBackup, importBackup,
  calcAILevel, getLevelName,
};
