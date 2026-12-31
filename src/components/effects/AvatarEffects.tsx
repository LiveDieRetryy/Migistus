import { useEffect, useRef } from 'react';
import dynamic from 'next/dynamic';

// Dynamically import 3D effects to avoid SSR issues with loading fallback
const ThreeJSEffects = dynamic(() => import('./ThreeJSEffects'), { 
  ssr: false,
  loading: () => <div className="absolute inset-0 bg-transparent" />
});
const PixiEffects = dynamic(() => import('./PixiEffects'), { 
  ssr: false,
  loading: () => <div className="absolute inset-0 bg-transparent" />
});

export type AvatarEffectType = 
  | 'none'
  | 'glow'
  | 'pulse'
  | 'rainbow'
  // Realistic Physics-Based Effects
  | 'fire'
  | 'plasma'
  | 'lightning'
  | 'aurora'
  | 'liquid'
  | 'crystal'
  | 'nebula'
  | 'energy'
  | 'stardust';

interface AvatarEffectsProps {
  effect: AvatarEffectType;
  size?: 'sm' | 'md' | 'lg' | 'xl';
  children: React.ReactNode;
}

export default function AvatarEffects({ effect, size = 'md', children }: AvatarEffectsProps) {
  const canvasRef = useRef<HTMLCanvasElement>(null);

  const getSizePixels = () => {
    switch (size) {
      case 'sm': return 48;
      case 'md': return 80;
      case 'lg': return 120;
      case 'xl': return 160;
      default: return 80;
    }
  };

  useEffect(() => {
    if (effect === 'none' || !canvasRef.current) return;
    if (!['fire', 'plasma', 'lightning', 'aurora', 'liquid', 'crystal', 'nebula', 'energy', 'stardust'].includes(effect)) return;

    const canvas = canvasRef.current;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    const pixels = getSizePixels();
    canvas.width = pixels;
    canvas.height = pixels;

    let animationId: number;
    let time = 0;
    
    // Particle systems for advanced effects
    interface Particle {
      x: number;
      y: number;
      vx: number;
      vy: number;
      life: number;
      maxLife: number;
      size: number;
      color: string;
      alpha: number;
    }
    
    let particles: Particle[] = [];

    const animateFire = (ctx: CanvasRenderingContext2D, size: number, time: number) => {
      const centerX = size / 2;
      const centerY = size / 2;
      const radius = size / 2;
      
      // Advanced fire particle system
      if (particles.length < 150) {
        for (let i = 0; i < 5; i++) {
          const angle = Math.random() * Math.PI * 2;
          const distance = radius * 0.85;
          particles.push({
            x: centerX + Math.cos(angle) * distance,
            y: centerY + Math.sin(angle) * distance,
            vx: (Math.random() - 0.5) * 0.5,
            vy: -Math.random() * 2 - 1,
            life: 1,
            maxLife: 60 + Math.random() * 40,
            size: 2 + Math.random() * 4,
            color: Math.random() > 0.7 ? '#ff4400' : Math.random() > 0.4 ? '#ff8800' : '#ffaa00',
            alpha: 1
          });
        }
      }
      
      // Update and draw particles
      particles = particles.filter(p => {
        p.life--;
        p.x += p.vx;
        p.y += p.vy;
        p.vy -= 0.05; // Upward acceleration
        p.vx += (Math.random() - 0.5) * 0.1; // Turbulence
        p.alpha = p.life / p.maxLife;
        
        if (p.life > 0) {
          const gradient = ctx.createRadialGradient(p.x, p.y, 0, p.x, p.y, p.size * 3);
          gradient.addColorStop(0, p.color.replace(')', `, ${p.alpha})`).replace('rgb', 'rgba').replace('#', 'rgba('));
          gradient.addColorStop(0.4, p.color.replace(')', `, ${p.alpha * 0.6})`).replace('rgb', 'rgba').replace('#', 'rgba('));
          gradient.addColorStop(1, 'rgba(255, 50, 0, 0)');
          
          ctx.fillStyle = gradient;
          ctx.shadowBlur = 20;
          ctx.shadowColor = p.color;
          ctx.beginPath();
          ctx.arc(p.x, p.y, p.size, 0, Math.PI * 2);
          ctx.fill();
        }
        
        return p.life > 0;
      });
    };

    const animatePlasma = (ctx: CanvasRenderingContext2D, size: number, time: number) => {
      const centerX = size / 2;
      const centerY = size / 2;
      const radius = size / 2;
      
      // Flowing plasma tendrils
      for (let i = 0; i < 12; i++) {
        const baseAngle = (i / 12) * Math.PI * 2;
        const waveOffset = Math.sin(time * 3 + i) * 0.3;
        
        ctx.strokeStyle = 'transparent';
        ctx.lineWidth = 0;
        
        for (let j = 0; j < 20; j++) {
          const t = j / 20;
          const angle = baseAngle + waveOffset + Math.sin(time * 4 + j * 0.5) * 0.2;
          const dist = radius * (0.7 + t * 0.3) + Math.sin(time * 5 + j) * 5;
          const x = centerX + Math.cos(angle) * dist;
          const y = centerY + Math.sin(angle) * dist;
          
          const hue = (time * 50 + i * 30 + j * 10) % 360;
          const alpha = (1 - t) * 0.8;
          const size = (1 - t) * 6 + 2;
          
          const gradient = ctx.createRadialGradient(x, y, 0, x, y, size * 2);
          gradient.addColorStop(0, `hsla(${hue}, 100%, 60%, ${alpha})`);
          gradient.addColorStop(0.5, `hsla(${hue + 20}, 100%, 50%, ${alpha * 0.6})`);
          gradient.addColorStop(1, `hsla(${hue}, 80%, 40%, 0)`);
          
          ctx.fillStyle = gradient;
          ctx.shadowBlur = 15;
          ctx.shadowColor = `hsla(${hue}, 100%, 60%, ${alpha})`;
          ctx.beginPath();
          ctx.arc(x, y, size, 0, Math.PI * 2);
          ctx.fill();
        }
      }
    };

    const animateLightning = (ctx: CanvasRenderingContext2D, size: number, time: number) => {
      const centerX = size / 2;
      const centerY = size / 2;
      const radius = size / 2;
      
      // Lightning bolts around the border
      if (Math.random() > 0.7) {
        const startAngle = Math.random() * Math.PI * 2;
        const endAngle = startAngle + (Math.random() - 0.5) * Math.PI;
        
        const startX = centerX + Math.cos(startAngle) * radius * 0.9;
        const startY = centerY + Math.sin(startAngle) * radius * 0.9;
        const endX = centerX + Math.cos(endAngle) * radius * 0.9;
        const endY = centerY + Math.sin(endAngle) * radius * 0.9;
        
        // Draw branching lightning
        const drawBolt = (x1: number, y1: number, x2: number, y2: number, intensity: number) => {
          if (intensity < 0.3) return;
          
          ctx.strokeStyle = `rgba(150, 200, 255, ${intensity})`;
          ctx.lineWidth = intensity * 3;
          ctx.shadowBlur = 20;
          ctx.shadowColor = 'rgba(150, 220, 255, 1)';
          
          ctx.beginPath();
          ctx.moveTo(x1, y1);
          
          const steps = 5;
          for (let i = 1; i <= steps; i++) {
            const t = i / steps;
            const x = x1 + (x2 - x1) * t + (Math.random() - 0.5) * 10 * intensity;
            const y = y1 + (y2 - y1) * t + (Math.random() - 0.5) * 10 * intensity;
            ctx.lineTo(x, y);
            
            // Branch
            if (Math.random() > 0.7 && i < steps - 1) {
              const branchAngle = Math.random() * Math.PI / 2 - Math.PI / 4;
              const branchDist = 15 * intensity;
              drawBolt(x, y, x + Math.cos(branchAngle) * branchDist, y + Math.sin(branchAngle) * branchDist, intensity * 0.6);
            }
          }
          ctx.stroke();
        };
        
        drawBolt(startX, startY, endX, endY, 1);
      }
      
      // Electric glow ring
      ctx.strokeStyle = `rgba(100, 200, 255, ${0.3 + Math.sin(time * 10) * 0.2})`;
      ctx.lineWidth = 2;
      ctx.shadowBlur = 15;
      ctx.shadowColor = 'rgba(150, 220, 255, 0.8)';
      ctx.beginPath();
      ctx.arc(centerX, centerY, radius * 0.92, 0, Math.PI * 2);
      ctx.stroke();
    };

    const animateAurora = (ctx: CanvasRenderingContext2D, size: number, time: number) => {
      const centerX = size / 2;
      const centerY = size / 2;
      const radius = size / 2;
      
      // Flowing aurora waves
      for (let wave = 0; wave < 3; wave++) {
        ctx.beginPath();
        
        for (let i = 0; i <= 100; i++) {
          const angle = (i / 100) * Math.PI * 2;
          const waveOffset = Math.sin(angle * 3 + time * 2 + wave) * 8;
          const dist = radius * 0.85 + waveOffset;
          const x = centerX + Math.cos(angle) * dist;
          const y = centerY + Math.sin(angle) * dist;
          
          if (i === 0) ctx.moveTo(x, y);
          else ctx.lineTo(x, y);
        }
        
        ctx.closePath();
        
        const hue = (time * 20 + wave * 60) % 360;
        const gradient = ctx.createRadialGradient(centerX, centerY, radius * 0.7, centerX, centerY, radius);
        gradient.addColorStop(0, `hsla(${hue}, 80%, 60%, 0)`);
        gradient.addColorStop(0.8, `hsla(${hue}, 80%, 60%, 0.4)`);
        gradient.addColorStop(1, `hsla(${hue + 30}, 70%, 50%, 0)`);
        
        ctx.strokeStyle = gradient;
        ctx.lineWidth = 3;
        ctx.shadowBlur = 20;
        ctx.shadowColor = `hsla(${hue}, 80%, 60%, 0.6)`;
        ctx.stroke();
      }
    };

    const animateLiquid = (ctx: CanvasRenderingContext2D, size: number, time: number) => {
      const centerX = size / 2;
      const centerY = size / 2;
      const radius = size / 2;
      
      // Liquid metal flowing effect
      ctx.beginPath();
      for (let i = 0; i <= 100; i++) {
        const angle = (i / 100) * Math.PI * 2;
        const wave1 = Math.sin(angle * 4 + time * 3) * 5;
        const wave2 = Math.sin(angle * 7 - time * 2) * 3;
        const dist = radius * 0.88 + wave1 + wave2;
        const x = centerX + Math.cos(angle) * dist;
        const y = centerY + Math.sin(angle) * dist;
        
        if (i === 0) ctx.moveTo(x, y);
        else ctx.lineTo(x, y);
      }
      ctx.closePath();
      
      const gradient = ctx.createRadialGradient(centerX, centerY, radius * 0.6, centerX, centerY, radius);
      gradient.addColorStop(0, 'rgba(100, 200, 255, 0)');
      gradient.addColorStop(0.7, 'rgba(120, 220, 255, 0.6)');
      gradient.addColorStop(0.85, 'rgba(150, 240, 255, 0.8)');
      gradient.addColorStop(1, 'rgba(100, 200, 255, 0.3)');
      
      ctx.strokeStyle = gradient;
      ctx.lineWidth = 4;
      ctx.shadowBlur = 25;
      ctx.shadowColor = 'rgba(150, 220, 255, 0.8)';
      ctx.stroke();
      
      // Flowing droplets
      for (let i = 0; i < 8; i++) {
        const angle = (i / 8) * Math.PI * 2 + time;
        const x = centerX + Math.cos(angle) * radius * 0.88;
        const y = centerY + Math.sin(angle) * radius * 0.88;
        const size = 2 + Math.sin(time * 5 + i) * 1.5;
        
        const dropGradient = ctx.createRadialGradient(x, y, 0, x, y, size * 2);
        dropGradient.addColorStop(0, 'rgba(200, 240, 255, 0.9)');
        dropGradient.addColorStop(1, 'rgba(150, 220, 255, 0)');
        
        ctx.fillStyle = dropGradient;
        ctx.beginPath();
        ctx.arc(x, y, size, 0, Math.PI * 2);
        ctx.fill();
      }
    };

    const animateCrystal = (ctx: CanvasRenderingContext2D, size: number, time: number) => {
      const centerX = size / 2;
      const centerY = size / 2;
      const radius = size / 2;
      
      // Crystalline formations
      for (let i = 0; i < 8; i++) {
        const angle = (i / 8) * Math.PI * 2 + time * 0.3;
        
        for (let j = 0; j < 6; j++) {
          const dist = radius * (0.6 + j * 0.05);
          const x = centerX + Math.cos(angle) * dist;
          const y = centerY + Math.sin(angle) * dist;
          
          // Crystal shards
          ctx.save();
          ctx.translate(x, y);
          ctx.rotate(angle);
          
          const shardHeight = 12 - j * 1.5;
          const shardWidth = 4 - j * 0.5;
          
          const gradient = ctx.createLinearGradient(0, -shardHeight / 2, 0, shardHeight / 2);
          gradient.addColorStop(0, 'rgba(150, 220, 255, 0.9)');
          gradient.addColorStop(0.5, 'rgba(180, 240, 255, 0.7)');
          gradient.addColorStop(1, 'rgba(200, 250, 255, 0.4)');
          
          ctx.fillStyle = gradient;
          ctx.shadowBlur = 15;
          ctx.shadowColor = 'rgba(180, 240, 255, 0.8)';
          
          ctx.beginPath();
          ctx.moveTo(0, -shardHeight / 2);
          ctx.lineTo(shardWidth / 2, 0);
          ctx.lineTo(0, shardHeight / 2);
          ctx.lineTo(-shardWidth / 2, 0);
          ctx.closePath();
          ctx.fill();
          
          ctx.restore();
          
          // Sparkle
          const sparkle = Math.abs(Math.sin(time * 4 + i + j));
          if (sparkle > 0.8) {
            ctx.fillStyle = `rgba(255, 255, 255, ${sparkle})`;
            ctx.beginPath();
            ctx.arc(x, y, 2, 0, Math.PI * 2);
            ctx.fill();
          }
        }
      }
    };

    const animateNebula = (ctx: CanvasRenderingContext2D, size: number, time: number) => {
      const centerX = size / 2;
      const centerY = size / 2;
      const radius = size / 2;
      
      // Nebula cloud particles
      if (particles.length < 200) {
        for (let i = 0; i < 3; i++) {
          const angle = Math.random() * Math.PI * 2;
          const distance = radius * (0.5 + Math.random() * 0.4);
          particles.push({
            x: centerX + Math.cos(angle) * distance,
            y: centerY + Math.sin(angle) * distance,
            vx: (Math.random() - 0.5) * 0.3,
            vy: (Math.random() - 0.5) * 0.3,
            life: 1,
            maxLife: 100 + Math.random() * 100,
            size: 3 + Math.random() * 5,
            color: Math.random() > 0.5 ? '#8844ff' : Math.random() > 0.5 ? '#ff44aa' : '#4488ff',
            alpha: 0.6
          });
        }
      }
      
      particles = particles.filter(p => {
        p.life--;
        p.x += p.vx;
        p.y += p.vy;
        
        // Orbital motion
        const dx = p.x - centerX;
        const dy = p.y - centerY;
        const dist = Math.sqrt(dx * dx + dy * dy);
        const force = 0.02;
        p.vx += -dy / dist * force;
        p.vy += dx / dist * force;
        
        p.alpha = (p.life / p.maxLife) * 0.6;
        
        if (p.life > 0) {
          const gradient = ctx.createRadialGradient(p.x, p.y, 0, p.x, p.y, p.size * 3);
          gradient.addColorStop(0, p.color.replace(')', `, ${p.alpha})`).replace('rgb', 'rgba').replace('#', 'rgba('));
          gradient.addColorStop(0.5, p.color.replace(')', `, ${p.alpha * 0.4})`).replace('rgb', 'rgba').replace('#', 'rgba('));
          gradient.addColorStop(1, 'rgba(0, 0, 0, 0)');
          
          ctx.fillStyle = gradient;
          ctx.shadowBlur = 20;
          ctx.shadowColor = p.color;
          ctx.beginPath();
          ctx.arc(p.x, p.y, p.size, 0, Math.PI * 2);
          ctx.fill();
        }
        
        return p.life > 0;
      });
    };

    const animateEnergy = (ctx: CanvasRenderingContext2D, size: number, time: number) => {
      const centerX = size / 2;
      const centerY = size / 2;
      const radius = size / 2;
      
      // Energy orbs circling
      for (let i = 0; i < 6; i++) {
        const angle = (i / 6) * Math.PI * 2 + time * 2;
        const orbit = radius * (0.75 + Math.sin(time * 3 + i) * 0.15);
        const x = centerX + Math.cos(angle) * orbit;
        const y = centerY + Math.sin(angle) * orbit;
        const size = 8 + Math.sin(time * 4 + i) * 3;
        
        // Core
        const coreGradient = ctx.createRadialGradient(x, y, 0, x, y, size);
        coreGradient.addColorStop(0, 'rgba(255, 255, 255, 1)');
        coreGradient.addColorStop(0.3, 'rgba(255, 200, 100, 0.9)');
        coreGradient.addColorStop(0.6, 'rgba(255, 150, 50, 0.6)');
        coreGradient.addColorStop(1, 'rgba(255, 100, 0, 0)');
        
        ctx.fillStyle = coreGradient;
        ctx.shadowBlur = 30;
        ctx.shadowColor = 'rgba(255, 150, 50, 1)';
        ctx.beginPath();
        ctx.arc(x, y, size, 0, Math.PI * 2);
        ctx.fill();
        
        // Trail
        const prevAngle = angle - 0.3;
        const prevX = centerX + Math.cos(prevAngle) * orbit;
        const prevY = centerY + Math.sin(prevAngle) * orbit;
        
        const trailGradient = ctx.createLinearGradient(prevX, prevY, x, y);
        trailGradient.addColorStop(0, 'rgba(255, 150, 50, 0)');
        trailGradient.addColorStop(1, 'rgba(255, 150, 50, 0.4)');
        
        ctx.strokeStyle = trailGradient;
        ctx.lineWidth = size * 0.6;
        ctx.beginPath();
        ctx.moveTo(prevX, prevY);
        ctx.lineTo(x, y);
        ctx.stroke();
      }
    };

    const animateStardust = (ctx: CanvasRenderingContext2D, size: number, time: number) => {
      const centerX = size / 2;
      const centerY = size / 2;
      const radius = size / 2;
      
      // Magical stardust particles
      if (particles.length < 100) {
        for (let i = 0; i < 2; i++) {
          const angle = Math.random() * Math.PI * 2;
          const distance = radius * 0.9;
          particles.push({
            x: centerX + Math.cos(angle) * distance,
            y: centerY + Math.sin(angle) * distance,
            vx: (Math.random() - 0.5) * 2,
            vy: (Math.random() - 0.5) * 2,
            life: 1,
            maxLife: 60 + Math.random() * 40,
            size: 1 + Math.random() * 3,
            color: ['#ffffff', '#ffdd88', '#ffaa66', '#ff88cc'][Math.floor(Math.random() * 4)],
            alpha: 1
          });
        }
      }
      
      particles = particles.filter(p => {
        p.life--;
        p.x += p.vx;
        p.y += p.vy;
        p.alpha = p.life / p.maxLife;
        
        if (p.life > 0) {
          // Star shape
          ctx.fillStyle = p.color.replace(')', `, ${p.alpha})`).replace('rgb', 'rgba').replace('#', 'rgba(');
          ctx.shadowBlur = 15;
          ctx.shadowColor = p.color;
          
          ctx.save();
          ctx.translate(p.x, p.y);
          ctx.rotate(time * 2);
          
          // Draw star
          ctx.beginPath();
          for (let i = 0; i < 5; i++) {
            const angle = (i / 5) * Math.PI * 2 - Math.PI / 2;
            const outerRadius = p.size * 2;
            const innerRadius = p.size;
            
            const x1 = Math.cos(angle) * outerRadius;
            const y1 = Math.sin(angle) * outerRadius;
            const x2 = Math.cos(angle + Math.PI / 5) * innerRadius;
            const y2 = Math.sin(angle + Math.PI / 5) * innerRadius;
            
            if (i === 0) ctx.moveTo(x1, y1);
            else ctx.lineTo(x1, y1);
            ctx.lineTo(x2, y2);
          }
          ctx.closePath();
          ctx.fill();
          ctx.restore();
        }
        
        return p.life > 0;
      });
    };

    const animate = () => {
      time += 0.016;
      ctx.clearRect(0, 0, pixels, pixels);

      switch (effect) {
        case 'fire':
          animateFire(ctx, pixels, time);
          break;
        case 'plasma':
          animatePlasma(ctx, pixels, time);
          break;
        case 'lightning':
          animateLightning(ctx, pixels, time);
          break;
        case 'aurora':
          animateAurora(ctx, pixels, time);
          break;
        case 'liquid':
          animateLiquid(ctx, pixels, time);
          break;
        case 'crystal':
          animateCrystal(ctx, pixels, time);
          break;
        case 'nebula':
          animateNebula(ctx, pixels, time);
          break;
        case 'energy':
          animateEnergy(ctx, pixels, time);
          break;
        case 'stardust':
          animateStardust(ctx, pixels, time);
          break;
      }

      animationId = requestAnimationFrame(animate);
    };

    if (['fire', 'plasma', 'lightning', 'aurora', 'liquid', 'crystal', 'nebula', 'energy', 'stardust'].includes(effect)) {
      animate();
    }

    return () => {
      if (animationId) cancelAnimationFrame(animationId);
    };
  }, [effect, size]);

  const getEffectClasses = () => {
    const baseClasses = 'relative overflow-hidden rounded-full w-full h-full';
    switch (effect) {
      case 'glow':
        return `${baseClasses} shadow-[0_0_25px_rgba(100,200,255,0.9)]`;
      case 'pulse':
        return `${baseClasses} shadow-[0_0_20px_rgba(138,43,226,0.8)] animate-pulse`;
      case 'rainbow':
        return `${baseClasses} rainbow-border`;
      default:
        return baseClasses;
    }
  };

  return (
    <div className={getEffectClasses()}>
      {/* Canvas Effects */}
      {['fire', 'plasma', 'lightning', 'aurora', 'liquid', 'crystal', 'nebula', 'energy', 'stardust'].includes(effect) && (
        <canvas
          ref={canvasRef}
          className="absolute inset-0 pointer-events-none rounded-full"
          style={{ width: '100%', height: '100%', zIndex: 1 }}
        />
      )}
      {children}
      
      <style jsx>{`
        .rainbow-border {
          animation: rainbow-rotate 3s linear infinite;
          border: 3px solid transparent;
          background: linear-gradient(white, white) padding-box,
                      linear-gradient(45deg, red, orange, yellow, green, blue, indigo, violet) border-box;
          border-radius: 50%;
        }

        @keyframes rainbow-rotate {
          0% { filter: hue-rotate(0deg); }
          100% { filter: hue-rotate(360deg); }
        }

        .mystic-glow {
          animation: mystic-pulse 2s ease-in-out infinite;
        }

        @keyframes mystic-pulse {
          0%, 100% { 
            box-shadow: 0 0 25px rgba(168,85,247,0.9), 0 0 50px rgba(168,85,247,0.5);
          }
          50% { 
            box-shadow: 0 0 35px rgba(168,85,247,1), 0 0 70px rgba(168,85,247,0.7);
          }
        }

        .glitch-effect {
          animation: glitch 0.3s infinite;
        }

        @keyframes glitch {
          0%, 100% {
            transform: translate(0);
            filter: hue-rotate(0deg);
          }
          20% {
            transform: translate(-2px, 2px);
            filter: hue-rotate(90deg);
          }
          40% {
            transform: translate(-2px, -2px);
            filter: hue-rotate(180deg);
          }
          60% {
            transform: translate(2px, 2px);
            filter: hue-rotate(270deg);
          }
          80% {
            transform: translate(2px, -2px);
            filter: hue-rotate(360deg);
          }
        }
      `}</style>
    </div>
  );
}
