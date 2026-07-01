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

### Task 7: AI Pet Canvas renderer

**Files:**
- Modify: `summer-ai-planner/js/ai-pet.js`

**Produces:**
- `AIPet` class: constructor(canvasId, {color, level, streak}), start(), stop(), feed(), resize(w, h)
- Renders all 4 evolution stages with 3-layer (core, orbit, outer) architecture
- Breathing + floating animation loop

- [ ] **Step 1: Write AIPet class**

Replace `summer-ai-planner/js/ai-pet.js`:

```javascript
class AIPet {
  constructor(canvasId, { color = '#f0a040', level = 1, streak = 0 } = {}) {
    this.canvas = document.getElementById(canvasId);
    this.cw = this.canvas.width;
    this.ch = this.canvas.height;
    this.ctx = this.canvas.getContext('2d');
    this.color = color;
    this.level = level;
    this.streak = streak;
    this.time = 0;
    this.running = false;
    this.feedFlash = 0;
    this.blinkTimer = 0;
    this.blinkState = false;
    this.orbitParticles = [];
    this._initOrbitParticles();
  }

  _initOrbitParticles() {
    this.orbitParticles = [];
    const count = this.level === 1 ? 0 : this.level === 2 ? 16 : this.level === 3 ? 30 : 50;
    const orbits = this.level === 2 ? 2 : this.level === 3 ? 4 : this.level === 4 ? 5 : 0;
    for (let i = 0; i < count; i++) {
      this.orbitParticles.push({
        orbit: i % orbits,
        totalOrbits: orbits,
        angle: (Math.PI * 2 / count) * i,
        speed: 0.3 + Math.random() * 0.7,
        rx: 0.3 + Math.random() * 0.4,
        ry: 0.15 + Math.random() * 0.2,
        size: 1 + Math.random() * 2,
        alpha: 0.4 + Math.random() * 0.4,
      });
    }
  }

  start() {
    this.running = true;
    this._loop();
  }

  stop() {
    this.running = false;
  }

  setLevel(level, streak) {
    if (this.level !== level) {
      this.level = level;
      this._initOrbitParticles();
    }
    this.streak = streak;
  }

  feed() {
    this.feedFlash = 1.0;
  }

  _loop() {
    if (!this.running) return;
    this.time += 0.016;
    this.feedFlash = Math.max(0, this.feedFlash - 0.03);

    // Blink timer
    this.blinkTimer += 0.016;
    if (this.blinkTimer > 3) {
      this.blinkState = true;
      if (this.blinkTimer > 3.1) {
        this.blinkState = false;
        this.blinkTimer = 0;
      }
    }

    this._draw();
    requestAnimationFrame(() => this._loop());
  }

  _draw() {
    const ctx = this.ctx;
    const cx = this.cw / 2;
    const cy = this.ch / 2;
    const t = this.time;
    const floatY = Math.sin(t * 1.5) * 8;
    const breathe = 1 + Math.sin(t * 1.2) * 0.05;

    ctx.clearRect(0, 0, this.cw, this.ch);

    const centerY = cy + floatY;

    ctx.save();
    ctx.translate(cx, centerY);
    ctx.scale(breathe, breathe);

    // Feed flash overlay
    const flashAlpha = this.feedFlash * 0.4;
    if (flashAlpha > 0) {
      ctx.save();
      ctx.globalAlpha = flashAlpha;
      const grad = ctx.createRadialGradient(0, 0, 0, 0, 0, 120);
      grad.addColorStop(0, this.color);
      grad.addColorStop(1, 'transparent');
      ctx.fillStyle = grad;
      ctx.beginPath();
      ctx.arc(0, 0, 120, 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();
    }

    // Layer 1: Outer glow
    this._drawOuterGlow(ctx);

    // Layer 2: Orbit particles
    this._drawOrbits(ctx);

    // Layer 3: Core
    this._drawCore(ctx);

    ctx.restore();
  }

  _drawOuterGlow(ctx) {
    const size = 40 + this.level * 15;
    const grad = ctx.createRadialGradient(0, 0, size * 0.5, 0, 0, size * 1.5);
    grad.addColorStop(0, this.color + '30');
    grad.addColorStop(0.5, this.color + '10');
    grad.addColorStop(1, 'transparent');
    ctx.fillStyle = grad;
    ctx.beginPath();
    ctx.arc(0, 0, size * 1.5, 0, Math.PI * 2);
    ctx.fill();
  }

  _drawOrbits(ctx) {
    if (this.level < 2) return;
    const t = this.time;
    for (const p of this.orbitParticles) {
      const orbitAngle = (t * 0.3 * (p.orbit + 1)) % (Math.PI * 2);
      const rx = 55 + p.rx * 40 + p.orbit * 8;
      const ry = 25 + p.ry * 20 + p.orbit * 4;
      const px = Math.cos(p.angle + orbitAngle) * rx;
      const py = Math.sin(p.angle + orbitAngle) * ry;

      ctx.save();
      ctx.globalAlpha = p.alpha;
      ctx.fillStyle = this.color;
      ctx.shadowColor = this.color;
      ctx.shadowBlur = p.size * 2;
      ctx.beginPath();
      ctx.arc(px, py, p.size, 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();
    }

    // Crystal lines (level 3+)
    if (this.level >= 3) {
      ctx.save();
      ctx.strokeStyle = this.color + '20';
      ctx.lineWidth = 0.5;
      const sides = this.level === 4 ? 8 : 6;
      for (let i = 0; i < sides; i++) {
        const a = (Math.PI * 2 / sides) * i + t * 0.2;
        ctx.beginPath();
        ctx.moveTo(Math.cos(a) * 30, Math.sin(a) * 30);
        ctx.lineTo(Math.cos(a) * (70 + this.level * 10), Math.sin(a) * (70 + this.level * 10));
        ctx.stroke();
      }
      ctx.restore();
    }
  }

  _drawCore(ctx) {
    const t = this.time;
    const size = 20 + this.level * 10;
    const coreAlpha = 0.7 + this.feedFlash * 0.3;

    // Main core gradient
    const grad = ctx.createRadialGradient(0, 0, 0, 0, 0, size);
    grad.addColorStop(0, `rgba(255,255,255,${coreAlpha})`);
    grad.addColorStop(0.3, this.color + 'cc');
    grad.addColorStop(0.7, this.color + '40');
    grad.addColorStop(1, 'transparent');

    ctx.fillStyle = grad;
    ctx.beginPath();
    ctx.arc(0, 0, size, 0, Math.PI * 2);
    ctx.fill();

    // Crystal shape (level 3+)
    if (this.level >= 3) {
      const sides = this.level === 4 ? 8 : 6;
      const innerSize = size * 0.5;
      ctx.save();
      ctx.globalAlpha = 0.5 + this.feedFlash * 0.3;
      ctx.strokeStyle = 'rgba(255,255,255,0.6)';
      ctx.lineWidth = 1;
      ctx.beginPath();
      for (let i = 0; i <= sides; i++) {
        const a = (Math.PI * 2 / sides) * i + t * 0.1;
        const r = innerSize + Math.sin(t * 2 + i) * 3;
        const px = Math.cos(a) * r;
        const py = Math.sin(a) * r;
        if (i === 0) ctx.moveTo(px, py);
        else ctx.lineTo(px, py);
      }
      ctx.closePath();
      ctx.stroke();
      ctx.restore();
    }

    // Eyes
    this._drawEyes(ctx, size);
  }

  _drawEyes(ctx, coreSize) {
    const eyeY = -coreSize * 0.15;
    const eyeSpacing = coreSize * 0.35;
    if (this.blinkState) {
      // Blink: thin line
      ctx.strokeStyle = 'rgba(255,255,255,0.9)';
      ctx.lineWidth = 2;
      [-eyeSpacing, eyeSpacing].forEach(ex => {
        ctx.beginPath();
        ctx.moveTo(ex - 6, eyeY);
        ctx.lineTo(ex + 6, eyeY);
        ctx.stroke();
      });
    } else {
      // Open eyes
      [-eyeSpacing, eyeSpacing].forEach(ex => {
        ctx.fillStyle = 'rgba(255,255,255,0.9)';
        ctx.beginPath();
        ctx.ellipse(ex, eyeY, 6, 8, 0, 0, Math.PI * 2);
        ctx.fill();
        // Pupil
        ctx.fillStyle = 'rgba(10,14,23,0.8)';
        ctx.beginPath();
        ctx.arc(ex, eyeY + 1, 3, 0, Math.PI * 2);
        ctx.fill();
      });
    }
  }
}
```

- [ ] **Step 2: Verify in browser — instantiate on index page**

Open `http://localhost:8000` — both pet canvases should now render animated glowing eyes with breathing motion, instead of being black.

- [ ] **Step 3: Commit**

```bash
cd summer-ai-planner && git add js/ai-pet.js && git commit -m "feat: add AIPet canvas renderer with 4-stage evolution"
```

---

## Phase 3: Training Panel (Core Interaction)

