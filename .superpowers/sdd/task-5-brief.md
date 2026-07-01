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

### Task 5: Log page HTML structure

**Files:**
- Create: `summer-ai-planner/log.html`

**Consumes:** `css/style.css`

**Produces:**
- Heatmap section
- Ability tree section
- Sibling comparison section

- [ ] **Step 1: Write log.html skeleton**

Create `summer-ai-planner/log.html`:

```html
<!DOCTYPE html>
<html lang="zh-CN">
<head>
<meta charset="UTF-8">
<meta name="viewport" content="width=device-width, initial-scale=1.0, viewport-fit=cover">
<title>AI 成长伙伴 - 训练日志</title>
<link rel="stylesheet" href="css/style.css">
<style>
  .log-page {
    width: 100vw;
    height: 100vh;
    overflow-y: auto;
    padding: calc(var(--topbar-h) + 20px) 20px 40px;
  }
  .log-page h2 {
    margin: 24px 0 16px;
  }
  /* Heatmap */
  .heatmap-grid {
    display: grid;
    grid-template-columns: 80px repeat(7, 1fr);
    gap: 8px;
    align-items: center;
    padding: 20px;
  }
  .heatmap-label {
    font-size: 0.85rem;
    color: var(--text-secondary);
    text-align: right;
    padding-right: 8px;
  }
  .heatmap-header {
    text-align: center;
    font-size: 0.8rem;
    color: var(--text-dim);
  }
  .heatmap-dot {
    width: 28px;
    height: 28px;
    border-radius: 50%;
    margin: 0 auto;
    transition: all 400ms ease-out;
  }
  .heatmap-dot.empty {
    background: rgba(255,255,255,0.08);
    width: 8px;
    height: 8px;
  }
  .heatmap-summary {
    display: flex;
    justify-content: space-between;
    padding: 12px 20px;
  }
  /* Ability Tree */
  .ability-tree {
    padding: 16px 20px;
    display: flex;
    flex-direction: column;
    gap: 0;
  }
  .ability-node {
    display: flex;
    align-items: center;
    gap: 16px;
    padding: 12px 0;
    position: relative;
  }
  .ability-node::before {
    content: '';
    position: absolute;
    left: 18px;
    top: 0;
    bottom: 0;
    width: 2px;
    background: rgba(255,255,255,0.08);
  }
  .ability-node:first-child::before { top: 50%; }
  .ability-node:last-child::before { bottom: 50%; }
  .ability-dot {
    width: 36px;
    height: 36px;
    border-radius: 50%;
    flex-shrink: 0;
    z-index: 1;
    display: flex;
    align-items: center;
    justify-content: center;
    font-size: 16px;
  }
  .ability-dot.unlocked {
    background: var(--success);
    box-shadow: 0 0 16px rgba(74, 222, 128, 0.4);
  }
  .ability-dot.locked {
    background: rgba(255,255,255,0.06);
    border: 1px solid rgba(255,255,255,0.1);
  }
  .ability-info { flex: 1; }
  .ability-name { font-weight: 500; }
  .ability-hint { font-size: 0.8rem; color: var(--text-dim); margin-top: 2px; }
  /* Comparison */
  .comparison {
    padding: 20px;
    display: flex;
    flex-direction: column;
    gap: 16px;
  }
  .comp-bar-wrap {
    display: flex;
    align-items: center;
    gap: 12px;
  }
  .comp-label {
    width: 40px;
    text-align: right;
    font-weight: 500;
  }
  .comp-bar {
    flex: 1;
    height: 32px;
    border-radius: 6px;
    display: flex;
    align-items: center;
    padding: 0 12px;
    font-weight: 600;
    transition: width 800ms ease-out;
  }
  .comp-bar.gege { background: var(--accent-gege); color: #0a0e17; }
  .comp-bar.didi { background: var(--accent-didi); color: #0a0e17; }
  .comp-summary {
    text-align: center;
    margin-top: 4px;
  }
</style>
</head>
<body>
<div class="log-page glass-panel" style="margin: 8px; height: calc(100vh - 16px); border-radius: var(--radius-lg);">
  <div class="topbar" style="position: sticky;">
    <button class="icon-btn" onclick="window.location.href='index.html'">←</button>
    <span class="text-caption">训练日志</span>
    <div></div>
  </div>

  <h2>📊 本周热力图</h2>
  <div class="glass-panel" style="margin: 0 12px;">
    <div class="heatmap-grid" id="heatmap-grid"></div>
    <div class="heatmap-summary">
      <span class="text-caption" id="heatmap-rate">完成率: --</span>
      <span class="text-caption" id="heatmap-best">最佳: --</span>
    </div>
  </div>

  <h2>🌳 AI 能力树</h2>
  <div class="glass-panel" style="margin: 0 12px;">
    <div class="ability-tree" id="ability-tree"></div>
  </div>

  <h2>👥 兄弟对比</h2>
  <div class="glass-panel" style="margin: 0 12px;">
    <div class="comparison" id="comparison"></div>
  </div>
</div>

<script type="module" src="js/log.js"></script>
</body>
</html>
```

- [ ] **Step 2: Verify page loads**

Open `http://localhost:8000/log.html?kid=1` — should show scrollable page with three empty glass panel sections.

- [ ] **Step 3: Commit**

```bash
cd summer-ai-planner && git add log.html && git commit -m "feat: add log page skeleton with heatmap/ability/comparison layout"
```

---

## Phase 2: AI Pet Engine

