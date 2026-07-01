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

### Task 3: Index page (character selection)

**Files:**
- Create: `summer-ai-planner/index.html`

**Consumes:** `css/style.css`, `js/db.js`, `js/ai-pet.js`

**Produces:**
- Full welcome page with two AI pet canvases
- Click to navigate to planner.html?kid=1 or ?kid=2
- Starfield particle background

- [ ] **Step 1: Write index.html**

Create `summer-ai-planner/index.html`:

```html
<!DOCTYPE html>
<html lang="zh-CN">
<head>
<meta charset="UTF-8">
<meta name="viewport" content="width=device-width, initial-scale=1.0, viewport-fit=cover">
<title>AI 成长伙伴</title>
<link rel="stylesheet" href="css/style.css">
<style>
  .welcome-page {
    width: 100vw;
    height: 100vh;
    display: flex;
    flex-direction: column;
    align-items: center;
    justify-content: center;
    position: relative;
    overflow: hidden;
  }
  #starfield {
    position: fixed;
    top: 0; left: 0;
    width: 100%; height: 100%;
    z-index: 0;
  }
  .pet-row {
    display: flex;
    gap: clamp(40px, 10vw, 100px);
    align-items: center;
    z-index: 1;
  }
  .pet-card {
    display: flex;
    flex-direction: column;
    align-items: center;
    cursor: pointer;
    transition: transform 400ms cubic-bezier(0.34, 1.56, 0.64, 1);
    padding: 24px;
    border-radius: var(--radius-lg);
  }
  .pet-card:active {
    transform: scale(0.95);
  }
  .pet-card canvas {
    width: 200px;
    height: 200px;
    display: block;
  }
  .pet-info {
    text-align: center;
    margin-top: 12px;
  }
  .pet-info .stage {
    font-size: 1.1rem;
    color: var(--text-primary);
    font-weight: 500;
  }
  .pet-info .count {
    font-size: 0.9rem;
    color: var(--text-secondary);
    margin-top: 4px;
  }
  .hint-text {
    position: fixed;
    bottom: 40px;
    z-index: 1;
    color: var(--text-dim);
    font-size: 0.9rem;
    animation: pulse 3s ease-in-out infinite;
  }
  @keyframes pulse {
    0%, 100% { opacity: 0.3; }
    50% { opacity: 0.7; }
  }
</style>
</head>
<body>
<div class="welcome-page page-enter">
  <canvas id="starfield"></canvas>
  <div class="pet-row">
    <!-- 哥哥 -->
    <div class="pet-card" data-kid="1" id="card-gege">
      <canvas id="pet-gege" width="300" height="300"></canvas>
      <div class="pet-info">
        <div class="stage" id="stage-gege">数据感知</div>
        <div class="count" id="count-gege">0 条数据</div>
      </div>
    </div>
    <!-- 弟弟 -->
    <div class="pet-card" data-kid="2" id="card-didi">
      <canvas id="pet-didi" width="300" height="300"></canvas>
      <div class="pet-info">
        <div class="stage" id="stage-didi">数据感知</div>
        <div class="count" id="count-didi">0 条数据</div>
      </div>
    </div>
  </div>
  <div class="hint-text">轻触 AI 伙伴进入</div>
</div>

<script type="module">
import { openDB, initKids, getKid } from './js/db.js';
import { AIPet } from './js/ai-pet.js';

async function init() {
  const db = await openDB();
  await initKids(db);

  const gege = await getKid(db, 1);
  const didi = await getKid(db, 2);

  const petGege = new AIPet('pet-gege', { color: gege.color, level: gege.aiLevel, streak: gege.streak });
  const petDidi = new AIPet('pet-didi', { color: didi.color, level: didi.aiLevel, streak: didi.streak });

  petGege.start();
  petDidi.start();

  // Info display
  document.getElementById('stage-gege').textContent = getLevelName(gege);
  document.getElementById('count-gege').textContent = `${gege.totalTasks} 条数据`;
  document.getElementById('stage-didi').textContent = getLevelName(didi);
  document.getElementById('count-didi').textContent = `${didi.totalTasks} 条数据`;

  // Starfield background
  initStarfield(document.getElementById('starfield'));

  // Click navigation
  document.querySelectorAll('.pet-card').forEach(card => {
    card.addEventListener('click', () => {
      const kidId = card.dataset.kid;
      card.style.transform = 'scale(0.9)';
      setTimeout(() => {
        window.location.href = `planner.html?kid=${kidId}`;
      }, 200);
    });
  });
}

function getLevelName(kid) {
  const names = ['', '数据感知', '规律识别', '智能涌现', '完整形态'];
  const level = calcAILevel(kid.streak);
  return names[level];
}

function calcAILevel(streak) {
  if (streak >= 42) return 4;
  if (streak >= 21) return 3;
  if (streak >= 7) return 2;
  return 1;
}

function initStarfield(canvas) {
  canvas.width = window.innerWidth;
  canvas.height = window.innerHeight;
  const ctx = canvas.getContext('2d');
  const stars = Array.from({ length: 150 }, () => ({
    x: Math.random() * canvas.width,
    y: Math.random() * canvas.height,
    r: Math.random() * 1.5 + 0.5,
    alpha: Math.random(),
    speed: Math.random() * 0.3 + 0.1,
    phase: Math.random() * Math.PI * 2,
  }));

  function draw() {
    ctx.clearRect(0, 0, canvas.width, canvas.height);
    stars.forEach(s => {
      s.alpha += (Math.sin(Date.now() * 0.001 * s.speed + s.phase) + 1) * 0.005;
      s.alpha = Math.max(0.1, Math.min(0.7, s.alpha));
      ctx.beginPath();
      ctx.arc(s.x, s.y, s.r, 0, Math.PI * 2);
      ctx.fillStyle = `rgba(255,255,255,${s.alpha})`;
      ctx.fill();
    });
    requestAnimationFrame(draw);
  }
  draw();
}

init();
</script>
</body>
</html>
```

- [ ] **Step 2: Open in browser, verify both canvases render and starfield animates**

```bash
open http://localhost:8000
```

Expected: Two dark circles (AIPet not yet implemented — will be black/empty), 150 star particles drifting, "轻触 AI 伙伴进入" pulsing at bottom.

- [ ] **Step 3: Commit**

```bash
cd summer-ai-planner && git add index.html && git commit -m "feat: add welcome page with dual pet layout and starfield"
```

---

