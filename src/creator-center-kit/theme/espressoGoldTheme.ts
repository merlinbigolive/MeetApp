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
  gradients: {
    goldShine: ['#F8E29C', '#D8A63E', '#9C6D16', '#E8BD56'] as const,
    shimmerBeam: [
      'rgba(255,255,255,0)',
      'rgba(255,250,224,0.82)',
      'rgba(255,255,255,0)',
    ] as const,
    heroScrim: [
      'rgba(23,19,17,0.12)',
      'rgba(23,19,17,0.45)',
      '#171311',
    ] as const,
  },
  shadows: {
    goldPill: {
      shadowColor: '#E6B84C',
      shadowOffset: { width: 0, height: 2 },
      shadowOpacity: 0.45,
      shadowRadius: 8,
      elevation: 4,
    },
  },
} as const;
