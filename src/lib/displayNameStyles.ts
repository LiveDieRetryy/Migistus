// Display Name Styling System (Migistus/Admin Only)

export type DisplayNameFont = 'gg-sans' | 'tempo' | 'sakura' | 'jellybean' | 'modern' | 'medieval' | '8-bit' | 'vampyre';
export type DisplayNameEffect = 'solid' | 'gradient' | 'neon' | 'toon' | 'pop';

// Animated Text Effects (imports from TextEffects component)
export type TextEffectType = 
  | 'none' 
  | 'typewriter' 
  | 'glitch' 
  | 'shimmer' 
  | 'wave' 
  | 'fire' 
  | 'neon-animated'
  | 'gradient-animated'
  | 'sparkle' 
  | 'bounce' 
  | 'rainbow';

export const displayNameFonts = [
  { id: 'gg-sans', name: 'Classic', class: 'font-gg-sans' },
  { id: 'tempo', name: 'Impact', class: 'font-tempo' },
  { id: 'sakura', name: 'Elegant', class: 'font-sakura' },
  { id: 'jellybean', name: 'Bubble', class: 'font-jellybean' },
  { id: 'modern', name: 'Sleek', class: 'font-modern' },
  { id: 'medieval', name: 'Gothic', class: 'font-medieval' },
  { id: '8-bit', name: 'Pixel', class: 'font-8-bit' },
  { id: 'vampyre', name: 'Horror', class: 'font-vampyre' },
] as const;

export const displayNameEffects = [
  { id: 'solid', name: 'Solid', class: '', needsSecondColor: false },
  { id: 'gradient', name: 'Gradient', class: 'bg-gradient-to-r bg-clip-text text-transparent', needsSecondColor: true },
  { id: 'neon', name: 'Neon', class: '', needsSecondColor: true },
  { id: 'toon', name: 'Toon', class: '', needsSecondColor: true },
  { id: 'pop', name: 'Pop', class: '', needsSecondColor: true },
] as const;

export const textEffects = [
  { id: 'none', name: 'None', description: 'No animation' },
  { id: 'typewriter', name: 'Typewriter', description: 'Types out character by character' },
  { id: 'glitch', name: 'Glitch', description: 'Cyberpunk glitch effect on hover' },
  { id: 'shimmer', name: 'Shimmer', description: 'Shimmering light sweep' },
  { id: 'wave', name: 'Wave', description: 'Letters wave up and down' },
  { id: 'fire', name: 'Fire', description: 'Fiery gradient with glow' },
  { id: 'neon-animated', name: 'Neon Glow', description: 'Animated neon flickering' },
  { id: 'gradient-animated', name: 'Color Shift', description: 'Animated gradient shift' },
  { id: 'sparkle', name: 'Sparkle', description: 'Sparkling stars effect' },
  { id: 'bounce', name: 'Bounce', description: 'Letters bounce continuously' },
  { id: 'rainbow', name: 'Rainbow', description: 'Rainbow gradient animation' },
] as const;

export const displayNameColors = [
  // Reds
  '#EF4444', // Red
  '#F87171', // Light Red
  '#DC2626', // Dark Red
  '#FB7185', // Rose
  
  // Oranges & Yellows
  '#F97316', // Orange
  '#FB923C', // Light Orange
  '#FBBF24', // Amber
  '#FDE047', // Yellow
  
  // Greens
  '#84CC16', // Lime
  '#A3E635', // Light Lime
  '#22C55E', // Green
  '#34D399', // Emerald
  '#10B981', // Teal Green
  
  // Cyans & Blues
  '#06B6D4', // Cyan
  '#22D3EE', // Light Cyan
  '#3B82F6', // Blue
  '#60A5FA', // Light Blue
  '#2563EB', // Dark Blue
  
  // Purples & Pinks
  '#8B5CF6', // Purple
  '#A78BFA', // Light Purple
  '#C084FC', // Violet
  '#EC4899', // Pink
  '#F472B6', // Light Pink
  
  // Neutrals
  '#FFFFFF', // White
  '#D4D4D8', // Light Gray
  '#A1A1AA', // Gray
  '#71717A', // Dark Gray
  '#3F3F46', // Darker Gray
  '#000000', // Black

] as const;

export function canAccessDisplayNameStyling(tier?: string): boolean {
  if (!tier) return false;
  return tier.toLowerCase() === 'migistus' || tier.toLowerCase() === 'administrator';
}

export function needsSecondaryColor(effect: DisplayNameEffect): boolean {
  return displayNameEffects.find(e => e.id === effect)?.needsSecondColor || false;
}

export function getDisplayNameClasses(
  font: DisplayNameFont,
  effect: DisplayNameEffect,
  color: string
): string {
  const fontClass = displayNameFonts.find(f => f.id === font)?.class || '';
  const effectClass = displayNameEffects.find(e => e.id === effect)?.class || '';
  
  if (effect === 'gradient') {
    return `${fontClass} ${effectClass}`;
  }
  
  return fontClass;
}

export function getDisplayNameStyle(color: string, effect: DisplayNameEffect, secondaryColor?: string): React.CSSProperties {
  const color2 = secondaryColor || color;
  
  if (effect === 'gradient') {
    return {
      backgroundImage: `linear-gradient(to right, ${color}, ${color2})`,
    };
  }
  
  if (effect === 'neon') {
    return {
      color: color,
      textShadow: `
        0 0 5px ${color2}, 
        1px 1px 8px ${color2}, 
        -1px -1px 8px ${color2}, 
        0 0 12px ${color2}, 
        2px 2px 15px ${color2}, 
        -2px -2px 15px ${color2},
        0 0 20px ${color2},
        1px -1px 25px ${color2},
        -1px 1px 25px ${color2}
      `.replace(/\s+/g, ' ').trim(),
    };
  }
  
  if (effect === 'toon') {
    return {
      color: color,
      textShadow: `-2px -2px 0 ${color2}, 2px -2px 0 ${color2}, -2px 2px 0 ${color2}, 2px 2px 0 ${color2}, -3px 3px 0 ${color2}`,
      WebkitTextStroke: `1px ${color2}`,
    };
  }
  
  if (effect === 'pop') {
    return {
      color: color,
      textShadow: `3px 3px 0 ${color2}, 6px 6px 8px rgba(0,0,0,0.4)`,
    };
  }
  
  return { color };
}
