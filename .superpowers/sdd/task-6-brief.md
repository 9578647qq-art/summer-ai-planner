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

### Task 6: Canvas particle system foundation

**Files:**
- Modify: `summer-ai-planner/js/animations.js`

**Produces:**
- `ParticleEngine` class — creates/draws/updates particle arrays
- `emitBurst(x, y, count, color, speed)` — burst from point
- `emitStream(fromX, fromY, toX, toY, count, color)` — directed stream

- [ ] **Step 1: Write particle engine**

Replace `summer-ai-planner/js/animations.js`:

```javascript
// Particle engine shared by starfield, orbs, celebration
class Particle {
  constructor(x, y, vx, vy, life, decay, size, color, glow = false) {
    this.x = x; this.y = y;
    this.vx = vx; this.vy = vy;
    this.life = life; this.decay = decay;
    this.size = size; this.color = color; this.glow = glow;
  }
  update(dt = 1) {
    this.x += this.vx * dt;
    this.y += this.vy * dt;
    this.life -= this.decay * dt;
  }
  get alive() { return this.life > 0; }
}

class ParticleEngine {
  constructor(canvasId, maxParticles = 200) {
    this.canvas = document.getElementById(canvasId);
    this.ctx = this.canvas.getContext('2d');
    this.particles = [];
    this.maxParticles = maxParticles;
    this.resize();
    window.addEventListener('resize', () => this.resize());
  }
  resize() {
    this.canvas.width = window.innerWidth;
    this.canvas.height = window.innerHeight;
  }
  emit(x, y, count, color, options = {}) {
    const {
      speed = 2,
      spread = Math.PI * 2,
      life = 1,
      decay = 0.02,
      size = 3,
      glow = false,
      angleOffset = 0,
    } = options;
    for (let i = 0; i < count; i++) {
      if (this.particles.length >= this.maxParticles) break;
      const angle = angleOffset + (Math.random() - 0.5) * spread;
      const spd = speed * (0.5 + Math.random());
      const vx = Math.cos(angle) * spd;
      const vy = Math.sin(angle) * spd;
      this.particles.push(new Particle(x, y, vx, vy, life, decay, size, color, glow));
    }
  }
  emitStream(fromX, fromY, toX, toY, count, color) {
    for (let i = 0; i < count; i++) {
      if (this.particles.length >= this.maxParticles) break;
      const t = i / count;
      const x = fromX + (toX - fromX) * t;
      const y = fromY + (toY - fromY) * t + (Math.random() - 0.5) * 40;
      const angle = Math.atan2(toY - fromY, toX - fromX);
      const vx = Math.cos(angle) * 1 + (Math.random() - 0.5) * 0.5;
      const vy = Math.sin(angle) * 1 + (Math.random() - 0.5) * 0.5;
      this.particles.push(new Particle(x, y, vx, vy, 0.8 + Math.random() * 0.2, 0.025, 3, color, true));
    }
  }
  update() {
    const dt = 1;
    for (let i = this.particles.length - 1; i >= 0; i--) {
      this.particles[i].update(dt);
      if (!this.particles[i].alive) {
        this.particles.splice(i, 1);
      }
    }
  }
  draw(alpha = 1) {
    const ctx = this.ctx;
    ctx.clearRect(0, 0, this.canvas.width, this.canvas.height);
    for (const p of this.particles) {
      ctx.save();
      ctx.globalAlpha = p.life * alpha;
      if (p.glow) {
        ctx.shadowColor = p.color;
        ctx.shadowBlur = p.size * 3;
      }
      ctx.fillStyle = p.color;
      ctx.beginPath();
      ctx.arc(p.x, p.y, p.size * p.life, 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();
    }
  }
  clear() {
    this.particles = [];
  }
}

// Prefers reduced motion check
function prefersReducedMotion() {
  return window.matchMedia('(prefers-reduced-motion: reduce)').matches;
}
```

- [ ] **Step 2: Verify in browser**

```javascript
// In console on any page
import { ParticleEngine } from './js/animations.js';
const eng = new ParticleEngine('starfield');
eng.emit(400, 400, 50, '#f0a040', { speed: 5, life: 2, glow: true });
setInterval(() => { eng.update(); eng.draw(); }, 33);
// Should see 50 gold particles burst from center
```

- [ ] **Step 3: Commit**

```bash
cd summer-ai-planner && git add js/animations.js && git commit -m "feat: add ParticleEngine with burst and stream emission"
```

---

