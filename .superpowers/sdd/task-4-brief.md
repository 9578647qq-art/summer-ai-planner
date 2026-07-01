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

### Task 4: Planner page HTML structure

**Files:**
- Create: `summer-ai-planner/planner.html`

**Consumes:** `css/style.css`

**Produces:**
- Top bar with back button and title
- Center pet canvas placeholder
- Five task orb containers (positioned via CSS)
- Bottom bar with progress, streak, partner preview

- [ ] **Step 1: Write planner.html skeleton**

Create `summer-ai-planner/planner.html`:

```html
<!DOCTYPE html>
<html lang="zh-CN">
<head>
<meta charset="UTF-8">
<meta name="viewport" content="width=device-width, initial-scale=1.0, viewport-fit=cover">
<title>AI 成长伙伴 - 训练面板</title>
<link rel="stylesheet" href="css/style.css">
<style>
  .planner-page {
    width: 100vw;
    height: 100vh;
    position: relative;
    overflow: hidden;
    display: flex;
    flex-direction: column;
  }
  #starfield {
    position: fixed;
    top: 0; left: 0;
    width: 100%; height: 100%;
    z-index: 0;
  }
  .main-stage {
    flex: 1;
    display: flex;
    align-items: center;
    justify-content: center;
    position: relative;
    z-index: 1;
    margin-top: var(--topbar-h);
    margin-bottom: var(--bottombar-h);
  }
  #pet-canvas {
    width: 280px;
    height: 280px;
  }
  /* Task orbs orbiting the pet */
  .orb-ring {
    position: absolute;
    /* Will be positioned by JS around the pet canvas center */
  }
  .task-orb {
    position: absolute;
    width: 72px;
    height: 72px;
    border-radius: 50%;
    display: flex;
    flex-direction: column;
    align-items: center;
    justify-content: center;
    cursor: pointer;
    transition: transform 600ms cubic-bezier(0.34, 1.56, 0.64, 1),
                opacity 400ms ease-out,
                box-shadow 400ms ease-out;
    -webkit-tap-highlight-color: transparent;
  }
  .task-orb.pending {
    opacity: 0.4;
    box-shadow: 0 0 12px var(--orb-color, rgba(255,255,255,0.1));
    background: rgba(255,255,255,0.03);
    border: 1px solid rgba(255,255,255,0.08);
  }
  .task-orb.done {
    opacity: 1;
    box-shadow: 0 0 28px var(--orb-color, rgba(255,255,255,0.3)),
                0 0 60px var(--orb-color, rgba(255,255,255,0.1));
    background: rgba(255,255,255,0.06);
    border: 1px solid var(--orb-color);
  }
  .task-orb .orb-icon {
    font-size: 26px;
    line-height: 1;
  }
  .task-orb .orb-label {
    font-size: 10px;
    color: var(--text-secondary);
    margin-top: 2px;
  }
  .task-orb.done .orb-label {
    color: var(--text-primary);
  }
  /* Progress ring around done orb */
  .check-ring {
    position: absolute;
    top: -4px; left: -4px;
    right: -4px; bottom: -4px;
    border-radius: 50%;
    border: 2px solid var(--success);
    opacity: 0;
    transition: opacity 400ms;
  }
  .task-orb.done .check-ring {
    opacity: 1;
  }
  /* Progress bar in bottom bar */
  .progress-wrap {
    display: flex;
    align-items: center;
    gap: 10px;
  }
  .progress-wrap .progress-bar {
    width: 120px;
  }
  .streak-badge {
    display: flex;
    align-items: center;
    gap: 6px;
    font-weight: 600;
  }
  .streak-badge .fire {
    font-size: 20px;
  }
  /* Partner preview in bottom bar */
  .partner-preview {
    display: flex;
    align-items: center;
    gap: 8px;
    cursor: pointer;
    padding: 4px 8px;
    border-radius: var(--radius-sm);
    transition: background 200ms;
  }
  .partner-preview:active {
    background: var(--bg-surface);
  }
  .partner-mini-ring {
    width: 28px;
    height: 28px;
    border-radius: 50%;
    border: 2px solid rgba(255,255,255,0.2);
  }
  /* Partner slide panel */
  .partner-panel {
    position: fixed;
    top: 0; right: 0;
    width: 300px;
    height: 100%;
    background: rgba(10, 14, 23, 0.95);
    backdrop-filter: blur(30px);
    -webkit-backdrop-filter: blur(30px);
    border-left: 1px solid var(--border-subtle);
    z-index: 200;
    transform: translateX(100%);
    transition: transform 400ms cubic-bezier(0.16, 1, 0.3, 1);
    padding: 20px;
    display: flex;
    flex-direction: column;
    align-items: center;
    gap: 16px;
  }
  .partner-panel.open {
    transform: translateX(0);
  }
  .panel-overlay {
    position: fixed;
    top: 0; left: 0;
    width: 100%; height: 100%;
    background: rgba(0,0,0,0.4);
    z-index: 199;
    opacity: 0;
    pointer-events: none;
    transition: opacity 400ms;
  }
  .panel-overlay.open {
    opacity: 1;
    pointer-events: auto;
  }
  /* Celebration overlay */
  #celebrate-canvas {
    position: fixed;
    top: 0; left: 0;
    width: 100%; height: 100%;
    z-index: 150;
    pointer-events: none;
  }
</style>
</head>
<body>
<div class="planner-page page-enter">
  <canvas id="starfield"></canvas>
  <canvas id="celebrate-canvas"></canvas>

  <!-- Top Bar -->
  <div class="topbar">
    <button class="icon-btn" onclick="window.location.href='index.html'">←</button>
    <span class="text-caption">AI 成长伙伴</span>
    <button class="icon-btn" id="btn-export" title="导出数据">📤</button>
  </div>

  <!-- Main Stage -->
  <div class="main-stage" id="main-stage">
    <canvas id="pet-canvas" width="300" height="300"></canvas>
    <!-- Task orbs injected by JS -->
  </div>

  <!-- Bottom Bar -->
  <div class="bottombar">
    <div class="glass-panel">
      <div class="progress-wrap">
        <span class="data-medium" id="progress-text">0/5</span>
        <div class="progress-bar">
          <div class="progress-bar-fill" id="progress-fill" style="width: 0%"></div>
        </div>
      </div>
      <div class="streak-badge">
        <span class="fire">🔥</span>
        <span class="data-medium" id="streak-num">0</span>
        <span class="text-caption">天</span>
      </div>
      <div class="partner-preview" id="partner-btn">
        <span class="text-caption">兄弟</span>
        <div class="partner-mini-ring" id="partner-ring"></div>
        <span id="partner-progress">0/5</span>
      </div>
    </div>
  </div>

  <!-- Partner Panel Overlay -->
  <div class="panel-overlay" id="panel-overlay"></div>
  <div class="partner-panel" id="partner-panel">
    <h2 id="partner-name">兄弟</h2>
    <canvas id="partner-pet-canvas" width="150" height="150"></canvas>
    <div id="partner-tasks"></div>
    <div class="text-caption" id="partner-stats"></div>
  </div>
</div>

<script type="module" src="js/planner.js"></script>
</body>
</html>
```

- [ ] **Step 2: Verify page loads**

Open `http://localhost:8000/planner.html?kid=1` — should show dark page with top bar, empty center, and bottom bar with glass panel.

- [ ] **Step 3: Commit**

```bash
cd summer-ai-planner && git add planner.html && git commit -m "feat: add planner page skeleton with topbar/bottombar"
```

---

