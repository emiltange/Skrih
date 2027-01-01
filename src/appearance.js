export const APPEARANCE_STORAGE = {
  theme: 'herd-theme',
  scheme: 'skrih-color-scheme',
  motion: 'skrih-motion',
};

export const DEFAULT_THEME = 'system';
export const DEFAULT_SCHEME = 'skrih';
export const DEFAULT_MOTION = 'expressive';

export const COLOR_SCHEMES = [
  {
    id: 'skrih',
    label: 'Original',
    description: 'Cream paper, warm charcoal & terracotta orange',
    swatchLight: '#f3f2ee',
    swatchAccent: '#e0812b',
    themeColorLight: '#e0812b',
    themeColorDark: '#141311',
  },
  {
    id: 'blue',
    label: 'Google Blue',
    description: 'Material 3 alabaster, graphite & Google Blue',
    swatchLight: '#f0f4f9',
    swatchAccent: '#1a73e8',
    themeColorLight: '#1a73e8',
    themeColorDark: '#111318',
  },
  {
    id: 'sage',
    label: 'Sage Meadow',
    description: 'Botanical mist, deep pine & forest sage',
    swatchLight: '#eff4ef',
    swatchAccent: '#2e6b4e',
    themeColorLight: '#2e6b4e',
    themeColorDark: '#111612',
  },
  {
    id: 'lavender',
    label: 'Dusk Lavender',
    description: 'Expressive pearl-lilac, midnight plum & violet',
    swatchLight: '#f4f0f8',
    swatchAccent: '#6750a4',
    themeColorLight: '#6750a4',
    themeColorDark: '#141218',
  },
  {
    id: 'nordic',
    label: 'Nordic Ink',
    description: 'Editorial slate paper, obsidian & steel blue',
    swatchLight: '#f0f2f4',
    swatchAccent: '#324a5e',
    themeColorLight: '#324a5e',
    themeColorDark: '#111418',
  },
];

export const MOTION_MODES = [
  { id: 'expressive', label: 'Expressive' },
  { id: 'standard', label: 'Standard' },
];

const THEME_IDS = new Set(['system', 'light', 'dark']);
const SCHEME_IDS = new Set(COLOR_SCHEMES.map(item => item.id));
const MOTION_IDS = new Set(MOTION_MODES.map(item => item.id));

export function normalizeTheme(value) {
  return THEME_IDS.has(value) ? value : DEFAULT_THEME;
}

export function normalizeColorScheme(value) {
  return SCHEME_IDS.has(value) ? value : DEFAULT_SCHEME;
}

export function normalizeMotion(value) {
  return MOTION_IDS.has(value) ? value : DEFAULT_MOTION;
}

export function resolveTheme(preference, prefersDark = false) {
  const normalized = normalizeTheme(preference);
  if (normalized === 'light' || normalized === 'dark') return normalized;
  return prefersDark ? 'dark' : 'light';
}

export function applyAppearance(root, { themePreference, scheme, motion, prefersDark = false, themeColorMeta = null } = {}) {
  const resolvedTheme = resolveTheme(themePreference, prefersDark);
  const resolvedScheme = normalizeColorScheme(scheme);
  const resolvedMotion = normalizeMotion(motion);
  root.dataset.theme = resolvedTheme;
  root.dataset.scheme = resolvedScheme;
  root.dataset.motion = resolvedMotion;
  if (themeColorMeta) {
    const entry = COLOR_SCHEMES.find(item => item.id === resolvedScheme) || COLOR_SCHEMES[0];
    themeColorMeta.content = resolvedTheme === 'dark' ? entry.themeColorDark : entry.themeColorLight;
  }
  return { theme: resolvedTheme, scheme: resolvedScheme, motion: resolvedMotion };
}
