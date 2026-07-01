import { calcAILevel, getLevelName } from './constants.js';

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
    let data;
    try {
      data = JSON.parse(json);
    } catch (e) {
      return reject(new Error('Invalid backup file: not valid JSON'));
    }

    // Validate backup structure before clearing existing data
    if (!data || typeof data !== 'object') {
      return reject(new Error('Invalid backup file: not an object'));
    }
    if (!Array.isArray(data.kids) || !Array.isArray(data.logs)) {
      return reject(new Error('Invalid backup file: missing kids or logs arrays'));
    }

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

export { openDB, initKids, getKid, updateKid, getTodayTasks, completeTask, getWeekLogs, getAllLogs, exportBackup, importBackup, calcAILevel, getLevelName };
