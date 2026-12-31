import { useEffect, useRef } from 'react';
import dynamic from 'next/dynamic';

// Dynamically import 3D effects with loading fallback
const ThreeJSEffects = dynamic(() => import('./ThreeJSEffects'), { 
  ssr: false,
  loading: () => <div className="absolute inset-0 bg-transparent" />
});
const PixiEffects = dynamic(() => import('./PixiEffects'), { 
  ssr: false,
  loading: () => <div className="absolute inset-0 bg-transparent" />
});

export type ProfileEffectType = 
  | 'none'
  | 'particles'
  | 'matrix'
  | 'neuralnet'
  | 'quantumfield'
  | 'cybercity'
  | 'dnahelix'
  | 'accelerator'
  | 'wormhole'
  | 'fractal'
  | 'plasmastorm'
  | 'voidrift'
  // 3D Profile Effects
  | 'holographic3d'
  | 'energysphere3d'
  | 'portal3d'
  | 'starfield3d'
  | 'crystal3d'
  | 'blackhole3d'
  | 'galaxy3d'
  // PixiJS Profile Effects
  | 'liquidpixi'
  | 'displacementpixi'
  | 'ripplepixi'
  | 'glowpixi'
  | 'lightningpixi'
  | 'aurorapixi'
  | 'plasmapixi';

interface ProfileEffectsProps {
  effect: ProfileEffectType;
  className?: string;
}

export default function ProfileEffects({ effect, className = '' }: ProfileEffectsProps) {
  const canvasRef = useRef<HTMLCanvasElement>(null);

  useEffect(() => {
    if (effect === 'none' || !canvasRef.current) return;

    const canvas = canvasRef.current;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    // Set canvas size
    const updateSize = () => {
      canvas.width = canvas.offsetWidth;
      canvas.height = canvas.offsetHeight;
    };
    updateSize();
    window.addEventListener('resize', updateSize);

    let animationId: number;
    let particles: Particle[] = [];
    let time = 0;
    let matrixDrops: number[] = [];

    class Particle {
      x: number;
      y: number;
      vx: number;
      vy: number;
      size: number;
      opacity: number;
      color: string;
      life: number;

      constructor(width: number, height: number, effectType: ProfileEffectType) {
        this.x = Math.random() * width;
        this.y = Math.random() * height;
        this.size = Math.random() * 3 + 1;
        this.opacity = Math.random() * 0.5 + 0.5;
        this.life = Math.random();
        this.vx = (Math.random() - 0.5) * 0.5;
        this.vy = (Math.random() - 0.5) * 0.5;
        this.color = `rgba(${Math.random() * 100 + 100}, ${Math.random() * 100 + 150}, 255, ${this.opacity})`;
      }

      update(width: number, height: number, effectType: ProfileEffectType) {
        this.x += this.vx;
        this.y += this.vy;

        // Wrap around screen
        if (this.x < 0) this.x = width;
        if (this.x > width) this.x = 0;
        if (this.y < 0) this.y = height;
        if (this.y > height) this.y = 0;
      }

      draw(ctx: CanvasRenderingContext2D, effectType: ProfileEffectType) {
        ctx.fillStyle = this.color;
        ctx.beginPath();
        ctx.arc(this.x, this.y, this.size, 0, Math.PI * 2);
        ctx.fill();
      }
    }

    // Initialize particles for particle-based effects
    const particleCount = effect === 'particles' ? 60 : 0;
    for (let i = 0; i < particleCount; i++) {
      particles.push(new Particle(canvas.width, canvas.height, effect));
    }

    const drawNeuralNet = (ctx: CanvasRenderingContext2D, width: number, height: number, time: number) => {
      ctx.fillStyle = 'rgba(0, 0, 0, 0.1)';
      ctx.fillRect(0, 0, width, height);

      // Neural network nodes
      const nodes: { x: number; y: number }[] = [];
      const nodeCount = 20;
      for (let i = 0; i < nodeCount; i++) {
        nodes.push({
          x: Math.random() * width,
          y: Math.random() * height
        });
      }

      // Draw connections
      ctx.strokeStyle = 'rgba(0, 255, 150, 0.2)';
      ctx.lineWidth = 1;
      nodes.forEach((node, i) => {
        nodes.slice(i + 1).forEach(otherNode => {
          const dist = Math.hypot(node.x - otherNode.x, node.y - otherNode.y);
          if (dist < 150) {
            ctx.beginPath();
            ctx.moveTo(node.x, node.y);
            ctx.lineTo(otherNode.x, otherNode.y);
            ctx.stroke();
          }
        });
      });

      // Draw nodes
      nodes.forEach((node, i) => {
        ctx.fillStyle = `rgba(0, 255, 150, ${0.7 + Math.sin(time * 3 + i) * 0.3})`;
        ctx.shadowBlur = 15;
        ctx.shadowColor = 'rgba(0, 255, 150, 0.8)';
        ctx.beginPath();
        ctx.arc(node.x + Math.sin(time + i) * 10, node.y + Math.cos(time + i) * 10, 4, 0, Math.PI * 2);
        ctx.fill();
      });
    };

    const drawQuantumField = (ctx: CanvasRenderingContext2D, width: number, height: number, time: number) => {
      ctx.fillStyle = 'rgba(0, 0, 0, 0.05)';
      ctx.fillRect(0, 0, width, height);

      // Quantum particles
      for (let i = 0; i < 100; i++) {
        const x = (i * 137.5 + time * 100) % width;
        const y = (i * 97.3 + Math.sin(time + i) * 50) % height;
        const size = 1 + Math.sin(time * 5 + i) * 1;
        const opacity = 0.4 + Math.sin(time * 4 + i) * 0.4;

        ctx.fillStyle = `rgba(100, 200, 255, ${opacity})`;
        ctx.shadowBlur = 10;
        ctx.shadowColor = 'rgba(100, 200, 255, 0.8)';
        ctx.beginPath();
        ctx.arc(x, y, size, 0, Math.PI * 2);
        ctx.fill();
      }
    };

    const drawCyberCity = (ctx: CanvasRenderingContext2D, width: number, height: number, time: number) => {
      ctx.fillStyle = 'rgba(0, 0, 10, 0.1)';
      ctx.fillRect(0, 0, width, height);

      // City skyline
      const buildings = 12;
      for (let i = 0; i < buildings; i++) {
        const x = (i * width / buildings);
        const buildingHeight = 100 + Math.sin(i) * 80;
        const y = height - buildingHeight;

        // Building
        ctx.fillStyle = 'rgba(20, 0, 40, 0.8)';
        ctx.fillRect(x, y, width / buildings - 5, buildingHeight);

        // Windows
        for (let row = 0; row < buildingHeight / 20; row++) {
          for (let col = 0; col < 3; col++) {
            if (Math.random() > 0.3) {
              ctx.fillStyle = `rgba(255, 0, 255, ${0.5 + Math.sin(time * 2 + i + row) * 0.3})`;
              ctx.fillRect(x + col * 15 + 5, y + row * 20 + 5, 10, 15);
            }
          }
        }
      }

      // Digital rain
      ctx.fillStyle = 'rgba(255, 0, 255, 0.6)';
      ctx.font = '12px monospace';
      for (let i = 0; i < width; i += 25) {
        const char = String.fromCharCode(33 + Math.floor(Math.random() * 94));
        const y = (time * 150 + i * 30) % height;
        ctx.fillText(char, i, y);
      }
    };

    const drawDNAHelix = (ctx: CanvasRenderingContext2D, width: number, height: number, time: number) => {
      ctx.fillStyle = 'rgba(0, 0, 0, 0.05)';
      ctx.fillRect(0, 0, width, height);

      ctx.strokeStyle = 'rgba(0, 255, 200, 0.6)';
      ctx.lineWidth = 2;
      ctx.shadowBlur = 10;
      ctx.shadowColor = 'rgba(0, 255, 200, 0.6)';

      // Multiple DNA strands
      for (let strand = 0; strand < 3; strand++) {
        const offsetX = (strand - 1) * (width / 3);
        for (let i = 0; i < 60; i++) {
          const t = i * 0.2 + time * 2;
          const y = (i / 60) * height;
          const x1 = width / 2 + offsetX + Math.sin(t) * 50;
          const x2 = width / 2 + offsetX - Math.sin(t) * 50;

          ctx.fillStyle = `rgba(0, 255, 200, ${0.6 + Math.sin(t) * 0.4})`;
          ctx.beginPath();
          ctx.arc(x1, y, 3, 0, Math.PI * 2);
          ctx.fill();

          ctx.beginPath();
          ctx.arc(x2, y, 3, 0, Math.PI * 2);
          ctx.fill();

          // Connection
          if (i % 4 === 0) {
            ctx.beginPath();
            ctx.moveTo(x1, y);
            ctx.lineTo(x2, y);
            ctx.stroke();
          }
        }
      }
    };

    const drawMatrix = (ctx: CanvasRenderingContext2D, width: number, height: number, time: number) => {
      const chars = '01アイウエオカキクサシスセソタチツテト';
      const fontSize = 14;
      const columns = Math.floor(width / fontSize);

      // Initialize drops array only once
      if (matrixDrops.length === 0) {
        matrixDrops = Array(columns).fill(1).map(() => Math.floor(Math.random() * height / fontSize));
      }

      // Adjust drops array if width changed
      if (matrixDrops.length !== columns) {
        matrixDrops = Array(columns).fill(1).map(() => Math.floor(Math.random() * height / fontSize));
      }

      // Create fade effect for trails
      ctx.fillStyle = 'rgba(0, 0, 0, 0.05)';
      ctx.fillRect(0, 0, width, height);

      ctx.fillStyle = '#0F0';
      ctx.font = `${fontSize}px monospace`;

      // Draw each column
      for (let i = 0; i < columns; i++) {
        const char = chars[Math.floor(Math.random() * chars.length)];
        const x = i * fontSize;
        const y = matrixDrops[i] * fontSize;

        ctx.fillText(char, x, y);

        // Reset drop to top when it reaches bottom
        if (y > height && Math.random() > 0.975) {
          matrixDrops[i] = 0;
        }
        matrixDrops[i]++;
      }
    };

    const drawAccelerator = (ctx: CanvasRenderingContext2D, width: number, height: number, time: number) => {
      ctx.fillStyle = 'rgba(0, 0, 0, 0.2)';
      ctx.fillRect(0, 0, width, height);

      const centerX = width / 2;
      const centerY = height / 2;

      // Particle beams
      for (let i = 0; i < 8; i++) {
        const angle = (i * Math.PI / 4) + time * 2;
        const speed = time * 300 % 300;

        for (let j = 0; j < 5; j++) {
          const dist = (speed + j * 60) % 300;
          const x = centerX + Math.cos(angle) * dist;
          const y = centerY + Math.sin(angle) * dist;
          const hue = (time * 100 + i * 45) % 360;

          ctx.fillStyle = `hsla(${hue}, 100%, 60%, ${1 - dist / 300})`;
          ctx.shadowBlur = 15;
          ctx.shadowColor = `hsla(${hue}, 100%, 60%, 0.8)`;
          ctx.beginPath();
          ctx.arc(x, y, 4, 0, Math.PI * 2);
          ctx.fill();
        }
      }
    };

    const drawWormhole = (ctx: CanvasRenderingContext2D, width: number, height: number, time: number) => {
      ctx.fillStyle = 'rgba(0, 0, 0, 0.1)';
      ctx.fillRect(0, 0, width, height);

      const centerX = width / 2;
      const centerY = height / 2;

      // Swirling rings
      for (let i = 0; i < 10; i++) {
        const radius = (i + 1) * 30 + Math.sin(time * 2 + i) * 10;
        const rotation = time * (1 + i * 0.2);

        ctx.strokeStyle = `rgba(138, 43, 226, ${0.6 - i * 0.05})`;
        ctx.lineWidth = 3;
        ctx.shadowBlur = 20;
        ctx.shadowColor = 'rgba(138, 43, 226, 0.8)';

        ctx.beginPath();
        for (let angle = 0; angle < Math.PI * 2; angle += 0.1) {
          const wave = Math.sin(angle * 4 + rotation) * 10;
          const x = centerX + Math.cos(angle + rotation) * (radius + wave);
          const y = centerY + Math.sin(angle + rotation) * (radius + wave);
          if (angle === 0) ctx.moveTo(x, y);
          else ctx.lineTo(x, y);
        }
        ctx.closePath();
        ctx.stroke();
      }
    };

    const drawFractal = (ctx: CanvasRenderingContext2D, width: number, height: number, time: number) => {
      ctx.fillStyle = 'rgba(0, 0, 0, 0.05)';
      ctx.fillRect(0, 0, width, height);

      const centerX = width / 2;
      const centerY = height / 2;

      // Recursive fractal branches
      const drawBranch = (x: number, y: number, angle: number, depth: number, length: number) => {
        if (depth === 0) return;

        const endX = x + Math.cos(angle) * length;
        const endY = y + Math.sin(angle) * length;

        const hue = (depth * 30 + time * 50) % 360;
        ctx.strokeStyle = `hsla(${hue}, 100%, 50%, ${depth / 5})`;
        ctx.lineWidth = depth;
        ctx.shadowBlur = 10;
        ctx.shadowColor = `hsla(${hue}, 100%, 50%, 0.6)`;

        ctx.beginPath();
        ctx.moveTo(x, y);
        ctx.lineTo(endX, endY);
        ctx.stroke();

        drawBranch(endX, endY, angle - 0.5, depth - 1, length * 0.7);
        drawBranch(endX, endY, angle + 0.5, depth - 1, length * 0.7);
      };

      for (let i = 0; i < 6; i++) {
        const angle = (i * Math.PI / 3) + time * 0.5;
        drawBranch(centerX, centerY, angle, 5, 40);
      }
    };

    const drawPlasmaStorm = (ctx: CanvasRenderingContext2D, width: number, height: number, time: number) => {
      // Plasma effect
      const imageData = ctx.createImageData(width, height);
      const data = imageData.data;

      for (let x = 0; x < width; x += 2) {
        for (let y = 0; y < height; y += 2) {
          const value = Math.sin(x * 0.05 + time * 3) +
                       Math.sin(y * 0.05 + time * 3) +
                       Math.sin((x + y) * 0.05 + time * 3) +
                       Math.sin(Math.sqrt(x * x + y * y) * 0.05 + time * 3);

          const normalized = (value + 4) / 8;
          const hue = normalized * 360;
          const rgb = hslToRgb(hue, 100, 50);

          const i = (y * width + x) * 4;
          data[i] = rgb[0];
          data[i + 1] = rgb[1];
          data[i + 2] = rgb[2];
          data[i + 3] = 150;

          // Fill nearby pixels
          if (x + 1 < width) {
            data[i + 4] = rgb[0];
            data[i + 5] = rgb[1];
            data[i + 6] = rgb[2];
            data[i + 7] = 150;
          }
        }
      }

      ctx.putImageData(imageData, 0, 0);
    };

    const drawVoidRift = (ctx: CanvasRenderingContext2D, width: number, height: number, time: number) => {
      ctx.fillStyle = 'rgba(5, 0, 15, 0.1)';
      ctx.fillRect(0, 0, width, height);

      const centerX = width / 2;
      const centerY = height / 2;

      // Dimensional rift
      for (let i = 0; i < 8; i++) {
        const angle = (i * Math.PI / 4) + time * 0.5;
        const length = 150 + Math.sin(time * 2 + i) * 50;

        const gradient = ctx.createLinearGradient(
          centerX, centerY,
          centerX + Math.cos(angle) * length,
          centerY + Math.sin(angle) * length
        );
        gradient.addColorStop(0, 'rgba(138, 43, 226, 0.8)');
        gradient.addColorStop(0.5, 'rgba(75, 0, 130, 0.4)');
        gradient.addColorStop(1, 'rgba(0, 0, 0, 0)');

        ctx.strokeStyle = gradient;
        ctx.lineWidth = 4;
        ctx.shadowBlur = 20;
        ctx.shadowColor = 'rgba(138, 43, 226, 0.8)';

        ctx.beginPath();
        ctx.moveTo(centerX, centerY);
        ctx.lineTo(
          centerX + Math.cos(angle) * length,
          centerY + Math.sin(angle) * length
        );
        ctx.stroke();
      }

      // Swirling void particles
      for (let i = 0; i < 50; i++) {
        const angle = time + i * 0.4;
        const radius = 50 + i * 3;
        const x = centerX + Math.cos(angle) * radius;
        const y = centerY + Math.sin(angle) * radius;

        ctx.fillStyle = `rgba(138, 43, 226, ${0.6 - i * 0.01})`;
        ctx.beginPath();
        ctx.arc(x, y, 2, 0, Math.PI * 2);
        ctx.fill();
      }
    };

    const hslToRgb = (h: number, s: number, l: number): [number, number, number] => {
      s /= 100;
      l /= 100;
      const k = (n: number) => (n + h / 30) % 12;
      const a = s * Math.min(l, 1 - l);
      const f = (n: number) =>
        l - a * Math.max(-1, Math.min(k(n) - 3, Math.min(9 - k(n), 1)));
      return [255 * f(0), 255 * f(8), 255 * f(4)];
    };

    const animate = () => {
      time += 0.016;

      switch (effect) {
        case 'particles':
          ctx.clearRect(0, 0, canvas.width, canvas.height);
          particles.forEach(particle => {
            particle.update(canvas.width, canvas.height, effect);
            particle.draw(ctx, effect);
          });
          break;
        case 'matrix':
          drawMatrix(ctx, canvas.width, canvas.height, time);
          break;
        case 'neuralnet':
          drawNeuralNet(ctx, canvas.width, canvas.height, time);
          break;
        case 'quantumfield':
          drawQuantumField(ctx, canvas.width, canvas.height, time);
          break;
        case 'cybercity':
          drawCyberCity(ctx, canvas.width, canvas.height, time);
          break;
        case 'dnahelix':
          drawDNAHelix(ctx, canvas.width, canvas.height, time);
          break;
        case 'accelerator':
          drawAccelerator(ctx, canvas.width, canvas.height, time);
          break;
        case 'wormhole':
          drawWormhole(ctx, canvas.width, canvas.height, time);
          break;
        case 'fractal':
          drawFractal(ctx, canvas.width, canvas.height, time);
          break;
        case 'plasmastorm':
          drawPlasmaStorm(ctx, canvas.width, canvas.height, time);
          break;
        case 'voidrift':
          drawVoidRift(ctx, canvas.width, canvas.height, time);
          break;
      }

      animationId = requestAnimationFrame(animate);
    };

    animate();

    return () => {
      window.removeEventListener('resize', updateSize);
      if (animationId) cancelAnimationFrame(animationId);
    };
  }, [effect]);

  if (effect === 'none') return null;

  // 3D Effects
  if (['holographic3d', 'energysphere3d', 'portal3d', 'starfield3d', 'crystal3d', 'blackhole3d', 'galaxy3d'].includes(effect)) {
    const effectMap: Record<string, any> = {
      'holographic3d': 'holographic',
      'energysphere3d': 'energysphere',
      'portal3d': 'portal',
      'starfield3d': 'starfield',
      'crystal3d': 'crystal',
      'blackhole3d': 'blackhole',
      'galaxy3d': 'galaxy'
    };
    return <ThreeJSEffects effect={effectMap[effect]} className={className} />;
  }

  // PixiJS Effects
  if (['liquidpixi', 'displacementpixi', 'ripplepixi', 'glowpixi', 'lightningpixi', 'aurorapixi', 'plasmapixi'].includes(effect)) {
    const effectMap: Record<string, any> = {
      'liquidpixi': 'liquid',
      'displacementpixi': 'displacement',
      'ripplepixi': 'ripple',
      'glowpixi': 'glow',
      'lightningpixi': 'lightning',
      'aurorapixi': 'aurora',
      'plasmapixi': 'plasma'
    };
    return <PixiEffects effect={effectMap[effect]} className={className} />;
  }

  return (
    <canvas
      ref={canvasRef}
      className={`absolute inset-0 pointer-events-none ${className}`}
      style={{ width: '100%', height: '100%' }}
    />
  );
}
