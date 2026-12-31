import { useState } from 'react';
import AvatarEffects, { AvatarEffectType } from './AvatarEffects';
import ProfileEffects, { ProfileEffectType } from './ProfileEffects';
import TextEffects, { TextEffectType } from './TextEffects';
import Image from 'next/image';

interface EffectsShowcaseProps {
  onSelectAvatarEffect?: (effect: AvatarEffectType) => void;
  onSelectProfileEffect?: (effect: ProfileEffectType) => void;
  onSelectTextEffect?: (textEffect: TextEffectType) => void;
  currentAvatar?: string;
  currentUsername?: string;
}

export default function EffectsShowcase({ 
  onSelectAvatarEffect, 
  onSelectProfileEffect,
  onSelectTextEffect,
  currentAvatar = '/Icons/New Member.png',
  currentUsername = 'Username'
}: EffectsShowcaseProps) {
  const [activeTab, setActiveTab] = useState<'avatar' | 'profile' | 'text'>('avatar');

  const avatarEffects: AvatarEffectType[] = [
    'none', 'glow', 'pulse', 'rainbow', 'fire', 'plasma', 'lightning', 'aurora', 'liquid', 'crystal', 'nebula', 'energy', 'stardust'
  ];

  const profileEffects: ProfileEffectType[] = [
    'none', 'particles', 'matrix', 'neuralnet', 'quantumfield', 'cybercity',
    'dnahelix', 'accelerator', 'wormhole', 'fractal', 'plasmastorm', 'voidrift',
    'holographic3d', 'energysphere3d', 'portal3d', 'starfield3d', 'crystal3d', 
    'blackhole3d', 'galaxy3d', 'liquidpixi', 'displacementpixi', 'ripplepixi',
    'glowpixi', 'lightningpixi', 'aurorapixi', 'plasmapixi'
  ];

  const textEffects: TextEffectType[] = [
    'none', 'typewriter', 'glitch', 'shimmer', 'wave', 'fire', 'neon',
    'gradient', 'sparkle', 'bounce', 'rainbow'
  ];

  const getEffectName = (effect: string) => {
    return effect
      .replace(/3d$/, ' 3D')
      .replace(/pixi$/, ' Pixi')
      .replace(/([A-Z])/g, ' $1')
      .replace(/^./, (str) => str.toUpperCase())
      .trim();
  };

  return (
    <div className="w-full bg-zinc-900 rounded-xl p-6 border border-zinc-700">
      <h2 className="text-2xl font-bold text-white mb-6">✨ Effects Gallery</h2>

      {/* Tabs */}
      <div className="flex gap-2 mb-6">
        <button
          onClick={() => setActiveTab('avatar')}
          className={`px-4 py-2 rounded-lg font-semibold transition-colors ${
            activeTab === 'avatar'
              ? 'bg-blue-500 text-white'
              : 'bg-zinc-800 text-zinc-400 hover:bg-zinc-700'
          }`}
        >
          Avatar Effects ({avatarEffects.length})
        </button>
        <button
          onClick={() => setActiveTab('profile')}
          className={`px-4 py-2 rounded-lg font-semibold transition-colors ${
            activeTab === 'profile'
              ? 'bg-purple-500 text-white'
              : 'bg-zinc-800 text-zinc-400 hover:bg-zinc-700'
          }`}
        >
          Profile Effects ({profileEffects.length})
        </button>
        <button
          onClick={() => setActiveTab('text')}
          className={`px-4 py-2 rounded-lg font-semibold transition-colors ${
            activeTab === 'text'
              ? 'bg-pink-500 text-white'
              : 'bg-zinc-800 text-zinc-400 hover:bg-zinc-700'
          }`}
        >
          Text Effects ({textEffects.length})
        </button>
      </div>

      {/* Avatar Effects Grid */}
      {activeTab === 'avatar' && (
        <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 lg:grid-cols-5 gap-4">
          {avatarEffects.map((effect) => (
            <button
              key={effect}
              onClick={() => onSelectAvatarEffect?.(effect)}
              className="group relative bg-zinc-800 rounded-lg p-4 hover:bg-zinc-700 transition-colors border border-zinc-700 hover:border-blue-500"
            >
              <div className="relative w-20 h-20 mx-auto mb-2">
                <AvatarEffects effect={effect} size="md">
                  <div className="w-full h-full bg-zinc-700 rounded-full flex items-center justify-center overflow-hidden">
                    <Image
                      src={currentAvatar}
                      alt="Preview"
                      width={80}
                      height={80}
                      className="w-full h-full object-cover"
                    />
                  </div>
                </AvatarEffects>
              </div>
              <p className="text-xs text-center text-zinc-300 group-hover:text-white">
                {getEffectName(effect)}
              </p>
            </button>
          ))}
        </div>
      )}

      {/* Profile Effects Grid */}
      {activeTab === 'profile' && (
        <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 gap-4">
          {profileEffects.map((effect) => (
            <button
              key={effect}
              onClick={() => onSelectProfileEffect?.(effect)}
              className="group relative bg-zinc-800 rounded-lg p-4 hover:bg-zinc-700 transition-colors border border-zinc-700 hover:border-purple-500 h-32 overflow-hidden"
            >
              <div className="absolute inset-0">
                <ProfileEffects effect={effect} />
              </div>
              <div className="relative z-10 flex items-center justify-center h-full">
                <p className="text-xs text-center text-white font-semibold bg-black/50 px-2 py-1 rounded">
                  {getEffectName(effect)}
                </p>
              </div>
            </button>
          ))}
        </div>
      )}

      {/* Text Effects Grid */}
      {activeTab === 'text' && (
        <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-3 gap-4">
          {textEffects.map((effect) => (
            <button
              key={effect}
              onClick={() => onSelectTextEffect?.(effect)}
              className="group relative bg-zinc-800 rounded-lg p-6 hover:bg-zinc-700 transition-colors border border-zinc-700 hover:border-pink-500"
            >
              <div className="text-lg font-bold">
                <TextEffects 
                  text={currentUsername} 
                  effect={effect}
                  className="text-white"
                />
              </div>
              <p className="text-xs text-zinc-400 mt-2 text-left">
                {getEffectName(effect)}
              </p>
            </button>
          ))}
        </div>
      )}

      {/* Effect Counts */}
      <div className="mt-6 pt-6 border-t border-zinc-700">
        <div className="flex flex-wrap gap-4 text-sm text-zinc-400">
          <div>
            <span className="text-blue-400 font-bold">{avatarEffects.length}</span> Avatar Effects
          </div>
          <div>
            <span className="text-purple-400 font-bold">{profileEffects.length}</span> Profile Effects
          </div>
          <div>
            <span className="text-pink-400 font-bold">{textEffects.length}</span> Text Effects
          </div>
          <div className="ml-auto">
            <span className="text-green-400 font-bold">
              {avatarEffects.length + profileEffects.length + textEffects.length}
            </span>{' '}
            Total Effects
          </div>
        </div>
      </div>
    </div>
  );
}
