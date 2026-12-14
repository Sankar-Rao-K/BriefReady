import React, { useEffect, useRef } from 'react';

// Soft cobalt, glow blue, deep sapphire, slate, and crisp white star palette matched to BriefReady's light theme
const STAR_COLORS = [
  '37, 99, 235',   // Primary cobalt (#2563EB)
  '109, 156, 255', // Soft glow cobalt (#6D9CFF)
  '22, 70, 165',   // Deep sapphire (#1646A5)
  '80, 107, 148',  // Slate blue (#506B94)
  '255, 255, 255', // Crisp specular white (#FFFFFF)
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
  const count = Math.max(40, Math.min(76, Math.round(area / 21000)));
  const stars = [];

  for (let i = 0; i < count; i += 1) {
    // 3 parallax depth tiers: far (0.35), mid (0.8), near (1.3)
    const depth = 0.35 + Math.random() * 0.95;
    const isSculptedStar = i % 2 === 0;
    const color = STAR_COLORS[i % STAR_COLORS.length];
    const isWhite = color === '255, 255, 255';

    stars.push({
      x: Math.random() * width,
      y: Math.random() * height,
      depth,
      size: isSculptedStar ? 4.2 + depth * 5.2 : 1.6 + depth * 1.9,
      vx: (Math.random() - 0.5) * 0.14 * depth,
      vy: -(0.05 + Math.random() * 0.11) * depth,
      baseAlpha: isWhite
        ? 0.42 + Math.random() * 0.25
        : 0.18 + depth * 0.16,
      twinklePhase: Math.random() * Math.PI * 2,
      twinkleSpeed: 0.008 + Math.random() * 0.015,
      angle: Math.random() * Math.PI,
      rotSpeed: (Math.random() - 0.5) * 0.003,
      color,
      isSculptedStar,
    });
  }
  return stars;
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
    let rafId = 0;
    let running = !reducedMotion;

    // Reactive scroll momentum state (captures both window scroll & inner pane scroll)
    let scrollVelY = 0;
    let scrollVelX = 0;
    let lastTouchY = null;
    let lastTouchX = null;
    const scrollPositions = new WeakMap();

    function addScrollImpulse(dx, dy) {
      if (reducedMotion) return;
      const clampedY = Math.max(-26, Math.min(26, dy * 0.28));
      const clampedX = Math.max(-18, Math.min(18, dx * 0.22));
      scrollVelY = Math.max(-18, Math.min(18, scrollVelY + clampedY));
      scrollVelX = Math.max(-12, Math.min(12, scrollVelX + clampedX));
    }

    function handleCaptureScroll(e) {
      const target = e.target;
      if (!target) return;

      if (target === document || target === document.documentElement || target === window) {
        const prev = scrollPositions.get(document) || {
          top: window.scrollY || 0,
          left: window.scrollX || 0,
        };
        const nextTop = window.scrollY || 0;
        const nextLeft = window.scrollX || 0;
        scrollPositions.set(document, { top: nextTop, left: nextLeft });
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

      const speedEnergy = Math.min(1, (Math.abs(scrollVelY) + Math.abs(scrollVelX)) / 10);

      for (let i = 0; i < stars.length; i += 1) {
        const s = stars[i];
        const parallaxX = -scrollVelX * 0.55 * s.depth;
        const parallaxY = -scrollVelY * 0.65 * s.depth;

        if (advance) {
          s.x += s.vx + parallaxX;
          s.y += s.vy + parallaxY;
          s.angle += s.rotSpeed + scrollVelY * 0.0012 * s.depth;
          s.twinklePhase += s.twinkleSpeed * (1 + speedEnergy * 2.1);

          const pad = s.size + 12;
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

        const twinkle = 0.62 + 0.38 * Math.sin(s.twinklePhase);
        const alpha = Math.min(0.65, s.baseAlpha * twinkle + speedEnergy * 0.14 * s.depth);

        // Soft scroll-reactive tail behind gliding stars
        if (speedEnergy > 0.08) {
          const tailX = s.x - parallaxX * 2.6;
          const tailY = s.y - parallaxY * 2.6;
          ctx.beginPath();
          ctx.moveTo(s.x, s.y);
          ctx.lineTo(tailX, tailY);
          ctx.strokeStyle = `rgba(${s.color}, ${(alpha * 0.36).toFixed(3)})`;
          ctx.lineWidth = Math.max(0.8, s.depth * 1.1);
          ctx.lineCap = 'round';
          ctx.stroke();
        }

        if (s.isSculptedStar) {
          const outerR = s.size * (0.95 + speedEnergy * 0.18);
          const innerR = outerR * 0.28;
          ctx.save();
          ctx.translate(s.x, s.y);
          ctx.rotate(s.angle);
          drawFourPointStar(ctx, 0, 0, outerR, innerR);
          ctx.fillStyle = `rgba(${s.color}, ${alpha.toFixed(3)})`;
          ctx.fill();
          ctx.restore();
        } else {
          ctx.beginPath();
          ctx.arc(s.x, s.y, s.size, 0, Math.PI * 2);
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
