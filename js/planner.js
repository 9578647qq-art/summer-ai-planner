import { openDB, initKids, getKid, getTodayTasks, completeTask, getWeekLogs } from './db.js';
import { AIPet } from './ai-pet.js';
import { ParticleEngine } from './animations.js';

const TASK_META = {
  reading:  { emoji: '📖', label: '阅读', color: '#f0c040' },
  exercise: { emoji: '🏃', label: '运动', color: '#f06040' },
  homework: { emoji: '✏️', label: '作业', color: '#9060f0' },
  chore:    { emoji: '🧹', label: '家务', color: '#40d0a0' },
  hobby:    { emoji: '🎨', label: '兴趣', color: '#f060a0' },
};

let db, kid, pet, particleEngine, tasks = [];

async function init() {
  const params = new URLSearchParams(window.location.search);
  const kidId = parseInt(params.get('kid')) || 1;

  db = await openDB();
  await initKids(db);
  kid = await getKid(db, kidId);
  tasks = await getTodayTasks(db, kidId);

  // AI Pet
  pet = new AIPet('pet-canvas', {
    color: kid.color,
    level: calcLevel(kid.streak),
    streak: kid.streak,
  });
  pet.start();

  // Starfield
  const sfCanvas = document.getElementById('starfield');
  sfCanvas.width = window.innerWidth;
  sfCanvas.height = window.innerHeight;
  initStarfield(sfCanvas);

  // Particle engine for celebrations
  particleEngine = new ParticleEngine('celebrate-canvas', 200);

  // Render orbs
  renderOrbs();

  // Update UI
  updateProgress();
  updateStreak();
  initPartnerPanel(kid.partnerId);

  // Export button
  document.getElementById('btn-export').addEventListener('click', exportData);

  // Animation loop for particles
  function animLoop() {
    particleEngine.update();
    particleEngine.draw();
    requestAnimationFrame(animLoop);
  }
  animLoop();
}

function calcLevel(streak) {
  if (streak >= 42) return 4;
  if (streak >= 21) return 3;
  if (streak >= 7) return 2;
  return 1;
}

function renderOrbs() {
  const stage = document.getElementById('main-stage');
  // Remove old orbs
  stage.querySelectorAll('.task-orb').forEach(el => el.remove());

  const petCanvas = document.getElementById('pet-canvas');
  const petRect = petCanvas.getBoundingClientRect();
  const stageRect = stage.getBoundingClientRect();
  const cx = petRect.left - stageRect.left + petRect.width / 2;
  const cy = petRect.top - stageRect.top + petRect.height / 2;
  const radius = 180;

  tasks.forEach((task, i) => {
    // Pentagon distribution
    const angle = (Math.PI * 2 / 5) * i - Math.PI / 2;
    const orb = document.createElement('div');
    orb.className = `task-orb ${task.status}`;
    orb.style.position = 'absolute';
    orb.style.left = `${cx + Math.cos(angle) * radius - 36}px`;
    orb.style.top = `${cy + Math.sin(angle) * radius - 36}px`;
    orb.style.setProperty('--orb-color', TASK_META[task.taskType].color);
    orb.innerHTML = `
      <span class="orb-icon">${TASK_META[task.taskType].emoji}</span>
      <span class="orb-label">${TASK_META[task.taskType].label}</span>
      <div class="check-ring"></div>
    `;
    orb.addEventListener('click', () => onOrbTap(task, orb));
    stage.appendChild(orb);
  });
}

async function onOrbTap(task, orbEl) {
  if (task.status === 'done') return;

  // Bounce animation
  orbEl.style.transform = 'scale(0.8)';
  await sleep(150);
  orbEl.style.transform = 'scale(1.1)';
  await sleep(150);
  orbEl.style.transform = 'scale(1.05)';

  // Emit particles from orb to pet
  const orbRect = orbEl.getBoundingClientRect();
  const petCanvas = document.getElementById('pet-canvas');
  const petRect = petCanvas.getBoundingClientRect();
  const fromX = orbRect.left + orbRect.width / 2;
  const fromY = orbRect.top + orbRect.height / 2;
  const toX = petRect.left + petRect.width / 2;
  const toY = petRect.top + petRect.height / 2;

  particleEngine.emitStream(fromX, fromY, toX, toY, 12, TASK_META[task.taskType].color);

  // Update DB
  const result = await completeTask(db, kid.id, task.id);
  kid = result.kid;
  task.status = 'done';
  task.doneAt = new Date().toISOString();

  // Update orb appearance
  orbEl.classList.remove('pending');
  orbEl.classList.add('done');
  orbEl.style.transform = 'scale(1.05)';

  // Feed pet
  pet.feed();

  // Update UI
  updateProgress();
  updateStreak();

  // Check all done
  if (tasks.every(t => t.status === 'done')) {
    celebrateAllDone();
  }
}

function updateProgress() {
  const done = tasks.filter(t => t.status === 'done').length;
  const total = tasks.length;
  document.getElementById('progress-text').textContent = `${done}/${total}`;
  document.getElementById('progress-fill').style.width = `${(done / total) * 100}%`;
}

function updateStreak() {
  document.getElementById('streak-num').textContent = kid.streak;
  const fireEl = document.querySelector('.streak-badge .fire');
  if (fireEl) fireEl.textContent = kid.streak >= 7 ? '🔥' : '✨';
}

async function initPartnerPanel(partnerId) {
  try {
    const partner = await getKid(db, partnerId);
    const partnerTasks = await getTodayTasks(db, partnerId);
    const done = partnerTasks.filter(t => t.status === 'done').length;
    document.getElementById('partner-progress').textContent = `${done}/${partnerTasks.length}`;

    const ring = document.getElementById('partner-ring');
    ring.style.borderColor = partner.color;
    ring.style.boxShadow = `0 0 8px rgba(${hexToRgb(partner.color)}, 0.4)`;

    // Setup partner panel click
    const partnerPet = new AIPet('partner-pet-canvas', {
      color: partner.color,
      level: calcLevel(partner.streak),
      streak: partner.streak,
    });
    partnerPet.start();

    document.getElementById('partner-name').textContent = partner.name;
    document.getElementById('partner-tasks').innerHTML = partnerTasks.map(t => `
      <div style="display:flex;align-items:center;gap:8px;padding:4px 0;">
        <span>${TASK_META[t.taskType].emoji}</span>
        <span>${t.status === 'done' ? '✅' : '○'}</span>
        <span>${TASK_META[t.taskType].label}</span>
      </div>
    `).join('');
    document.getElementById('partner-stats').textContent =
      `${partner.name} · 累计 ${partner.totalTasks} 条数据 · 连续 ${partner.streak} 天`;

    // Panel toggle
    const panel = document.getElementById('partner-panel');
    const overlay = document.getElementById('panel-overlay');
    document.getElementById('partner-btn').addEventListener('click', () => {
      panel.classList.add('open');
      overlay.classList.add('open');
    });
    overlay.addEventListener('click', () => {
      panel.classList.remove('open');
      overlay.classList.remove('open');
    });
  } catch (e) {
    console.warn('Partner panel init failed:', e);
  }
}

function hexToRgb(hex) {
  const r = parseInt(hex.slice(1, 3), 16);
  const g = parseInt(hex.slice(3, 5), 16);
  const b = parseInt(hex.slice(5, 7), 16);
  return `${r},${g},${b}`;
}

function celebrateAllDone() {
  const petCanvas = document.getElementById('pet-canvas');
  const petRect = petCanvas.getBoundingClientRect();
  const cx = petRect.left + petRect.width / 2;
  const cy = petRect.top + petRect.height / 2;
  particleEngine.emit(cx, cy, 80, '#ffffff', { speed: 8, life: 2, decay: 0.015, size: 4, glow: true });
  // Color burst
  particleEngine.emit(cx, cy, 40, kid.color, { speed: 6, life: 1.8, decay: 0.018, size: 5, glow: true });
}

function sleep(ms) { return new Promise(r => setTimeout(r, ms)); }

function initStarfield(canvas) {
  const ctx = canvas.getContext('2d');
  const stars = Array.from({ length: 100 }, () => ({
    x: Math.random() * canvas.width,
    y: Math.random() * canvas.height,
    r: Math.random() * 1.2 + 0.4,
    alpha: Math.random() * 0.4 + 0.1,
    speed: Math.random() * 0.2 + 0.05,
    phase: Math.random() * Math.PI * 2,
  }));
  function draw() {
    ctx.clearRect(0, 0, canvas.width, canvas.height);
    stars.forEach(s => {
      s.alpha += (Math.sin(Date.now() * 0.0008 * s.speed + s.phase) + 1) * 0.003;
      s.alpha = Math.max(0.05, Math.min(0.6, s.alpha));
      ctx.beginPath();
      ctx.arc(s.x, s.y, s.r, 0, Math.PI * 2);
      ctx.fillStyle = `rgba(255,255,255,${s.alpha})`;
      ctx.fill();
    });
    requestAnimationFrame(draw);
  }
  draw();
}

async function exportData() {
  const { exportBackup } = await import('./db.js');
  const json = await exportBackup(db);
  const blob = new Blob([json], { type: 'application/json' });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = `ai-planner-backup-${new Date().toISOString().slice(0, 10)}.json`;
  a.click();
  URL.revokeObjectURL(url);
}

init();
