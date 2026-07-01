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

### Task 10: PWA manifest and Service Worker

**Files:**
- Create: `summer-ai-planner/manifest.json`
- Create: `summer-ai-planner/sw.js`
- Modify: `summer-ai-planner/index.html` (add manifest link + SW registration)
- Modify: `summer-ai-planner/planner.html` (add manifest link + SW registration)
- Modify: `summer-ai-planner/log.html` (add manifest link + SW registration)

- [ ] **Step 1: Create manifest.json**

Create `summer-ai-planner/manifest.json`:

```json
{
  "name": "AI 成长伙伴",
  "short_name": "AI伙伴",
  "start_url": "/summer-ai-planner/",
  "display": "standalone",
  "background_color": "#0a0e17",
  "theme_color": "#0a0e17",
  "orientation": "landscape-primary",
  "icons": [
    {
      "src": "data:image/svg+xml," + encodeURIComponent('<svg xmlns="http://www.w3.org/2000/svg" width="192" height="192"><rect width="192" height="192" fill="#0a0e17" rx="38"/><circle cx="96" cy="96" r="45" fill="#f0a040" opacity="0.8"/><circle cx="96" cy="96" r="20" fill="white" opacity="0.9"/></svg>'),
      "sizes": "192x192",
      "type": "image/svg+xml"
    }
  ]
}
```

Wait — SVG data URI won't work well. Use a canvas-generated PNG. Let me use a simple inline approach.

Actually, let me create the manifest with a data URI approach that works:

Create `summer-ai-planner/manifest.json`:

```json
{
  "name": "AI 成长伙伴",
  "short_name": "AI伙伴",
  "start_url": "/summer-ai-planner/",
  "display": "standalone",
  "background_color": "#0a0e17",
  "theme_color": "#0a0e17",
  "orientation": "landscape-primary",
  "icons": []
}
```

We'll add the icon via a script that generates it on first load.

- [ ] **Step 2: Create Service Worker**

Create `summer-ai-planner/sw.js`:

```javascript
const CACHE_NAME = 'ai-planner-v1';
const PRECACHE_URLS = [
  '/summer-ai-planner/',
  '/summer-ai-planner/index.html',
  '/summer-ai-planner/planner.html',
  '/summer-ai-planner/log.html',
  '/summer-ai-planner/css/style.css',
  '/summer-ai-planner/js/db.js',
  '/summer-ai-planner/js/ai-pet.js',
  '/summer-ai-planner/js/planner.js',
  '/summer-ai-planner/js/log.js',
  '/summer-ai-planner/js/animations.js',
  '/summer-ai-planner/manifest.json',
];

self.addEventListener('install', (event) => {
  event.waitUntil(
    caches.open(CACHE_NAME).then((cache) => cache.addAll(PRECACHE_URLS))
  );
  self.skipWaiting();
});

self.addEventListener('activate', (event) => {
  event.waitUntil(
    caches.keys().then((names) =>
      Promise.all(names.filter(n => n !== CACHE_NAME).map(n => caches.delete(n)))
    )
  );
  self.clients.claim();
});

self.addEventListener('fetch', (event) => {
  event.respondWith(
    caches.match(event.request).then((cached) => cached || fetch(event.request))
  );
});
```

- [ ] **Step 3: Add manifest + SW to all 3 HTML pages**

Add in `<head>` of `index.html`, `planner.html`, `log.html`:

```html
<link rel="manifest" href="manifest.json">
<meta name="apple-mobile-web-app-capable" content="yes">
<meta name="apple-mobile-web-app-status-bar-style" content="black-translucent">
<meta name="apple-mobile-web-app-title" content="AI伙伴">
```

Add before `</body>` of all 3 HTML pages:

```html
<script>
if ('serviceWorker' in navigator) {
  navigator.serviceWorker.register('/summer-ai-planner/sw.js');
}
</script>
```

- [ ] **Step 4: Generate app icon via canvas on index page**

Add to `index.html` init function (after AI pets start):

```javascript
// Generate PWA icon
const iconCanvas = document.createElement('canvas');
iconCanvas.width = 192; iconCanvas.height = 192;
const ictx = iconCanvas.getContext('2d');
ictx.fillStyle = '#0a0e17';
ictx.beginPath(); ictx.roundRect(0, 0, 192, 192, 38); ictx.fill();
ictx.fillStyle = '#f0a040';
ictx.beginPath(); ictx.arc(96, 96, 45, 0, Math.PI*2); ictx.fill();
ictx.fillStyle = 'white';
ictx.beginPath(); ictx.arc(96, 96, 18, 0, Math.PI*2); ictx.fill();
const iconUrl = iconCanvas.toDataURL();
const link = document.createElement('link');
link.rel = 'icon'; link.href = iconUrl;
document.head.appendChild(link);
```

- [ ] **Step 5: Commit**

```bash
cd summer-ai-planner && git add manifest.json sw.js index.html planner.html log.html && git commit -m "feat: add PWA manifest, service worker, and app icon"
```

---

