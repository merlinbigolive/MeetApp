'use strict';

/**
 * Shared MEEi base appearance palettes.
 * Paid themes are intentionally not selectable here: they require a
 * server-verified cosmetic entitlement before they can be introduced.
 */
const LIGHT_C = Object.freeze({
  bg: '#FFFFFF',
  panel: '#FFFFFF',
  panel2: '#F4F9FD',
  text: '#172B3A',
  muted: '#718096',
  subtleText: '#526B7D',
  accentSoft: '#EAF5FF',
  accentBorder: '#9DD6F4',
  pink: '#258FEA',
  cyan: '#43B8E8',
  border: '#E5EDF4',
  success: '#22A06B',
  danger: '#D64545',
});

const DARK_C = Object.freeze({
  bg: '#0B1420',
  panel: '#121F2D',
  panel2: '#1A2A3A',
  text: '#EAF3FA',
  muted: '#9AAFC0',
  subtleText: '#B7C7D5',
  accentSoft: '#1D3548',
  accentBorder: '#315A73',
  pink: '#49A9F5',
  cyan: '#65C7EF',
  border: '#2A3D50',
  success: '#4BC58C',
  danger: '#FF7373',
});

const PROFILE_THEME_PALETTES = Object.freeze({
  white: Object.freeze({
    background: '#FFFFFF',
    panel: '#FFFFFF',
    surface: '#F4F9FD',
    text: '#172B3A',
    muted: '#718096',
    accent: '#258FEA',
    border: '#E5EDF4',
  }),
  'snake-green-dark': Object.freeze({
    background: '#06110A',
    panel: '#0B1A11',
    surface: '#14281B',
    text: '#F4FFF6',
    muted: '#B2C6B5',
    accent: '#72BD58',
    border: '#355C3C',
  }),
  purple: Object.freeze({
    background: '#13091D',
    panel: '#21112E',
    surface: '#301B40',
    text: '#FBF5FF',
    muted: '#C5B2D4',
    accent: '#C08BFF',
    border: '#684486',
  }),
  'vip-custom': Object.freeze({
    background: '#06182B',
    panel: '#0B2540',
    surface: '#123656',
    text: '#F3F9FF',
    muted: '#B6C9DC',
    accent: '#249BFF',
    border: '#2D6CA1',
  }),
});

function resolveProfileThemePalette(profileTheme = 'white') {
  return PROFILE_THEME_PALETTES[profileTheme] || PROFILE_THEME_PALETTES.white;
}

function resolvePublicUserIdColor(profileTheme = 'white') {
  if (profileTheme === 'snake-green-dark' || profileTheme === 'purple') return '#FFFFFF';
  if (profileTheme === 'vip-custom') return '#249BFF';
  return '#000000';
}

function isAppearanceMode(value) {
  return value === 'system' || value === 'light' || value === 'dark';
}

function resolveBasePalette(mode, systemColorScheme) {
  if (mode === 'dark') return DARK_C;
  if (mode === 'light') return LIGHT_C;
  return systemColorScheme === 'dark' ? DARK_C : LIGHT_C;
}

module.exports = {
  LIGHT_C,
  DARK_C,
  isAppearanceMode,
  resolveBasePalette,
  resolveProfileThemePalette,
  resolvePublicUserIdColor,
};
