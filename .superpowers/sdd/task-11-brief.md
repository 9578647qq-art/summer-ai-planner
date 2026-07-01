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

### Task 11: GitHub Pages deployment

**Files:**
- Create: `summer-ai-planner/.github/workflows/deploy.yml` (optional — or just push)

- [ ] **Step 1: Create GitHub repo and push**

```bash
cd summer-ai-planner
git remote add origin git@github.com:<username>/summer-ai-planner.git
git branch -M main
git push -u origin main
```

- [ ] **Step 2: Enable GitHub Pages**

```bash
gh repo edit --enable-pages --branch main --path /
# Or manually: Settings → Pages → Source: Deploy from branch → main → /
```

- [ ] **Step 3: Verify on iPad**

Open `https://<username>.github.io/summer-ai-planner/` in iPad Safari
→ Tap Share → "Add to Home Screen"
→ Open from home screen — should be fullscreen standalone

- [ ] **Step 4: Commit any remaining changes**

```bash
cd summer-ai-planner && git add -A && git commit -m "chore: final deployment tweaks"
```

---
