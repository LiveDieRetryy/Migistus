import { AvatarEffectType } from '@/components/effects/AvatarEffects';
import { ProfileEffectType } from '@/components/effects/ProfileEffects';

export interface AvatarEffect {
  id: AvatarEffectType;
  name: string;
  description: string;
  tier: 'free' | 'initiate' | 'guild' | 'migistus';
  icon: string;
  previewColor?: string;
}

export interface ProfileEffect {
  id: ProfileEffectType;
  name: string;
  description: string;
  tier: 'free' | 'initiate' | 'guild' | 'migistus';
  icon: string;
  previewColor?: string;
}

export const avatarEffects: AvatarEffect[] = [
  {
    id: 'none',
    name: 'None',
    description: 'No effect',
    tier: 'free',
    icon: '⭕',
  },
  {
    id: 'glow',
    name: 'Glow',
    description: 'Soft ethereal glow',
    tier: 'free',
    icon: '💫',
    previewColor: 'rgba(59, 130, 246, 0.5)',
  },
  {
    id: 'pulse',
    name: 'Pulse',
    description: 'Rhythmic pulsing energy',
    tier: 'initiate',
    icon: '💗',
    previewColor: 'rgba(236, 72, 153, 0.5)',
  },
  {
    id: 'fire',
    name: 'Fire',
    description: 'Blazing realistic flames',
    tier: 'initiate',
    icon: '🔥',
    previewColor: 'rgba(255, 100, 0, 0.7)',
  },
  {
    id: 'rainbow',
    name: 'Rainbow',
    description: 'Rotating rainbow ring',
    tier: 'initiate',
    icon: '🌈',
    previewColor: 'rgba(255, 100, 255, 0.7)',
  },
  {
    id: 'plasma',
    name: 'Plasma Flow',
    description: 'Colorful plasma tendrils',
    tier: 'guild',
    icon: '⚡',
    previewColor: 'rgba(255, 100, 255, 0.8)',
  },
  {
    id: 'lightning',
    name: 'Lightning',
    description: 'Electric bolts and arcs',
    tier: 'guild',
    icon: '⚡',
    previewColor: 'rgba(150, 220, 255, 0.9)',
  },
  {
    id: 'aurora',
    name: 'Aurora Borealis',
    description: 'Flowing northern lights',
    tier: 'guild',
    icon: '🌌',
    previewColor: 'rgba(0, 255, 150, 0.7)',
  },
  {
    id: 'liquid',
    name: 'Liquid Metal',
    description: 'Flowing metallic liquid',
    tier: 'migistus',
    icon: '💧',
    previewColor: 'rgba(100, 200, 255, 0.8)',
  },
  {
    id: 'crystal',
    name: 'Crystal Shards',
    description: 'Crystalline formations',
    tier: 'migistus',
    icon: '💎',
    previewColor: 'rgba(150, 220, 255, 0.9)',
  },
  {
    id: 'nebula',
    name: 'Nebula Cloud',
    description: 'Swirling cosmic clouds',
    tier: 'migistus',
    icon: '🌌',
    previewColor: 'rgba(138, 43, 226, 0.7)',
  },
  {
    id: 'energy',
    name: 'Energy Orbs',
    description: 'Orbiting energy spheres',
    tier: 'migistus',
    icon: '⚡',
    previewColor: 'rgba(255, 150, 50, 0.8)',
  },
  {
    id: 'stardust',
    name: 'Stardust',
    description: 'Magical twinkling stars',
    tier: 'migistus',
    icon: '✨',
    previewColor: 'rgba(255, 215, 0, 0.8)',
  },
];

export const profileEffects: ProfileEffect[] = [
  {
    id: 'none',
    name: 'None',
    description: 'No effect',
    tier: 'free',
    icon: '⭕',
  },
  {
    id: 'particles',
    name: 'Particles',
    description: 'Floating energy particles',
    tier: 'free',
    icon: '✨',
    previewColor: 'rgba(59, 130, 246, 0.3)',
  },
  {
    id: 'matrix',
    name: 'Matrix Code',
    description: 'Cascading matrix symbols',
    tier: 'initiate',
    icon: '💻',
    previewColor: 'rgba(0, 255, 0, 0.3)',
  },
  {
    id: 'neuralnet',
    name: 'Neural Network',
    description: 'AI brain connections',
    tier: 'initiate',
    icon: '🧠',
    previewColor: 'rgba(0, 255, 200, 0.3)',
  },
  {
    id: 'quantumfield',
    name: 'Quantum Field',
    description: 'Quantum foam particles',
    tier: 'guild',
    icon: '⚛️',
    previewColor: 'rgba(100, 200, 255, 0.4)',
  },
  {
    id: 'cybercity',
    name: 'Cyberpunk City',
    description: 'Neon cityscape rain',
    tier: 'guild',
    icon: '🌆',
    previewColor: 'rgba(255, 0, 255, 0.4)',
  },
  {
    id: 'dnahelix',
    name: 'DNA Strand',
    description: 'Rotating genetic code',
    tier: 'guild',
    icon: '🧬',
    previewColor: 'rgba(0, 255, 200, 0.3)',
  },
  {
    id: 'accelerator',
    name: 'Particle Accelerator',
    description: 'High-speed particle trails',
    tier: 'guild',
    icon: '💫',
    previewColor: 'rgba(255, 100, 255, 0.4)',
  },
  {
    id: 'wormhole',
    name: 'Wormhole',
    description: 'Spacetime distortion tunnel',
    tier: 'migistus',
    icon: '🌀',
    previewColor: 'rgba(138, 43, 226, 0.5)',
  },
  {
    id: 'fractal',
    name: 'Fractal',
    description: 'Infinite fractal patterns',
    tier: 'migistus',
    icon: '🔮',
    previewColor: 'rgba(255, 100, 200, 0.4)',
  },
  {
    id: 'plasmastorm',
    name: 'Plasma Storm',
    description: 'Electrified plasma waves',
    tier: 'migistus',
    icon: '⚡',
    previewColor: 'rgba(255, 0, 255, 0.5)',
  },
  {
    id: 'voidrift',
    name: 'Void Rift',
    description: 'Dimensional tear effect',
    tier: 'migistus',
    icon: '🌌',
    previewColor: 'rgba(100, 0, 200, 0.5)',
  },
  // 3D Background Effects
  {
    id: 'holographic3d',
    name: 'Holographic 3D',
    description: '3D holographic background',
    tier: 'migistus',
    icon: '🔷',
    previewColor: 'rgba(0, 200, 255, 0.5)',
  },
  {
    id: 'energysphere3d',
    name: 'Energy Sphere 3D',
    description: '3D energy sphere background',
    tier: 'migistus',
    icon: '⚡',
    previewColor: 'rgba(255, 100, 255, 0.5)',
  },
  {
    id: 'portal3d',
    name: 'Portal 3D',
    description: '3D portal background',
    tier: 'migistus',
    icon: '🌀',
    previewColor: 'rgba(138, 43, 226, 0.5)',
  },
  {
    id: 'starfield3d',
    name: 'Starfield 3D',
    description: '3D flying starfield',
    tier: 'guild',
    icon: '⭐',
    previewColor: 'rgba(255, 215, 0, 0.4)',
  },
  {
    id: 'crystal3d',
    name: 'Crystal 3D',
    description: '3D crystal background',
    tier: 'migistus',
    icon: '💎',
    previewColor: 'rgba(100, 200, 255, 0.5)',
  },
  {
    id: 'blackhole3d',
    name: 'Black Hole 3D',
    description: '3D black hole vortex',
    tier: 'migistus',
    icon: '⚫',
    previewColor: 'rgba(100, 0, 200, 0.5)',
  },
  {
    id: 'galaxy3d',
    name: 'Galaxy 3D',
    description: '3D spiral galaxy',
    tier: 'migistus',
    icon: '🌌',
    previewColor: 'rgba(138, 43, 226, 0.4)',
  },
  // PixiJS Background Effects
  {
    id: 'liquidpixi',
    name: 'Liquid',
    description: 'Liquid metal distortion',
    tier: 'migistus',
    icon: '💧',
    previewColor: 'rgba(100, 200, 255, 0.5)',
  },
  {
    id: 'displacementpixi',
    name: 'Displacement',
    description: 'Warping displacement',
    tier: 'migistus',
    icon: '🌀',
    previewColor: 'rgba(255, 100, 255, 0.5)',
  },
  {
    id: 'ripplepixi',
    name: 'Ripple',
    description: 'Expanding ripple waves',
    tier: 'guild',
    icon: '💫',
    previewColor: 'rgba(0, 200, 255, 0.4)',
  },
  {
    id: 'glowpixi',
    name: 'Glow Particles',
    description: 'Glowing particle system',
    tier: 'guild',
    icon: '✨',
    previewColor: 'rgba(255, 215, 0, 0.4)',
  },
  {
    id: 'lightningpixi',
    name: 'Lightning',
    description: 'Electric lightning bolts',
    tier: 'migistus',
    icon: '⚡',
    previewColor: 'rgba(150, 220, 255, 0.5)',
  },
  {
    id: 'aurorapixi',
    name: 'Aurora Waves',
    description: 'Flowing aurora waves',
    tier: 'migistus',
    icon: '🌊',
    previewColor: 'rgba(0, 255, 150, 0.4)',
  },
  {
    id: 'plasmapixi',
    name: 'Plasma',
    description: 'Procedural plasma effect',
    tier: 'migistus',
    icon: '⚡',
    previewColor: 'rgba(255, 0, 255, 0.5)',
  },
];

export const getTierColor = (tier: string) => {
  switch (tier) {
    case 'migistus': return 'text-yellow-400';
    case 'guild': return 'text-purple-400';
    case 'initiate': return 'text-blue-400';
    default: return 'text-zinc-400';
  }
};

export const getTierBadge = (tier: string) => {
  switch (tier) {
    case 'migistus': return '👑';
    case 'guild': return '⚔️';
    case 'initiate': return '🛡️';
    default: return '🎮';
  }
};

export const canUserAccessEffect = (userTier: string | undefined, effectTier: string) => {
  // Admin has access to all effects
  if (userTier === 'Admin') return true;

  const tierRank: { [key: string]: number } = {
    'free': 0,
    'initiate': 1,
    'Initiate': 1,
    'guild': 2,
    'Guild': 2,
    'migistus': 3,
    'MIGISTUS': 3,
  };

  const userRank = tierRank[userTier || 'free'] || 0;
  const requiredRank = tierRank[effectTier] || 0;

  return userRank >= requiredRank;
};
