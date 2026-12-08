export const EspressoGoldTheme = {
  colors: {
    canvasBase: '#171311',
    cardSurface: '#241E1A',
    cardSurfaceElevated: '#2D2520',
    glassPill: 'rgba(28, 23, 20, 0.72)',
    glassPillBorder: 'rgba(255, 248, 238, 0.14)',
    hairline: 'rgba(247, 238, 226, 0.10)',

    creamPrimary: '#FBF6EF',
    creamSecondary: '#D8CFC4',
    creamMuted: '#9E9387',

    verifiedBlue: '#2D8CFF',
    goldLight: '#FFF0B8',
    goldMid: '#E6B84C',
    goldRich: '#B8841E',
    goldDark: '#69470A',
    goldGlow: 'rgba(230, 184, 76, 0.35)',

    badgeDarkBg: 'rgba(20, 16, 13, 0.68)',
    badgeText: '#FBF6EF',
    success: '#34C759',
    danger: '#FF453A',
  },
  radii: {
    card: 16,
    buttonSm: 10,
    pill: 999,
    avatar: 999,
  },
  spacing: {
    xs: 6,
    sm: 10,
    md: 14,
    lg: 18,
    xl: 24,
  },
} as const;

export const COVER_PRESETS = [
  {
    id: 'santorini',
    label: 'Santorini Sunlit',
    uri: 'https://images.unsplash.com/photo-1570077188670-e3a8d69ac5ff?auto=format&fit=crop&w=1080&q=85',
  },
  {
    id: 'amalfi',
    label: 'Amalfi Coast',
    uri: 'https://images.unsplash.com/photo-1533105079780-92b9be482077?auto=format&fit=crop&w=1080&q=85',
  },
  {
    id: 'paris',
    label: 'Golden Terrace',
    uri: 'https://images.unsplash.com/photo-1502602898657-3e91760cbb34?auto=format&fit=crop&w=1080&q=85',
  },
];

export const AVATAR_PRESETS = [
  {
    id: 'maya-1',
    label: 'Studio Portrait',
    uri: 'https://images.unsplash.com/photo-1534528741775-53994a69daeb?auto=format&fit=crop&w=512&q=85',
  },
  {
    id: 'maya-2',
    label: 'Coast Editorial',
    uri: 'https://images.unsplash.com/photo-1524504388940-b1c1722653e1?auto=format&fit=crop&w=512&q=85',
  },
];
