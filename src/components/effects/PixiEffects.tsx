import { useEffect, useRef } from 'react';
import * as PIXI from 'pixi.js';

export type PixiEffectType = 
  | 'liquid'
  | 'displacement'
  | 'ripple'
  | 'glow'
  | 'lightning'
  | 'aurora'
  | 'plasma';

interface ParticleGraphics extends PIXI.Graphics {
  vx: number;
  vy: number;
}

interface PixiEffectsProps {
  effect: PixiEffectType;
  className?: string;
}

export default function PixiEffects({ effect, className = '' }: PixiEffectsProps) {
  const canvasRef = useRef<HTMLDivElement>(null);
  const appRef = useRef<PIXI.Application | null>(null);

  useEffect(() => {
    if (!canvasRef.current) return;

    let mounted = true;

    // Initialize PixiJS asynchronously
    const initPixi = async () => {
      try {
        const container = canvasRef.current;
        if (!container || !mounted) return;

        // Wait for container to have dimensions
        await new Promise(resolve => setTimeout(resolve, 100));
        
        if (!mounted || !canvasRef.current) return;

        const width = container.offsetWidth || container.clientWidth || 160;
        const height = container.offsetHeight || container.clientHeight || 160;

        const app = new PIXI.Application();
        await app.init({
          width: width,
          height: height,
          backgroundAlpha: 0,
          antialias: true,
        });

        if (!mounted || !canvasRef.current) {
          app.destroy(true);
          return;
        }

        // Append canvas to container
        if (app.canvas) {
          canvasRef.current.appendChild(app.canvas);
        }
        appRef.current = app;

        // Create effects based on type
        switch (effect) {
          case 'liquid':
            createLiquidEffect(app);
            break;
          case 'displacement':
            createDisplacementEffect(app);
            break;
          case 'ripple':
            createRippleEffect(app);
            break;
          case 'glow':
            createGlowEffect(app);
            break;
          case 'lightning':
            createLightningEffect(app);
            break;
          case 'aurora':
            createAuroraEffect(app);
            break;
          case 'plasma':
            createPlasmaEffect(app);
            break;
        }
      } catch (error) {
        console.error('PixiJS initialization error:', error);
      }
    };

    initPixi();

    return () => {
      mounted = false;
      if (appRef.current) {
        appRef.current.destroy(true);
        appRef.current = null;
      }
    };
  }, [effect]);

  const createLiquidEffect = (app: PIXI.Application) => {
    const graphics = new PIXI.Graphics();
    let time = 0;

    app.ticker.add(() => {
      time += 0.05;
      graphics.clear();
      graphics.beginFill(0x00ffff, 0.3);

      for (let i = 0; i < 5; i++) {
        const x = app.screen.width / 2 + Math.sin(time + i) * 100;
        const y = app.screen.height / 2 + Math.cos(time + i * 0.5) * 100;
        const radius = 50 + Math.sin(time * 2 + i) * 20;
        graphics.drawCircle(x, y, radius);
      }

      graphics.endFill();
    });

    app.stage.addChild(graphics);
  };

  const createDisplacementEffect = (app: PIXI.Application) => {
    const sprite = PIXI.Sprite.from(PIXI.Texture.WHITE);
    sprite.width = app.screen.width;
    sprite.height = app.screen.height;
    sprite.tint = 0x8800ff;
    sprite.alpha = 0.3;

    let time = 0;
    app.ticker.add(() => {
      time += 0.01;
      sprite.skew.x = Math.sin(time) * 0.1;
      sprite.skew.y = Math.cos(time) * 0.1;
    });

    app.stage.addChild(sprite);
  };

  const createRippleEffect = (app: PIXI.Application) => {
    const graphics = new PIXI.Graphics();
    const ripples: Array<{ x: number; y: number; radius: number; alpha: number }> = [];

    app.ticker.add(() => {
      if (Math.random() > 0.95) {
        ripples.push({
          x: Math.random() * app.screen.width,
          y: Math.random() * app.screen.height,
          radius: 0,
          alpha: 1,
        });
      }

      graphics.clear();

      ripples.forEach((ripple, index) => {
        ripple.radius += 2;
        ripple.alpha -= 0.01;

        if (ripple.alpha <= 0) {
          ripples.splice(index, 1);
          return;
        }

        graphics.lineStyle(2, 0x00ffff, ripple.alpha);
        graphics.drawCircle(ripple.x, ripple.y, ripple.radius);
      });
    });

    app.stage.addChild(graphics);
  };

  const createGlowEffect = (app: PIXI.Application) => {
    const particles: ParticleGraphics[] = [];

    for (let i = 0; i < 50; i++) {
      const particle = new PIXI.Graphics() as ParticleGraphics;
      particle.beginFill(0xffff00, 0.8);
      particle.drawCircle(0, 0, 3);
      particle.endFill();
      particle.position.set(
        Math.random() * app.screen.width,
        Math.random() * app.screen.height
      );
      particle.vx = (Math.random() - 0.5) * 2;
      particle.vy = (Math.random() - 0.5) * 2;
      particles.push(particle);
      app.stage.addChild(particle);
    }

    app.ticker.add(() => {
      particles.forEach((particle) => {
        particle.x += particle.vx;
        particle.y += particle.vy;

        if (particle.x < 0 || particle.x > app.screen.width) particle.vx *= -1;
        if (particle.y < 0 || particle.y > app.screen.height) particle.vy *= -1;
      });
    });
  };

  const createLightningEffect = (app: PIXI.Application) => {
    const graphics = new PIXI.Graphics();
    let time = 0;

    app.ticker.add(() => {
      time += 1;

      if (time % 20 === 0) {
        graphics.clear();
        graphics.lineStyle(2, 0xffffff, 1);

        let x = app.screen.width / 2;
        let y = 0;

        while (y < app.screen.height) {
          const nextX = x + (Math.random() - 0.5) * 50;
          const nextY = y + 20;
          graphics.moveTo(x, y);
          graphics.lineTo(nextX, nextY);
          x = nextX;
          y = nextY;
        }

        setTimeout(() => graphics.clear(), 100);
      }
    });

    app.stage.addChild(graphics);
  };

  const createAuroraEffect = (app: PIXI.Application) => {
    const graphics = new PIXI.Graphics();
    let time = 0;

    app.ticker.add(() => {
      time += 0.02;
      graphics.clear();

      for (let i = 0; i < 3; i++) {
        const gradient = graphics.beginFill(
          i === 0 ? 0x00ff88 : i === 1 ? 0x0088ff : 0xff00ff,
          0.3
        );

        graphics.moveTo(0, app.screen.height / 2);

        for (let x = 0; x < app.screen.width; x += 10) {
          const y =
            app.screen.height / 2 +
            Math.sin((x + time * 50 + i * 100) * 0.01) * 100;
          graphics.lineTo(x, y);
        }

        graphics.lineTo(app.screen.width, app.screen.height);
        graphics.lineTo(0, app.screen.height);
        graphics.closePath();
        graphics.endFill();
      }
    });

    app.stage.addChild(graphics);
  };

  const createPlasmaEffect = (app: PIXI.Application) => {
    const graphics = new PIXI.Graphics();
    app.stage.addChild(graphics);

    let time = 0;

    app.ticker.add(() => {
      time += 0.05;
      graphics.clear();

      for (let x = 0; x < app.screen.width; x += 4) {
        for (let y = 0; y < app.screen.height; y += 4) {
          const value =
            Math.sin(x * 0.05 + time) +
            Math.sin(y * 0.05 + time) +
            Math.sin((x + y) * 0.05 + time);

          const normalized = (value + 3) / 6;
          const hue = normalized * 360;
          const color = hslToHex(hue, 100, 50);

          graphics.beginFill(color, 0.8);
          graphics.drawRect(x, y, 4, 4);
          graphics.endFill();
        }
      }
    });
  };

  const hslToHex = (h: number, s: number, l: number): number => {
    l /= 100;
    const a = (s * Math.min(l, 1 - l)) / 100;
    const f = (n: number) => {
      const k = (n + h / 30) % 12;
      const color = l - a * Math.max(Math.min(k - 3, 9 - k, 1), -1);
      return Math.round(255 * color);
    };
    return (f(0) << 16) | (f(8) << 8) | f(4);
  };

  return (
    <div 
      ref={canvasRef} 
      className={`absolute inset-0 pointer-events-none ${className}`}
      style={{ width: '100%', height: '100%', position: 'absolute', top: 0, left: 0 }}
    />
  );
}
