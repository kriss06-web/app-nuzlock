import { NuzlockeRun } from '../types';

export interface GameThemeStyle {
  id: NuzlockeRun['theme'];
  label: string;
  logoGradient: string;
  logoShadow: string;
  accentText: string;
  cardActiveBorder: string;
  cardActiveRing: string;
  swatchClass: string;
}

export const GAME_THEMES: Record<NuzlockeRun['theme'], GameThemeStyle> = {
  'zygarde-green': {
    id: 'zygarde-green',
    label: 'Émeraude / Z',
    logoGradient: 'from-emerald-500 via-teal-600 to-lime-600',
    logoShadow: 'shadow-emerald-500/20',
    accentText: 'text-emerald-400',
    cardActiveBorder: 'border-emerald-500/60',
    cardActiveRing: 'ring-emerald-500/25',
    swatchClass: 'bg-gradient-to-br from-emerald-500 to-lime-500',
  },
  'kalos-blue': {
    id: 'kalos-blue',
    label: 'Bleu / Saphir',
    logoGradient: 'from-sky-500 via-blue-600 to-indigo-600',
    logoShadow: 'shadow-sky-500/20',
    accentText: 'text-sky-400',
    cardActiveBorder: 'border-sky-500/60',
    cardActiveRing: 'ring-sky-500/25',
    swatchClass: 'bg-gradient-to-br from-sky-500 to-indigo-500',
  },
  'dark-yveltal': {
    id: 'dark-yveltal',
    label: 'Carmin / Feu',
    logoGradient: 'from-rose-500 via-red-600 to-orange-600',
    logoShadow: 'shadow-rose-500/20',
    accentText: 'text-rose-400',
    cardActiveBorder: 'border-rose-500/60',
    cardActiveRing: 'ring-rose-500/25',
    swatchClass: 'bg-gradient-to-br from-rose-500 to-orange-500',
  },
  'fairy-xerneas': {
    id: 'fairy-xerneas',
    label: 'Violet / Fée',
    logoGradient: 'from-fuchsia-500 via-purple-600 to-pink-500',
    logoShadow: 'shadow-fuchsia-500/20',
    accentText: 'text-fuchsia-400',
    cardActiveBorder: 'border-fuchsia-500/60',
    cardActiveRing: 'ring-fuchsia-500/25',
    swatchClass: 'bg-gradient-to-br from-fuchsia-500 to-purple-500',
  },
};

export function getGameTheme(theme?: NuzlockeRun['theme']): GameThemeStyle {
  return GAME_THEMES[theme || 'zygarde-green'] || GAME_THEMES['zygarde-green'];
}
