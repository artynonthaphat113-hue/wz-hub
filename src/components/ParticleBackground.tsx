'use client';

import { useEffect, useRef } from 'react';

interface SmokeCloud {
  x: number;
  y: number;
  vx: number;
  vy: number;
  radius: number;
  alpha: number;
  phase: number;
  speed: number;
}

interface AshMote {
  x: number;
  y: number;
  vx: number;
  vy: number;
  radius: number;
  baseAlpha: number;
  glow: boolean;
  phase: number;
  twinkle: number;
}

interface WhiteNode {
  x: number;
  y: number;
  vx: number;
  vy: number;
  radius: number;
  alpha: number;
  twinkleSpeed: number;
  phase: number;
}

export default function ParticleBackground() {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    let animationFrameId: number;
    let width = (canvas.width = window.innerWidth);
    let height = (canvas.height = window.innerHeight);

    const isMobile = width < 768;
    const cloudCount = isMobile ? 15 : 26;
    const moteCount = isMobile ? 45 : 85;
    const nodeCount = isMobile ? 26 : 48;

    // 1. ควันและหมอกไล่ระดับ (#4a4e54 -> #2b2e33) — เพิ่มความหนาและก้อนควันให้ฟุ้งชัดขึ้น
    const clouds: SmokeCloud[] = Array.from({ length: cloudCount }, () => ({
      x: Math.random() * width,
      y: Math.random() * height,
      vx: (Math.random() - 0.4) * 0.25,
      vy: -Math.random() * 0.18 - 0.05,
      radius: Math.random() * 190 + 150,
      alpha: Math.random() * 0.18 + 0.14,
      phase: Math.random() * Math.PI * 2,
      speed: Math.random() * 0.005 + 0.002,
    }));

    // 2. ละอองฝุ่นและแสงสะท้อน (#8e9399)
    const motes: AshMote[] = Array.from({ length: moteCount }, () => {
      const isHighlight = Math.random() > 0.72;
      return {
        x: Math.random() * width,
        y: Math.random() * height,
        vx: (Math.random() - 0.5) * 0.36 + 0.08,
        vy: -Math.random() * 0.38 - 0.08,
        radius: isHighlight ? Math.random() * 1.9 + 1.1 : Math.random() * 1.1 + 0.5,
        baseAlpha: isHighlight ? Math.random() * 0.22 + 0.24 : Math.random() * 0.18 + 0.14,
        glow: isHighlight,
        phase: Math.random() * Math.PI * 2,
        twinkle: Math.random() * 0.025 + 0.01,
      };
    });

    // 3. จุดสีขาวลอย + เส้นเชื่อมบางๆ
    const whiteNodes: WhiteNode[] = Array.from({ length: nodeCount }, () => {
      const isHeroDot = Math.random() > 0.7;
      return {
        x: Math.random() * width,
        y: Math.random() * height,
        vx: (Math.random() - 0.5) * (isHeroDot ? 0.6 : 0.38),
        vy: -Math.random() * (isHeroDot ? 0.7 : 0.42) - 0.1,
        radius: isHeroDot ? Math.random() * 2 + 1.3 : Math.random() * 1.2 + 0.6,
        alpha: isHeroDot ? Math.random() * 0.38 + 0.35 : Math.random() * 0.28 + 0.16,
        twinkleSpeed: Math.random() * 0.028 + 0.01,
        phase: Math.random() * Math.PI * 2,
      };
    });

    const handleResize = () => {
      if (!canvas) return;
      width = canvas.width = window.innerWidth;
      height = canvas.height = window.innerHeight;
    };

    window.addEventListener('resize', handleResize);

    const render = () => {
      ctx.clearRect(0, 0, width, height);

      // เลเยอร์ 1: ควันและหมอก (#4a4e54 -> #2b2e33)
      for (let i = 0; i < clouds.length; i++) {
        const c = clouds[i];
        c.phase += c.speed;
        c.x += c.vx + Math.cos(c.phase) * 0.16;
        c.y += c.vy + Math.sin(c.phase) * 0.08;

        if (c.y < -c.radius * 1.2) {
          c.y = height + c.radius * 0.8;
          c.x = Math.random() * width;
        }
        if (c.x < -c.radius * 1.2) c.x = width + c.radius * 0.8;
        if (c.x > width + c.radius * 1.2) c.x = -c.radius * 0.8;

        const currentAlpha = Math.max(0.10, c.alpha + Math.sin(c.phase * 1.4) * 0.045);

        const grad = ctx.createRadialGradient(c.x, c.y, c.radius * 0.08, c.x, c.y, c.radius);
        grad.addColorStop(0, `rgba(74, 78, 84, ${currentAlpha})`);
        grad.addColorStop(0.58, `rgba(43, 46, 51, ${currentAlpha * 0.82})`);
        grad.addColorStop(1, 'rgba(43, 46, 51, 0)');

        ctx.fillStyle = grad;
        ctx.beginPath();
        ctx.arc(c.x, c.y, c.radius, 0, Math.PI * 2);
        ctx.fill();
      }

      // เลเยอร์ 2: ละอองฝุ่นและแสงสะท้อน (#8e9399)
      for (let i = 0; i < motes.length; i++) {
        const m = motes[i];
        m.phase += m.twinkle;
        m.x += m.vx + Math.sin(m.phase) * 0.22;
        m.y += m.vy;

        if (m.y < -12) {
          m.y = height + 12;
          m.x = Math.random() * width;
        } else if (m.y > height + 12) {
          m.y = -12;
        }
        if (m.x < -12) m.x = width + 12;
        if (m.x > width + 12) m.x = -12;

        const alpha = Math.max(
          0.12,
          Math.min(0.48, m.baseAlpha + Math.sin(m.phase * 1.6) * 0.1)
        );

        ctx.save();
        ctx.beginPath();
        ctx.arc(m.x, m.y, m.radius, 0, Math.PI * 2);
        ctx.fillStyle = `rgba(142, 147, 153, ${alpha})`;
        if (m.glow) {
          ctx.shadowColor = `rgba(142, 147, 153, ${alpha * 0.85})`;
          ctx.shadowBlur = 7;
        }
        ctx.fill();
        ctx.restore();
      }

      // เลเยอร์ 3: จุดสีขาวลอย + เส้นเชื่อมบางๆ
      for (let i = 0; i < whiteNodes.length; i++) {
        const p = whiteNodes[i];
        p.x += p.vx;
        p.y += p.vy;
        p.phase += p.twinkleSpeed;

        if (p.y < -15) {
          p.y = height + 15;
          p.x = Math.random() * width;
        } else if (p.y > height + 15) {
          p.y = -15;
        }
        if (p.x < -15) p.x = width + 15;
        if (p.x > width + 15) p.x = -15;

        const dynamicAlpha = Math.max(
          0.12,
          Math.min(0.85, p.alpha + Math.sin(p.phase) * 0.18)
        );

        ctx.save();
        ctx.beginPath();
        ctx.arc(p.x, p.y, p.radius, 0, Math.PI * 2);
        ctx.fillStyle = `rgba(255, 255, 255, ${dynamicAlpha})`;
        ctx.shadowColor = `rgba(255, 255, 255, ${dynamicAlpha * 0.75})`;
        ctx.shadowBlur = p.radius > 1.9 ? 9 : 4;
        ctx.fill();
        ctx.restore();

        for (let j = i + 1; j < whiteNodes.length; j++) {
          const q = whiteNodes[j];
          const dx = p.x - q.x;
          const dy = p.y - q.y;
          const dist = Math.hypot(dx, dy);

          if (dist < 105) {
            const lineAlpha = (1 - dist / 105) * 0.13;
            ctx.beginPath();
            ctx.moveTo(p.x, p.y);
            ctx.lineTo(q.x, q.y);
            ctx.strokeStyle = `rgba(255, 255, 255, ${lineAlpha})`;
            ctx.lineWidth = 0.7;
            ctx.stroke();
          }
        }
      }

      animationFrameId = requestAnimationFrame(render);
    };

    render();

    return () => {
      cancelAnimationFrame(animationFrameId);
      window.removeEventListener('resize', handleResize);
    };
  }, []);

  return (
    <canvas
      ref={canvasRef}
      aria-hidden="true"
      className="pointer-events-none fixed inset-0 z-0 h-full w-full"
    />
  );
}
