import React, { useEffect, useRef } from 'react';

// Cerulean Blue to Light Sea Green (Turquoise Teal) crystal light particle palette
const STAR_COLORS = [
  '165, 243, 252', // Pale crystal cyan (#A5F3FC)
  '153, 246, 228', // Soft sea green / aqua (#99F6E4)
  '125, 211, 252', // Cerulean sky light (#7DD3FC)
  '94, 234, 212',  // Luminous turquoise teal (#5EEAD4)
  '240, 253, 255', // Crisp ice white (#F0FDFF)
];

function drawFourPointStar(ctx, x, y, outerR, innerR) {
  ctx.beginPath();
  for (let i = 0; i < 8; i += 1) {
    const r = i % 2 === 0 ? outerR : innerR;
    const angle = (i * Math.PI) / 4;
    const px = x + Math.cos(angle) * r;
    const py = y + Math.sin(angle) * r;
    if (i === 0) ctx.moveTo(px, py);
    else ctx.lineTo(px, py);
  }
  ctx.closePath();
}

function createStars(width, height) {
  const area = width * height;
  const count = Math.max(22, Math.min(44, Math.round(area / 36000)));
  const stars = [];

  for (let i = 0; i < count; i += 1) {
    // Gentle parallax depth tiers
    const depth = 0.25 + Math.random() * 0.55;
    const isSculptedStar = i % 5 === 0;
    const color = STAR_COLORS[i % STAR_COLORS.length];
    const isWhite = color === '240, 253, 255';

    stars.push({
      x: Math.random() * width,
      y: Math.random() * height,
      depth,
      size: isSculptedStar ? 3.2 + depth * 3.0 : 1.0 + depth * 1.3,
      vx: (Math.random() - 0.5) * 0.04 * depth,
      vy: -(0.015 + Math.random() * 0.028) * depth,
      baseAlpha: isWhite
        ? 0.18 + Math.random() * 0.12
        : 0.11 + depth * 0.10,
      twinklePhase: Math.random() * Math.PI * 2,
      twinkleSpeed: 0.004 + Math.random() * 0.006,
      angle: Math.random() * Math.PI,
      rotSpeed: (Math.random() - 0.5) * 0.001,
      color,
      isSculptedStar,
    });
  }
  return stars;
}

function createNebulae() {
  return [
    { rx: 0.18, ry: 0.22, radius: 0.44, color: '125, 211, 252', alpha: 0.06, depth: 0.06, driftX: 6, driftY: 4, speed: 0.06 },
    { rx: 0.82, ry: 0.26, radius: 0.42, color: '56, 189, 248', alpha: 0.05, depth: 0.08, driftX: -6, driftY: 4, speed: 0.05 },
    { rx: 0.5, ry: 0.78, radius: 0.48, color: '94, 234, 212', alpha: 0.06, depth: 0.05, driftX: 5, driftY: -5, speed: 0.04 },
    { rx: 0.22, ry: 1.25, radius: 0.40, color: '45, 212, 191', alpha: 0.05, depth: 0.07, driftX: -5, driftY: 3, speed: 0.05 },
    { rx: 0.78, ry: 1.45, radius: 0.44, color: '165, 243, 252', alpha: 0.04, depth: 0.06, driftX: 5, driftY: -4, speed: 0.04 },
  ];
}

export default function AmbientStarfield() {
  const canvasRef = useRef(null);

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return undefined;
    const ctx = canvas.getContext('2d');
    if (!ctx) return undefined;

    const reducedMotion =
      typeof window !== 'undefined' &&
      window.matchMedia &&
      window.matchMedia('(prefers-reduced-motion: reduce)').matches;

    let width = window.innerWidth;
    let height = window.innerHeight;
    let dpr = Math.min(window.devicePixelRatio || 1, 2);
    let stars = createStars(width, height);
    const nebulae = createNebulae();
    let rafId = 0;
    let running = !reducedMotion;

    // Continuous scroll-along tracking + reactive scroll momentum (window scroll + inner panes)
    let targetScrollY = window.scrollY || 0;
    let smoothScrollY = targetScrollY;
    let targetScrollX = window.scrollX || 0;
    let smoothScrollX = targetScrollX;
    let scrollVelY = 0;
    let scrollVelX = 0;
    let lastTouchY = null;
    let lastTouchX = null;
    let timeSec = 0;
    const scrollPositions = new WeakMap();

    function addScrollImpulse(dx, dy) {
      if (reducedMotion) return;
      const clampedY = Math.max(-5, Math.min(5, dy * 0.05));
      const clampedX = Math.max(-3.5, Math.min(3.5, dx * 0.04));
      scrollVelY = Math.max(-3.5, Math.min(3.5, scrollVelY + clampedY));
      scrollVelX = Math.max(-2.5, Math.min(2.5, scrollVelX + clampedX));
    }

    function handleCaptureScroll(e) {
      const target = e.target;
      if (!target) return;

      if (target === document || target === document.documentElement || target === window) {
        const nextTop = window.scrollY || 0;
        const nextLeft = window.scrollX || 0;
        const prev = scrollPositions.get(document) || { top: nextTop, left: nextLeft };
        scrollPositions.set(document, { top: nextTop, left: nextLeft });
        targetScrollY = nextTop;
        targetScrollX = nextLeft;
        addScrollImpulse(nextLeft - prev.left, nextTop - prev.top);
      } else if (typeof target === 'object' && typeof target.scrollTop === 'number') {
        const prev = scrollPositions.get(target);
        const nextTop = target.scrollTop;
        const nextLeft = target.scrollLeft || 0;
        scrollPositions.set(target, { top: nextTop, left: nextLeft });
        if (prev) {
          addScrollImpulse(nextLeft - prev.left, nextTop - prev.top);
        }
      }
    }

    function handleWheel(e) {
      addScrollImpulse(e.deltaX * 0.14, e.deltaY * 0.14);
    }

    function handleTouchStart(e) {
      if (e.touches && e.touches.length === 1) {
        lastTouchY = e.touches[0].clientY;
        lastTouchX = e.touches[0].clientX;
      }
    }

    function handleTouchMove(e) {
      if (e.touches && e.touches.length === 1 && lastTouchY !== null) {
        const currY = e.touches[0].clientY;
        const currX = e.touches[0].clientX;
        addScrollImpulse((lastTouchX - currX) * 0.34, (lastTouchY - currY) * 0.34);
        lastTouchY = currY;
        lastTouchX = currX;
      }
    }

    function handleTouchEnd() {
      lastTouchY = null;
      lastTouchX = null;
    }

    function resize() {
      width = Math.max(1, window.innerWidth || 1);
      height = Math.max(1, window.innerHeight || 1);
      dpr = Math.min(window.devicePixelRatio || 1, 2);
      canvas.width = Math.floor(width * dpr);
      canvas.height = Math.floor(height * dpr);
      canvas.style.width = `${width}px`;
      canvas.style.height = `${height}px`;
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
      stars = createStars(width, height);
      if (reducedMotion) {
        drawFrame(false);
      }
    }

    function drawFrame(advance) {
      ctx.clearRect(0, 0, width, height);

      if (advance) {
        timeSec += 0.016;
        smoothScrollY += (targetScrollY - smoothScrollY) * 0.14;
        smoothScrollX += (targetScrollX - smoothScrollX) * 0.14;
      } else {
        smoothScrollY = window.scrollY || 0;
        smoothScrollX = window.scrollX || 0;
      }

      const speedEnergy = Math.min(1, (Math.abs(scrollVelY) + Math.abs(scrollVelX)) / 10);
      const minDim = Math.max(width, height);

      // 1. Deep Cosmic Indigo & Cyan Nebula Clouds (Far Parallax Layer)
      for (let i = 0; i < nebulae.length; i += 1) {
        const n = nebulae[i];
        const nx =
          n.rx * width +
          Math.sin(timeSec * n.speed + i) * n.driftX -
          smoothScrollX * n.depth * 0.12;
        const rawNy =
          n.ry * height +
          Math.cos(timeSec * n.speed + i * 1.4) * n.driftY -
          smoothScrollY * n.depth * 0.36;
        const span = height * 1.8;
        const ny = ((((rawNy + height * 0.35) % span) + span) % span) - height * 0.35;
        const r = n.radius * minDim;

        const grad = ctx.createRadialGradient(nx, ny, 0, nx, ny, r);
        grad.addColorStop(0, `rgba(${n.color}, ${n.alpha.toFixed(3)})`);
        grad.addColorStop(0.55, `rgba(${n.color}, ${(n.alpha * 0.38).toFixed(3)})`);
        grad.addColorStop(1, 'rgba(14, 143, 187, 0)');
        ctx.fillStyle = grad;
        ctx.beginPath();
        ctx.arc(nx, ny, r, 0, Math.PI * 2);
        ctx.fill();
      }

      // 2. Subtle Ambient Stars & Minimal Scroll Drift
      for (let i = 0; i < stars.length; i += 1) {
        const s = stars[i];
        const parallaxX = -scrollVelX * 0.18 * s.depth;
        const parallaxY = -scrollVelY * 0.22 * s.depth;

        if (advance) {
          s.x += s.vx + parallaxX;
          s.y += s.vy + parallaxY;
          s.angle += s.rotSpeed + scrollVelY * 0.0003 * s.depth;
          s.twinklePhase += s.twinkleSpeed * (1 + speedEnergy * 0.35);

          const pad = s.size + 14;
          if (s.y < -pad) {
            s.y = height + pad;
            s.x = Math.random() * width;
          } else if (s.y > height + pad) {
            s.y = -pad;
            s.x = Math.random() * width;
          }
          if (s.x < -pad) s.x = width + pad;
          else if (s.x > width + pad) s.x = -pad;
        }

        const pad = s.size + 16;
        const wrapW = width + pad * 2;
        const wrapH = height + pad * 2;
        const drawX =
          ((((s.x - smoothScrollX * 0.05 * s.depth + pad) % wrapW) + wrapW) % wrapW) - pad;
        const drawY =
          ((((s.y - smoothScrollY * 0.08 * s.depth + pad) % wrapH) + wrapH) % wrapH) - pad;

        const twinkle = 0.82 + 0.18 * Math.sin(s.twinklePhase);
        const alpha = Math.min(0.36, s.baseAlpha * twinkle + speedEnergy * 0.04 * s.depth);

        if (s.isSculptedStar) {
          const outerR = s.size * (0.95 + speedEnergy * 0.2);
          const innerR = outerR * 0.26;
          ctx.save();
          ctx.translate(drawX, drawY);
          ctx.rotate(s.angle);

          const halo = ctx.createRadialGradient(0, 0, 0, 0, 0, outerR * 1.85);
          halo.addColorStop(0, `rgba(${s.color}, ${(alpha * 0.35).toFixed(3)})`);
          halo.addColorStop(1, `rgba(${s.color}, 0)`);
          ctx.fillStyle = halo;
          ctx.beginPath();
          ctx.arc(0, 0, outerR * 1.85, 0, Math.PI * 2);
          ctx.fill();

          drawFourPointStar(ctx, 0, 0, outerR, innerR);
          ctx.fillStyle = `rgba(${s.color}, ${alpha.toFixed(3)})`;
          ctx.fill();
          ctx.restore();
        } else {
          ctx.beginPath();
          ctx.arc(drawX, drawY, s.size, 0, Math.PI * 2);
          ctx.fillStyle = `rgba(${s.color}, ${alpha.toFixed(3)})`;
          ctx.fill();
        }
      }

      if (advance) {
        scrollVelY *= 0.9;
        scrollVelX *= 0.9;
        if (Math.abs(scrollVelY) < 0.02) scrollVelY = 0;
        if (Math.abs(scrollVelX) < 0.02) scrollVelX = 0;
      }
    }

    function loop() {
      if (!running) return;
      drawFrame(true);
      rafId = window.requestAnimationFrame(loop);
    }

    function handleVisibilityChange() {
      if (reducedMotion) return;
      if (document.hidden) {
        running = false;
        window.cancelAnimationFrame(rafId);
      } else if (!running) {
        running = true;
        rafId = window.requestAnimationFrame(loop);
      }
    }

    resize();
    if (reducedMotion) {
      drawFrame(false);
    } else {
      rafId = window.requestAnimationFrame(loop);
    }

    window.addEventListener('resize', resize, { passive: true });
    document.addEventListener('scroll', handleCaptureScroll, { capture: true, passive: true });
    window.addEventListener('wheel', handleWheel, { passive: true });
    window.addEventListener('touchstart', handleTouchStart, { passive: true });
    window.addEventListener('touchmove', handleTouchMove, { passive: true });
    window.addEventListener('touchend', handleTouchEnd, { passive: true });
    document.addEventListener('visibilitychange', handleVisibilityChange);

    return () => {
      running = false;
      window.cancelAnimationFrame(rafId);
      window.removeEventListener('resize', resize);
      document.removeEventListener('scroll', handleCaptureScroll, { capture: true });
      window.removeEventListener('wheel', handleWheel);
      window.removeEventListener('touchstart', handleTouchStart);
      window.removeEventListener('touchmove', handleTouchMove);
      window.removeEventListener('touchend', handleTouchEnd);
      document.removeEventListener('visibilitychange', handleVisibilityChange);
    };
  }, []);

  return (
    <canvas
      ref={canvasRef}
      aria-hidden="true"
      className="ambient-starfield print:hidden"
    />
  );
}
