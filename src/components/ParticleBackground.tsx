'use client';

import React, { useEffect, useRef } from 'react';

interface Ember {
  x: number;
  y: number;
  vx: number;
  vy: number;
  r: number;
  ember: boolean;
  sway: number;
  swaySpeed: number;
}

export default function ParticleBackground() {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    let animationFrameId: number;
    const particles: Ember[] = [];
    const count = 70;

    const resize = () => {
      canvas.width = window.innerWidth;
      canvas.height = window.innerHeight;
    };

    const spawn = (p: Ember, initial = false) => {
      p.x = Math.random() * canvas.width;
      p.y = initial ? Math.random() * canvas.height : canvas.height + 10;
      p.vx = (Math.random() - 0.5) * 0.3;
      p.vy = -(0.25 + Math.random() * 0.55);
      p.r = Math.random() * 2.1 + 0.8;
      p.ember = Math.random() < 0.3;
      p.sway = Math.random() * Math.PI * 2;
      p.swaySpeed = 0.008 + Math.random() * 0.015;
    };

    resize();
    window.addEventListener('resize', resize);

    for (let i = 0; i < count; i++) {
      const p: Ember = {
        x: 0,
        y: 0,
        vx: 0,
        vy: 0,
        r: 1,
        ember: false,
        sway: 0,
        swaySpeed: 0,
      };
      spawn(p, true);
      particles.push(p);
    }

    const draw = () => {
      ctx.clearRect(0, 0, canvas.width, canvas.height);

      for (let i = 0; i < particles.length; i++) {
        const p = particles[i];
        p.sway += p.swaySpeed;
        p.x += p.vx + Math.sin(p.sway) * 0.25;
        p.y += p.vy;

        if (p.y < -12 || p.x < -20 || p.x > canvas.width + 20) {
          spawn(p);
          continue;
        }

        ctx.beginPath();
        ctx.arc(p.x, p.y, p.r, 0, Math.PI * 2);
        ctx.fillStyle = p.ember
          ? 'rgba(251, 146, 60, 0.55)'
          : 'rgba(248, 113, 113, 0.4)';
        ctx.fill();

        // เส้นแสงเชื่อมบางๆ ระหว่างจุดที่อยู่ใกล้กัน
        for (let j = i + 1; j < particles.length; j++) {
          const p2 = particles[j];
          const dx = p.x - p2.x;
          const dy = p.y - p2.y;
          const dist = Math.hypot(dx, dy);

          if (dist < 110) {
            ctx.beginPath();
            ctx.moveTo(p.x, p.y);
            ctx.lineTo(p2.x, p2.y);
            ctx.strokeStyle = `rgba(252, 165, 165, ${0.09 * (1 - dist / 110)})`;
            ctx.lineWidth = 0.6;
            ctx.stroke();
          }
        }
      }

      animationFrameId = requestAnimationFrame(draw);
    };

    draw();

    return () => {
      cancelAnimationFrame(animationFrameId);
      window.removeEventListener('resize', resize);
    };
  }, []);

  return (
    <div className="pointer-events-none fixed inset-0 z-0 overflow-hidden bg-zinc-950">
      <div className="wz-bg-grid absolute inset-0 opacity-70" />

      {/* หมอก/ควันแดงเข้มจางๆ ลอยช้าๆ */}
      <div className="wz-fog absolute -top-40 -left-40 w-[36rem] h-[36rem] rounded-full bg-red-900/25 blur-3xl" />
      <div className="wz-fog wz-fog-b absolute top-1/4 -right-48 w-[32rem] h-[32rem] rounded-full bg-red-800/20 blur-3xl" />
      <div className="wz-fog wz-fog-c absolute -bottom-48 left-1/4 w-[30rem] h-[30rem] rounded-full bg-orange-900/20 blur-3xl" />

      {/* แสง orb */}
      <div className="wz-orb-red absolute -top-24 -left-24 w-96 h-96 rounded-full bg-red-600/15 blur-3xl" />
      <div className="wz-orb-amber absolute bottom-10 right-0 w-96 h-96 rounded-full bg-orange-500/15 blur-3xl" />
      <div className="wz-orb-amber absolute top-1/3 left-1/2 -translate-x-1/2 w-[28rem] h-[28rem] rounded-full bg-red-700/10 blur-3xl" />

      <canvas ref={canvasRef} className="absolute inset-0 w-full h-full" />
    </div>
  );
}
