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

### Task 1: Project scaffolding and global CSS

**Files:**
- Create: `summer-ai-planner/css/style.css`
- Create: `summer-ai-planner/js/db.js` (empty stub)
- Create: `summer-ai-planner/js/animations.js` (empty stub)
- Create: `summer-ai-planner/js/ai-pet.js` (empty stub)
- Create: `summer-ai-planner/README.md`

**Produces:**
- CSS custom properties consumed by all HTML pages
- `.glass-panel` utility class
- Base body/typography reset

- [ ] **Step 1: Create directory structure**

```bash
mkdir -p summer-ai-planner/css summer-ai-planner/js
```

- [ ] **Step 2: Write global CSS with design tokens**

Create `summer-ai-planner/css/style.css`:

```css
/* === Design Tokens === */
:root {
  --bg-deep: #0a0e17;
  --bg-surface: rgba(255, 255, 255, 0.04);
  --border-subtle: rgba(255, 255, 255, 0.08);
  --text-primary: rgba(255, 255, 255, 0.92);
  --text-secondary: rgba(255, 255, 255, 0.55);
  --text-dim: rgba(255, 255, 255, 0.30);
  --accent-gege: #f0a040;
  --accent-didi: #40a0f0;
  --accent-gege-glow: rgba(240, 160, 64, 0.3);
  --accent-didi-glow: rgba(64, 160, 240, 0.3);
  --success: #4ade80;

  --task-reading: #f0c040;
  --task-exercise: #f06040;
  --task-homework: #9060f0;
  --task-chore: #40d0a0;
  --task-hobby: #f060a0;

  --radius-sm: 12px;
  --radius-md: 20px;
  --radius-lg: 28px;

  --font-stack: -apple-system, "SF Pro Display", "SF Pro Text", sans-serif;
  --touch-min: 60px;
  --topbar-h: 48px;
  --bottombar-h: 56px;
}

/* === Reset === */
*, *::before, *::after {
  margin: 0;
  padding: 0;
  box-sizing: border-box;
}

html, body {
  width: 100%;
  height: 100%;
  overflow: hidden;
  background: var(--bg-deep);
  color: var(--text-primary);
  font-family: var(--font-stack);
  font-variant-numeric: tabular-nums;
  -webkit-tap-highlight-color: transparent;
  -webkit-user-select: none;
  user-select: none;
  touch-action: manipulation;
}

/* === Glass Panel === */
.glass-panel {
  background: var(--bg-surface);
  border: 1px solid var(--border-subtle);
  backdrop-filter: blur(20px);
  -webkit-backdrop-filter: blur(20px);
  border-radius: var(--radius-md);
}

/* === Top/Bottom Bars === */
.topbar {
  position: fixed;
  top: 0; left: 0; right: 0;
  height: var(--topbar-h);
  display: flex;
  align-items: center;
  justify-content: space-between;
  padding: 0 16px;
  z-index: 100;
  background: rgba(10, 14, 23, 0.6);
  backdrop-filter: blur(12px);
  -webkit-backdrop-filter: blur(12px);
}

.bottombar {
  position: fixed;
  bottom: 0; left: 0; right: 0;
  height: var(--bottombar-h);
  display: flex;
  align-items: center;
  justify-content: space-between;
  padding: 0 20px;
  z-index: 100;
}

.bottombar .glass-panel {
  width: 100%;
  height: 100%;
  display: flex;
  align-items: center;
  justify-content: space-between;
  padding: 0 16px;
  border-radius: var(--radius-md) var(--radius-md) 0 0;
}

/* === Buttons === */
.icon-btn {
  width: var(--touch-min);
  height: var(--touch-min);
  display: flex;
  align-items: center;
  justify-content: center;
  font-size: 24px;
  color: var(--text-secondary);
  background: none;
  border: none;
  cursor: pointer;
  border-radius: 50%;
  transition: background 200ms, color 200ms;
}
.icon-btn:active {
  background: var(--bg-surface);
  color: var(--text-primary);
}

/* === Progress Bar === */
.progress-bar {
  height: 4px;
  border-radius: 2px;
  background: rgba(255,255,255,0.08);
  overflow: hidden;
}
.progress-bar-fill {
  height: 100%;
  border-radius: 2px;
  background: var(--success);
  transition: width 500ms ease-out;
}

/* === Page Transitions === */
.page-enter {
  animation: pageIn 400ms ease-in-out forwards;
}
@keyframes pageIn {
  from { opacity: 0; transform: scale(0.96); }
  to   { opacity: 1; transform: scale(1); }
}

/* === Responsive Text === */
h1 { font-size: clamp(1.5rem, 4vw, 2.5rem); font-weight: 600; }
h2 { font-size: clamp(1.2rem, 3vw, 1.8rem); font-weight: 500; }
.data-large { font-size: clamp(2rem, 6vw, 4rem); font-weight: 700; }
.data-medium { font-size: clamp(1rem, 2.5vw, 1.5rem); font-weight: 600; }
.text-caption { font-size: 0.85rem; color: var(--text-secondary); }

/* === Reduced Motion === */
@media (prefers-reduced-motion: reduce) {
  *, *::before, *::after {
    animation-duration: 0.01ms !important;
    animation-iteration-count: 1 !important;
    transition-duration: 0.01ms !important;
  }
}
```

- [ ] **Step 3: Create empty JS stubs**

```bash
touch summer-ai-planner/js/db.js
touch summer-ai-planner/js/animations.js
touch summer-ai-planner/js/ai-pet.js
```

- [ ] **Step 4: Create README**

Create `summer-ai-planner/README.md`:

```markdown
# AI 成长伙伴

暑期 AI 伙伴日程管理 — 面向小学生的 AI 训练控制台体验。

## 使用

1. 部署到 GitHub Pages 或本地 `python3 -m http.server`
2. iPad Safari 打开 → 添加到主屏幕
3. 孩子选择自己的 AI 伙伴开始使用

## 技术

纯 HTML/CSS/JS，IndexedDB 存储，Canvas 渲染 AI 伙伴。
```

- [ ] **Step 5: Commit**

```bash
cd summer-ai-planner && git init && git add -A && git commit -m "feat: project scaffolding with global CSS tokens"
```

---

