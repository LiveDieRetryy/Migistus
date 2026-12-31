import { motion } from 'framer-motion';
import { TypeAnimation } from 'react-type-animation';
import { ReactNode } from 'react';

export type TextEffectType = 
  | 'none'
  | 'typewriter'
  | 'glitch'
  | 'shimmer'
  | 'wave'
  | 'fire'
  | 'neon'
  | 'neon-animated'
  | 'gradient'
  | 'gradient-animated'
  | 'sparkle'
  | 'bounce'
  | 'rainbow';

interface TextEffectsProps {
  text: string;
  effect: TextEffectType;
  className?: string;
  as?: 'h1' | 'h2' | 'h3' | 'p' | 'span';
}

export default function TextEffects({ text, effect, className = '', as = 'span' }: TextEffectsProps) {
  const Component = motion[as];

  if (effect === 'none') {
    return <span className={className}>{text}</span>;
  }

  if (effect === 'typewriter') {
    return (
      <TypeAnimation
        sequence={[text]}
        wrapper={as}
        speed={50}
        className={className}
        cursor={false}
      />
    );
  }

  if (effect === 'glitch') {
    return (
      <span className={`relative inline-block ${className}`} style={{ textShadow: '2px 2px #ff00ff, -2px -2px #00ffff' }}>
        {text}
        <style jsx>{`
          @keyframes glitch {
            0%, 100% { transform: translate(0); }
            20% { transform: translate(-2px, 2px); }
            40% { transform: translate(2px, -2px); }
            60% { transform: translate(-2px, -2px); }
            80% { transform: translate(2px, 2px); }
          }
          span:hover {
            animation: glitch 0.3s infinite;
          }
        `}</style>
      </span>
    );
  }

  if (effect === 'shimmer') {
    return (
      <span 
        className={`relative inline-block bg-gradient-to-r from-transparent via-white to-transparent bg-clip-text text-transparent animate-shimmer ${className}`}
        style={{
          backgroundSize: '200% 100%',
          animation: 'shimmer 2s linear infinite'
        }}
      >
        {text}
        <style jsx>{`
          @keyframes shimmer {
            0% { background-position: -200% 0; }
            100% { background-position: 200% 0; }
          }
        `}</style>
      </span>
    );
  }

  if (effect === 'wave') {
    return (
      <span className={className}>
        {text.split('').map((char, i) => (
          <motion.span
            key={i}
            initial={{ y: 0 }}
            animate={{ y: [0, -10, 0] }}
            transition={{
              duration: 0.5,
              repeat: Infinity,
              delay: i * 0.1,
            }}
            style={{ display: 'inline-block' }}
          >
            {char === ' ' ? '\u00A0' : char}
          </motion.span>
        ))}
      </span>
    );
  }

  if (effect === 'fire') {
    return (
      <span 
        className={`inline-block bg-gradient-to-t from-red-600 via-orange-500 to-yellow-400 bg-clip-text text-transparent ${className}`}
        style={{
          filter: 'drop-shadow(0 0 10px rgba(255, 100, 0, 0.8))',
          textShadow: '0 0 20px rgba(255, 100, 0, 0.5)'
        }}
      >
        {text}
      </span>
    );
  }

  if (effect === 'neon' || effect === 'neon-animated') {
    return (
      <span 
        className={`inline-block ${className}`}
        style={{
          color: '#0ff',
          textShadow: '0 0 5px #0ff, 0 0 10px #0ff, 0 0 15px #0ff, 0 0 20px #0ff, 0 0 35px #0ff',
          animation: 'neon-flicker 1.5s infinite alternate'
        }}
      >
        {text}
        <style jsx>{`
          @keyframes neon-flicker {
            0%, 100% { opacity: 1; }
            50% { opacity: 0.8; }
          }
        `}</style>
      </span>
    );
  }

  if (effect === 'gradient' || effect === 'gradient-animated') {
    return (
      <span 
        className={`inline-block bg-gradient-to-r from-purple-400 via-pink-500 to-blue-500 bg-clip-text text-transparent ${className}`}
        style={{
          backgroundSize: '200% 200%',
          animation: 'gradient-shift 3s ease infinite'
        }}
      >
        {text}
        <style jsx>{`
          @keyframes gradient-shift {
            0%, 100% { background-position: 0% 50%; }
            50% { background-position: 100% 50%; }
          }
        `}</style>
      </span>
    );
  }

  if (effect === 'sparkle') {
    return (
      <span className={`relative inline-block ${className}`}>
        {text}
        <span className="absolute inset-0 animate-pulse">✨</span>
      </span>
    );
  }

  if (effect === 'bounce') {
    return (
      <span className={className}>
        {text.split('').map((char, i) => (
          <motion.span
            key={i}
            initial={{ y: 0 }}
            animate={{ y: [0, -15, 0] }}
            transition={{
              duration: 0.6,
              repeat: Infinity,
              delay: i * 0.05,
              ease: 'easeInOut'
            }}
            style={{ display: 'inline-block' }}
          >
            {char === ' ' ? '\u00A0' : char}
          </motion.span>
        ))}
      </span>
    );
  }

  if (effect === 'rainbow') {
    return (
      <span className={className}>
        {text.split('').map((char, i) => (
          <span
            key={i}
            style={{
              display: 'inline-block',
              color: `hsl(${(i * 30) % 360}, 100%, 60%)`,
              animation: `rainbow-shift 3s linear infinite`,
              animationDelay: `${i * 0.1}s`
            }}
          >
            {char === ' ' ? '\u00A0' : char}
          </span>
        ))}
        <style jsx>{`
          @keyframes rainbow-shift {
            0% { filter: hue-rotate(0deg); }
            100% { filter: hue-rotate(360deg); }
          }
        `}</style>
      </span>
    );
  }

  return <span className={className}>{text}</span>;
}
