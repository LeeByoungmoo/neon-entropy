export interface SparkParticle {
  x: number;
  y: number;
  vx: number;
  vy: number;
  radius: number;
  color: string;
  life: number;
  maxLife: number;
  drag: number;
}

export interface ShockwaveRing {
  x: number;
  y: number;
  radius: number;
  maxRadius: number;
  color: string;
  lineWidth: number;
  life: number;
  maxLife: number;
}

export interface FloatingText {
  x: number;
  y: number;
  vy: number;
  text: string;
  color: string;
  fontSize: number;
  life: number;
  maxLife: number;
}

export class ParticleSystem {
  private sparks: SparkParticle[] = [];
  private rings: ShockwaveRing[] = [];
  private texts: FloatingText[] = [];

  public clear(): void {
    this.sparks = [];
    this.rings = [];
    this.texts = [];
  }

  public spawnSparks(
    x: number,
    y: number,
    color: string,
    count = 14,
    speedScale = 1
  ): void {
    for (let i = 0; i < count; i++) {
      const angle = (Math.PI * 2 * i) / count + (Math.random() - 0.5) * 0.45;
      const speed = (65 + Math.random() * 170) * speedScale;
      const maxLife = 0.28 + Math.random() * 0.32;
      this.sparks.push({
        x,
        y,
        vx: Math.cos(angle) * speed,
        vy: Math.sin(angle) * speed,
        radius: 1.6 + Math.random() * 2.4,
        color,
        life: maxLife,
        maxLife,
        drag: 0.92,
      });
    }
    if (this.sparks.length > 420) {
      this.sparks.splice(0, this.sparks.length - 420);
    }
  }

  public spawnShockwave(
    x: number,
    y: number,
    color: string,
    maxRadius = 56,
    lineWidth = 3
  ): void {
    const maxLife = 0.36;
    this.rings.push({
      x,
      y,
      radius: 8,
      maxRadius,
      color,
      lineWidth,
      life: maxLife,
      maxLife,
    });
  }

  public spawnFloatingText(
    x: number,
    y: number,
    text: string,
    color: string,
    magnitude: 'NORMAL' | 'HIGH' | 'MASSIVE' = 'NORMAL'
  ): void {
    const fontSize = magnitude === 'MASSIVE' ? 23 : magnitude === 'HIGH' ? 18 : 14;
    const maxLife = magnitude === 'MASSIVE' ? 1.05 : 0.78;
    this.texts.push({
      x: x + (Math.random() - 0.5) * 14,
      y: y - 8,
      vy: magnitude === 'MASSIVE' ? -72 : -54,
      text,
      color,
      fontSize,
      life: maxLife,
      maxLife,
    });
  }

  public update(dt: number): void {
    const dragStep = Math.pow(0.06, dt);

    for (let i = this.sparks.length - 1; i >= 0; i--) {
      const s = this.sparks[i];
      s.life -= dt;
      if (s.life <= 0) {
        this.sparks.splice(i, 1);
        continue;
      }
      s.x += s.vx * dt;
      s.y += s.vy * dt;
      s.vx *= 1 - (1 - dragStep) * (1 - s.drag);
      s.vy *= 1 - (1 - dragStep) * (1 - s.drag);
    }

    for (let i = this.rings.length - 1; i >= 0; i--) {
      const r = this.rings[i];
      r.life -= dt;
      if (r.life <= 0) {
        this.rings.splice(i, 1);
        continue;
      }
      const progress = 1 - r.life / r.maxLife;
      const eased = 1 - Math.pow(1 - progress, 3);
      r.radius = 8 + (r.maxRadius - 8) * eased;
    }

    for (let i = this.texts.length - 1; i >= 0; i--) {
      const t = this.texts[i];
      t.life -= dt;
      if (t.life <= 0) {
        this.texts.splice(i, 1);
        continue;
      }
      t.y += t.vy * dt;
      t.vy *= Math.pow(0.25, dt);
    }
  }

  public render(ctx: CanvasRenderingContext2D): void {
    // 1. Shockwave rings
    for (const r of this.rings) {
      const alpha = Math.max(0, r.life / r.maxLife);
      ctx.save();
      ctx.globalAlpha = alpha * 0.88;
      ctx.strokeStyle = r.color;
      ctx.lineWidth = r.lineWidth * alpha;
      ctx.shadowBlur = 16;
      ctx.shadowColor = r.color;
      ctx.beginPath();
      ctx.arc(r.x, r.y, r.radius, 0, Math.PI * 2);
      ctx.stroke();
      ctx.restore();
    }

    // 2. Sparks
    for (const s of this.sparks) {
      const alpha = Math.max(0, s.life / s.maxLife);
      ctx.save();
      ctx.globalAlpha = alpha;
      ctx.fillStyle = s.color;
      ctx.shadowBlur = 12;
      ctx.shadowColor = s.color;
      ctx.beginPath();
      ctx.arc(s.x, s.y, s.radius * (0.4 + 0.6 * alpha), 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();
    }

    // 3. Floating popups
    for (const t of this.texts) {
      const progress = 1 - t.life / t.maxLife;
      const alpha = progress < 0.7 ? 1 : Math.max(0, (1 - progress) / 0.3);
      const scale = progress < 0.14 ? 0.75 + (progress / 0.14) * 0.35 : 1.05 - progress * 0.08;
      ctx.save();
      ctx.translate(t.x, t.y);
      ctx.scale(scale, scale);
      ctx.globalAlpha = alpha;
      ctx.font = `800 ${t.fontSize}px 'Orbitron', 'JetBrains Mono', monospace`;
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.shadowBlur = 16;
      ctx.shadowColor = t.color;
      ctx.fillStyle = '#07090F';
      ctx.lineWidth = 4;
      ctx.strokeStyle = 'rgba(7, 9, 15, 0.92)';
      ctx.strokeText(t.text, 0, 0);
      ctx.fillStyle = t.color;
      ctx.fillText(t.text, 0, 0);
      ctx.restore();
    }
  }
}
