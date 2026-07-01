import { openDB, initKids, getKid, getTodayTasks, completeTask, getTemplates, saveTemplate, deleteTemplate, getTodayRecords, exportBackup } from './db.js';
import { TASK_META, TIME_PERIODS, PERIOD_ORDER, calcAILevel, getLevelName } from './constants.js';
import { AIPet } from './ai-pet.js';
import { ParticleEngine, initStarfield } from './animations.js';

let db, kid, pet, particleEngine, tasks = [];

async function init() {
  const params = new URLSearchParams(window.location.search);
  const kidId = parseInt(params.get('kid')) || 1;

  db = await openDB();
  await initKids(db);
  kid = await getKid(db, kidId);
  tasks = await getTodayTasks(db, kidId);

  // Date label
  updateDateLabel();

  // AI Pet
  pet = new AIPet('pet-canvas', {
    color: kid.color,
    level: calcAILevel(kid.streak, kid.totalTasks),
    streak: kid.streak,
  });
  pet.start();

  // Starfield
  const sfCanvas = document.getElementById('starfield');
  sfCanvas.width = window.innerWidth;
  sfCanvas.height = window.innerHeight;
  initStarfield(sfCanvas);

  // Particle engine
  particleEngine = new ParticleEngine('celebrate-canvas', 200);

  // Render schedule
  renderSchedule();

  // Update UI
  updateProgress();
  updateStreak();
  updatePetInfo();
  initPartnerPanel(kid.partnerId);
  renderTodayRecords();

  // Settings
  document.getElementById('btn-settings').addEventListener('click', openSettings);
  document.getElementById('btn-close-settings').addEventListener('click', closeSettings);
  document.getElementById('settings-overlay').addEventListener('click', closeSettings);
  document.getElementById('btn-add-template').addEventListener('click', addTemplate);
  document.getElementById('btn-export').addEventListener('click', exportData);

  // Particle animation loop
  function animLoop() {
    particleEngine.update();
    particleEngine.draw();
    requestAnimationFrame(animLoop);
  }
  animLoop();
}

// ─── Date ─────────────────────────────────────────────────────

function updateDateLabel() {
  const now = new Date();
  const days = ['日', '一', '二', '三', '四', '五', '六'];
  const label = `${now.getMonth() + 1}月${now.getDate()}日 星期${days[now.getDay()]}`;
  document.getElementById('date-label').textContent = label;
}

// ─── Schedule Rendering ────────────────────────────────────────

function renderSchedule() {
  const area = document.getElementById('schedule-area');
  area.innerHTML = '';

  if (tasks.length === 0) {
    area.innerHTML = `<div class="empty-schedule">
      🧑‍🚀 还没有任务计划<br>
      点击右上角 ⚙️ 来配置每天的<br>
      学习任务和时间安排
    </div>`;
    return;
  }

  // Group tasks by time period
  const grouped = {};
  PERIOD_ORDER.forEach(p => { grouped[p] = []; });
  tasks.forEach(t => {
    const period = t.timePeriod || 'forenoon';
    if (!grouped[period]) grouped[period] = [];
    grouped[period].push(t);
  });

  // Render each period section
  PERIOD_ORDER.forEach(period => {
    const periodTasks = grouped[period];
    if (!periodTasks || periodTasks.length === 0) return;

    const info = TIME_PERIODS[period];
    const section = document.createElement('div');
    section.className = 'period-section';
    section.innerHTML = `<div class="period-header">${info.label}<span class="range">${info.range}</span></div>`;

    periodTasks.forEach(task => {
      const meta = TASK_META[task.taskType] || TASK_META.reading;
      const card = document.createElement('div');
      card.className = `task-card ${task.status}`;
      card.innerHTML = `
        <div class="card-emoji">${meta.emoji}</div>
        <div class="card-body">
          <div class="card-content">${task.content || meta.label}</div>
          <div class="card-meta">${task.status === 'done' ? formatTime(task.doneAt) : '轻点完成'}</div>
        </div>
        <div class="card-status">${task.status === 'done' ? '✅' : '○'}</div>
      `;
      card.addEventListener('click', () => onTaskTap(task, card));
      section.appendChild(card);
    });

    area.appendChild(section);
  });

  // Records toggle after all periods
  const recordsSection = document.createElement('div');
  recordsSection.className = 'records-section';
  recordsSection.innerHTML = `
    <div class="records-toggle" id="records-toggle">
      <span>📋</span> 今日记录 <span id="records-arrow">▸</span>
    </div>
    <div class="records-list" id="records-list" style="display:none;"></div>
  `;
  area.appendChild(recordsSection);
  document.getElementById('records-toggle').addEventListener('click', toggleRecords);
}

function formatTime(isoStr) {
  if (!isoStr) return '';
  const d = new Date(isoStr);
  return `${String(d.getHours()).padStart(2,'0')}:${String(d.getMinutes()).padStart(2,'0')} 完成`;
}

// ─── Task Tap ──────────────────────────────────────────────────

async function onTaskTap(task, cardEl) {
  if (task.status === 'done') return;

  // Bounce
  cardEl.style.transform = 'scale(0.95)';
  await sleep(100);
  cardEl.style.transform = 'scale(1.02)';
  await sleep(100);
  cardEl.style.transform = 'scale(1)';

  // Particle stream to pet
  const cardRect = cardEl.getBoundingClientRect();
  const petCanvas = document.getElementById('pet-canvas');
  const petRect = petCanvas.getBoundingClientRect();
  const meta = TASK_META[task.taskType] || TASK_META.reading;
  particleEngine.emitStream(
    cardRect.left + cardRect.width / 2, cardRect.top + cardRect.height / 2,
    petRect.left + petRect.width / 2, petRect.top + petRect.height / 2,
    10, meta.color
  );

  // Update DB
  const result = await completeTask(db, kid.id, task.id);
  kid = result.kid;
  task.status = 'done';
  task.doneAt = result.task.doneAt;

  // Update card
  cardEl.classList.remove('pending');
  cardEl.classList.add('done');
  cardEl.querySelector('.card-meta').textContent = formatTime(task.doneAt);
  cardEl.querySelector('.card-status').textContent = '✅';

  // Feed pet
  pet.feed();

  // Update UI
  updateProgress();
  updateStreak();
  updatePetInfo();
  renderTodayRecords();

  // All done?
  if (tasks.every(t => t.status === 'done')) {
    celebrateAllDone();
  }
}

// ─── Progress & Streak ─────────────────────────────────────────

function updateProgress() {
  const done = tasks.filter(t => t.status === 'done').length;
  const total = tasks.length;
  document.getElementById('progress-text').textContent = `${done}/${total}`;
  document.getElementById('progress-fill').style.transform = `scaleX(${total > 0 ? done / total : 0})`;
}

function updateStreak() {
  document.getElementById('streak-num').textContent = kid.streak;
  const fireEl = document.querySelector('.streak-badge .fire');
  if (fireEl) fireEl.textContent = kid.streak >= 7 ? '🔥' : '✨';
}

function updatePetInfo() {
  document.getElementById('stage-name').textContent = getLevelName(kid);
  document.getElementById('streak-info').textContent = `连续 ${kid.streak} 天`;
  pet.setLevel(calcAILevel(kid.streak, kid.totalTasks), kid.streak);
}

// ─── Today Records ─────────────────────────────────────────────

async function renderTodayRecords() {
  const list = document.getElementById('records-list');
  if (!list) return;
  const records = await getTodayRecords(db, kid.id);
  if (records.length === 0) {
    list.innerHTML = '<div class="text-caption" style="padding:4px 0;">还没有完成的任务</div>';
    return;
  }
  list.innerHTML = records.map(r => {
    const meta = TASK_META[r.taskType] || TASK_META.reading;
    const time = r.doneAt ? new Date(r.doneAt).toLocaleTimeString('zh-CN', { hour: '2-digit', minute: '2-digit' }) : '';
    return `
      <div class="record-item">
        <span class="r-time">${time}</span>
        <span class="r-emoji">${meta.emoji}</span>
        <span class="r-content">${r.content || meta.label}</span>
        <span class="r-done">✅</span>
      </div>
    `;
  }).join('');
}

function toggleRecords() {
  const list = document.getElementById('records-list');
  const arrow = document.getElementById('records-arrow');
  if (!list || !arrow) return;
  const show = list.style.display === 'none';
  list.style.display = show ? 'flex' : 'none';
  arrow.textContent = show ? '▾' : '▸';
}

// ─── Partner Panel ─────────────────────────────────────────────

async function initPartnerPanel(partnerId) {
  try {
    const partner = await getKid(db, partnerId);
    const partnerTasks = await getTodayTasks(db, partnerId);
    const done = partnerTasks.filter(t => t.status === 'done').length;
    document.getElementById('partner-progress').textContent = `${done}/${partnerTasks.length}`;

    const ring = document.getElementById('partner-ring');
    ring.style.borderColor = partner.color;
    ring.style.boxShadow = `0 0 8px rgba(${hexToRgb(partner.color)}, 0.4)`;

    const partnerPet = new AIPet('partner-pet-canvas', {
      color: partner.color,
      level: calcAILevel(partner.streak, partner.totalTasks),
      streak: partner.streak,
    });
    partnerPet.start();

    document.getElementById('partner-name').textContent = partner.name;
    const meta = TASK_META;
    document.getElementById('partner-tasks').innerHTML = partnerTasks.map(t => `
      <div class="partner-task-row">
        <span>${(meta[t.taskType] || meta.reading).emoji}</span>
        <span>${t.status === 'done' ? '✅' : '○'}</span>
        <span style="flex:1;">${t.content || (meta[t.taskType] || meta.reading).label}</span>
      </div>
    `).join('');
    document.getElementById('partner-stats').textContent =
      `${partner.name} · 累计 ${partner.totalTasks} 条 · 连续 ${partner.streak} 天`;

    const panel = document.getElementById('partner-panel');
    const overlay = document.getElementById('partner-overlay');
    document.getElementById('partner-btn').addEventListener('click', () => {
      panel.classList.add('open'); overlay.classList.add('open');
    });
    overlay.addEventListener('click', () => {
      panel.classList.remove('open'); overlay.classList.remove('open');
    });
  } catch (e) {
    // Partner not yet initialized, that's ok
  }
}

function hexToRgb(hex) {
  const r = parseInt(hex.slice(1, 3), 16);
  const g = parseInt(hex.slice(3, 5), 16);
  const b = parseInt(hex.slice(5, 7), 16);
  return `${r},${g},${b}`;
}

// ─── Settings Panel ────────────────────────────────────────────

async function openSettings() {
  document.getElementById('settings-panel').classList.add('open');
  document.getElementById('settings-overlay').classList.add('open');
  await renderSettingsList();
}

function closeSettings() {
  document.getElementById('settings-panel').classList.remove('open');
  document.getElementById('settings-overlay').classList.remove('open');
}

async function renderSettingsList() {
  const list = document.getElementById('settings-list');
  const templates = await getTemplates(db, kid.id);
  const periodLabels = { morning: '🌅早上', forenoon: '☀️上午', afternoon: '🌤下午', evening: '🌙晚上' };

  list.innerHTML = templates.map(t => {
    const meta = TASK_META[t.taskType] || TASK_META.reading;
    return `
      <div class="settings-item">
        <span class="s-period">${periodLabels[t.timePeriod] || t.timePeriod}</span>
        <span class="s-emoji">${meta.emoji}</span>
        <span class="s-content">${t.content}</span>
        <button class="s-delete" data-id="${t.id}">✕</button>
      </div>
    `;
  }).join('');

  // Delete buttons
  list.querySelectorAll('.s-delete').forEach(btn => {
    btn.addEventListener('click', async (e) => {
      e.stopPropagation();
      const id = parseInt(btn.dataset.id);
      await deleteTemplate(db, id);
      await renderSettingsList();
    });
  });
}

async function addTemplate() {
  const timePeriod = document.getElementById('new-period').value;
  const taskType = document.getElementById('new-type').value;
  const content = document.getElementById('new-content').value.trim();

  if (!content) {
    alert('请输入任务内容');
    return;
  }

  // Get max sort order for this period
  const templates = await getTemplates(db, kid.id);
  const periodTemplates = templates.filter(t => t.timePeriod === timePeriod);
  const maxOrder = periodTemplates.length > 0
    ? Math.max(...periodTemplates.map(t => t.sortOrder || 0))
    : -1;

  await saveTemplate(db, {
    kidId: kid.id,
    content,
    timePeriod,
    taskType,
    sortOrder: maxOrder + 1,
    active: true,
  });

  document.getElementById('new-content').value = '';
  await renderSettingsList();
}

// ─── Celebration ───────────────────────────────────────────────

function celebrateAllDone() {
  const petCanvas = document.getElementById('pet-canvas');
  const petRect = petCanvas.getBoundingClientRect();
  const cx = petRect.left + petRect.width / 2;
  const cy = petRect.top + petRect.height / 2;
  particleEngine.emit(cx, cy, 80, '#ffffff', { speed: 8, life: 2, decay: 0.015, size: 4, glow: true });
  particleEngine.emit(cx, cy, 40, kid.color, { speed: 6, life: 1.8, decay: 0.018, size: 5, glow: true });
}

// ─── Export ────────────────────────────────────────────────────

async function exportData() {
  const json = await exportBackup(db);
  const blob = new Blob([json], { type: 'application/json' });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = `ai-planner-backup-${new Date().toISOString().slice(0, 10)}.json`;
  a.click();
  URL.revokeObjectURL(url);
}

function sleep(ms) { return new Promise(r => setTimeout(r, ms)); }

init();
