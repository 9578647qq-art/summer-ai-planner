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

// Shared starfield background animation with reduced-motion support
function initStarfield(canvas) {
  canvas.width = window.innerWidth;
  canvas.height = window.innerHeight;
  const ctx = canvas.getContext('2d');
  const stars = Array.from({ length: 120 }, () => ({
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
    if (!prefersReducedMotion()) {
      requestAnimationFrame(draw);
    }
  }

  if (prefersReducedMotion()) {
    draw(); // draw once, no animation
  } else {
    draw(); // starts the rAF loop
  }

  window.addEventListener('resize', () => {
    canvas.width = window.innerWidth;
    canvas.height = window.innerHeight;
  });
}

export { ParticleEngine, initStarfield };
