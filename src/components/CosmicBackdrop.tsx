import React, { useEffect, useRef } from 'react';

interface StarNode {
  x: number;
  y: number;
  radius: number;
  baseAlpha: number;
  twinkleSpeed: number;
  phase: number;
  driftSpeed: number;
  driftX: number;
  tint: string;
  isSparkle: boolean;
}

interface ShootingStar {
  x: number;
  y: number;
  vx: number;
  vy: number;
  len: number;
  life: number;
  maxLife: number;
  tint: string;
}

const STAR_CAP = 64;

function createStars(width: number, height: number): StarNode[] {
  const tints = [
    '255, 255, 255',   // Crisp starlight white
    '228, 228, 231',   // Warm silver
    '110, 231, 183',   // Emerald aurora
    '103, 232, 249',   // Ice cyan
    '253, 224, 71',    // Distant golden star
  ];
  const stars: StarNode[] = [];
  for (let i = 0; i < STAR_CAP; i++) {
    const isBright = i % 9 === 0;
    stars.push({
      x: Math.random() * width,
      y: Math.random() * height,
      radius: isBright ? 1.95 : i % 3 === 0 ? 1.35 : 0.9,
      baseAlpha: isBright ? 0.85 : 0.38 + Math.random() * 0.45,
      twinkleSpeed: 0.014 + Math.random() * 0.022,
      phase: Math.random() * Math.PI * 2,
      driftSpeed: 0.12 + Math.random() * 0.22,
      driftX: (Math.random() - 0.5) * 0.05,
      tint: tints[i % tints.length],
      isSparkle: isBright,
    });
  }
  return stars;
}

function spawnShootingStar(width: number, height: number): ShootingStar {
  const tints = ['255, 255, 255', '103, 232, 249', '110, 231, 183', '253, 224, 71'];
  const startX = width * (0.15 + Math.random() * 0.75);
  const startY = height * (0.04 + Math.random() * 0.38);
  const speed = 6.5 + Math.random() * 4.5;
  const angle = Math.PI * (0.68 + Math.random() * 0.14); // Diagonal down-left or down-right
  const dir = Math.random() > 0.5 ? 1 : -1;
  return {
    x: startX,
    y: startY,
    vx: Math.cos(angle) * speed * -dir,
    vy: Math.sin(angle) * speed,
    len: 70 + Math.random() * 55,
    life: 0,
    maxLife: 42 + Math.floor(Math.random() * 24),
    tint: tints[Math.floor(Math.random() * tints.length)],
  };
}

export const CosmicBackdrop: React.FC = React.memo(() => {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    const prefersReducedMotion =
      typeof window !== 'undefined' &&
      window.matchMedia('(prefers-reduced-motion: reduce)').matches;

    let width = window.innerWidth || 1280;
    let height = window.innerHeight || 720;
    const dpr = Math.min(window.devicePixelRatio || 1, 1.5);

    const resize = () => {
      width = window.innerWidth || 1280;
      height = window.innerHeight || 720;
      canvas.width = Math.round(width * dpr);
      canvas.height = Math.round(height * dpr);
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    };
    resize();

    const stars = createStars(width, height);
    const meteors: ShootingStar[] = [];
    let rafId: number | null = null;
    let frame = 0;
    let nextMeteorFrame = 90;

    const drawFrame = (animate: boolean) => {
      ctx.clearRect(0, 0, width, height);
      if (animate) frame += 1;

      // Subtle minimalist cosmic orbit arcs (slowly rotating geometry)
      const cx = width * 0.52;
      const cy = height * 0.44;
      const baseR = Math.min(width, height) * 0.44;
      const rot = animate ? frame * 0.00055 : 0;

      ctx.save();
      ctx.translate(cx, cy);
      ctx.rotate(rot);

      ctx.strokeStyle = 'rgba(255, 255, 255, 0.055)';
      ctx.lineWidth = 0.8;
      ctx.beginPath();
      ctx.ellipse(0, 0, baseR * 1.18, baseR * 0.62, -0.26, 0, Math.PI * 2);
      ctx.stroke();

      ctx.strokeStyle = 'rgba(29, 185, 84, 0.075)';
      ctx.beginPath();
      ctx.ellipse(0, 0, baseR * 0.82, baseR * 0.82, 0.35, 0, Math.PI * 2);
      ctx.stroke();

      // Tiny starlight satellites gliding along the orbital rings
      if (animate) {
        const satAngleA = frame * 0.0042;
        const ax = Math.cos(satAngleA) * baseR * 0.82;
        const ay = Math.sin(satAngleA) * baseR * 0.82;
        ctx.fillStyle = 'rgba(34, 211, 238, 0.72)';
        ctx.beginPath();
        ctx.arc(ax, ay, 1.8, 0, Math.PI * 2);
        ctx.fill();

        const satAngleB = -frame * 0.0031 + 2.1;
        const bx = Math.cos(satAngleB) * baseR * 1.18;
        const by = Math.sin(satAngleB) * baseR * 0.62;
        const cosR = Math.cos(-0.26);
        const sinR = Math.sin(-0.26);
        const rx = bx * cosR - by * sinR;
        const ry = bx * sinR + by * cosR;
        ctx.fillStyle = 'rgba(251, 191, 36, 0.72)';
        ctx.beginPath();
        ctx.arc(rx, ry, 1.6, 0, Math.PI * 2);
        ctx.fill();
      }
      ctx.restore();

      // Parallax twinkling starfield
      for (let i = 0; i < stars.length; i++) {
        const s = stars[i];
        if (animate) {
          s.y -= s.driftSpeed;
          s.x += s.driftX;
          if (s.y < -4) {
            s.y = height + 4;
            s.x = Math.random() * width;
          }
          if (s.x < -4) s.x = width + 4;
          if (s.x > width + 4) s.x = -4;
        }

        const twinkle = animate
          ? 0.58 + 0.42 * Math.sin(frame * s.twinkleSpeed + s.phase)
          : 0.85;
        const alpha = Math.min(0.95, Math.max(0.2, s.baseAlpha * twinkle));

        ctx.fillStyle = `rgba(${s.tint}, ${alpha.toFixed(3)})`;
        ctx.beginPath();
        ctx.arc(s.x, s.y, s.radius, 0, Math.PI * 2);
        ctx.fill();

        // Crisp 4-point cosmic glint on brightest stars
        if (s.isSparkle && alpha > 0.55) {
          const arm = s.radius * (2.6 + twinkle * 1.2);
          ctx.strokeStyle = `rgba(${s.tint}, ${(alpha * 0.48).toFixed(3)})`;
          ctx.lineWidth = 0.7;
          ctx.beginPath();
          ctx.moveTo(s.x - arm, s.y);
          ctx.lineTo(s.x + arm, s.y);
          ctx.moveTo(s.x, s.y - arm);
          ctx.lineTo(s.x, s.y + arm);
          ctx.stroke();
        }
      }

      // Periodic minimalist shooting stars
      if (animate) {
        if (frame >= nextMeteorFrame && meteors.length < 2) {
          meteors.push(spawnShootingStar(width, height));
          nextMeteorFrame = frame + 150 + Math.floor(Math.random() * 190);
        }

        for (let i = meteors.length - 1; i >= 0; i--) {
          const m = meteors[i];
          m.x += m.vx;
          m.y += m.vy;
          m.life += 1;

          const progress = m.life / m.maxLife;
          const fade = Math.sin(progress * Math.PI);
          const mag = Math.hypot(m.vx, m.vy) || 1;
          const tailX = m.x - (m.vx / mag) * m.len;
          const tailY = m.y - (m.vy / mag) * m.len;

          const grad = ctx.createLinearGradient(m.x, m.y, tailX, tailY);
          grad.addColorStop(0, `rgba(${m.tint}, ${(0.88 * fade).toFixed(3)})`);
          grad.addColorStop(0.35, `rgba(${m.tint}, ${(0.35 * fade).toFixed(3)})`);
          grad.addColorStop(1, `rgba(${m.tint}, 0)`);

          ctx.strokeStyle = grad;
          ctx.lineWidth = 1.35;
          ctx.beginPath();
          ctx.moveTo(m.x, m.y);
          ctx.lineTo(tailX, tailY);
          ctx.stroke();

          ctx.fillStyle = `rgba(255, 255, 255, ${(0.95 * fade).toFixed(3)})`;
          ctx.beginPath();
          ctx.arc(m.x, m.y, 1.5, 0, Math.PI * 2);
          ctx.fill();

          if (m.life >= m.maxLife) {
            meteors.splice(i, 1);
          }
        }
      }
    };

    const stopLoop = () => {
      if (rafId !== null) {
        window.cancelAnimationFrame(rafId);
        rafId = null;
      }
    };

    const startLoop = () => {
      if (prefersReducedMotion || document.hidden || rafId !== null) return;
      const tick = () => {
        rafId = null;
        if (document.hidden) return;
        drawFrame(true);
        rafId = window.requestAnimationFrame(tick);
      };
      rafId = window.requestAnimationFrame(tick);
    };

    const handleVisibilityChange = () => {
      if (document.hidden) {
        stopLoop();
      } else {
        startLoop();
      }
    };

    const handleResize = () => {
      resize();
      if (prefersReducedMotion || document.hidden) {
        drawFrame(false);
      }
    };

    drawFrame(!prefersReducedMotion);
    if (!prefersReducedMotion && !document.hidden) {
      startLoop();
    }

    document.addEventListener('visibilitychange', handleVisibilityChange);
    window.addEventListener('resize', handleResize);

    return () => {
      stopLoop();
      document.removeEventListener('visibilitychange', handleVisibilityChange);
      window.removeEventListener('resize', handleResize);
    };
  }, []);

  return (
    <div
      aria-hidden="true"
      className="pointer-events-none fixed inset-0 z-0 overflow-hidden bg-[#000000]"
    >
      {/* Live Color-Shifting Universe Aurora Orbs (pure black + emerald/cyan/gold, zero purple) */}
      <div
        className="sonora-nebula-1 absolute -top-[18%] -left-[10%] h-[72vh] w-[72vw] rounded-full"
        style={{
          background:
            'radial-gradient(circle at center, rgba(29, 185, 84, 0.16) 0%, rgba(20, 184, 166, 0.06) 38%, rgba(0, 0, 0, 0) 70%)',
        }}
      />
      <div
        className="sonora-nebula-2 absolute -bottom-[20%] -right-[8%] h-[76vh] w-[76vw] rounded-full"
        style={{
          background:
            'radial-gradient(circle at center, rgba(6, 182, 212, 0.15) 0%, rgba(29, 185, 84, 0.06) 40%, rgba(0, 0, 0, 0) 70%)',
        }}
      />
      <div
        className="sonora-nebula-3 absolute top-[24%] left-[26%] h-[54vh] w-[54vw] rounded-full"
        style={{
          background:
            'radial-gradient(circle at center, rgba(245, 158, 11, 0.08) 0%, rgba(255, 255, 255, 0.03) 36%, rgba(0, 0, 0, 0) 68%)',
        }}
      />

      {/* GPU-accelerated Universe Starfield, Orbital Rings & Shooting Stars */}
      <canvas
        ref={canvasRef}
        style={{ willChange: 'transform' }}
        className="absolute inset-0 w-full h-full block"
      />
    </div>
  );
});

CosmicBackdrop.displayName = 'CosmicBackdrop';
