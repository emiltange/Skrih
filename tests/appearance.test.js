import test from 'node:test';
import assert from 'node:assert/strict';
import {
  COLOR_SCHEMES,
  MOTION_MODES,
  DEFAULT_THEME,
  DEFAULT_SCHEME,
  DEFAULT_MOTION,
  normalizeTheme,
  normalizeColorScheme,
  normalizeMotion,
  resolveTheme,
  applyAppearance,
} from '../src/appearance.js';

test('defaults keep Skrih Original scheme and Expressive motion across five unique schemes', () => {
  assert.equal(DEFAULT_THEME, 'system');
  assert.equal(DEFAULT_SCHEME, 'skrih');
  assert.equal(DEFAULT_MOTION, 'expressive');
  assert.equal(COLOR_SCHEMES.length, 5);
  assert.equal(new Set(COLOR_SCHEMES.map(item => item.id)).size, 5);
  assert.equal(COLOR_SCHEMES[0].id, 'skrih');
  assert.deepEqual(MOTION_MODES.map(item => item.id), ['expressive', 'standard']);
});

test('invalid, empty, or corrupt values normalize safely to defaults', () => {
  assert.equal(normalizeTheme('light'), 'light');
  assert.equal(normalizeTheme('dark'), 'dark');
  assert.equal(normalizeTheme('sepia'), 'system');
  assert.equal(normalizeTheme(null), 'system');

  assert.equal(normalizeColorScheme('blue'), 'blue');
  assert.equal(normalizeColorScheme('sage'), 'sage');
  assert.equal(normalizeColorScheme('lavender'), 'lavender');
  assert.equal(normalizeColorScheme('nordic'), 'nordic');
  assert.equal(normalizeColorScheme('unknown'), 'skrih');
  assert.equal(normalizeColorScheme(undefined), 'skrih');

  assert.equal(normalizeMotion('standard'), 'standard');
  assert.equal(normalizeMotion('expressive'), 'expressive');
  assert.equal(normalizeMotion('bouncy'), 'expressive');
  assert.equal(normalizeMotion(''), 'expressive');
});

test('applyAppearance writes root datasets and updates theme-color meta for light and dark modes', () => {
  const root = { dataset: {} };
  const meta = { content: '' };

  assert.deepEqual(
    applyAppearance(root, { themePreference: 'light', scheme: 'blue', motion: 'standard', prefersDark: true, themeColorMeta: meta }),
    { theme: 'light', scheme: 'blue', motion: 'standard' },
  );
  assert.deepEqual(root.dataset, { theme: 'light', scheme: 'blue', motion: 'standard' });
  assert.equal(meta.content, '#1a73e8');

  assert.deepEqual(
    applyAppearance(root, { themePreference: 'system', scheme: 'invalid', motion: 'bad', prefersDark: true, themeColorMeta: meta }),
    { theme: 'dark', scheme: 'skrih', motion: 'expressive' },
  );
  assert.deepEqual(root.dataset, { theme: 'dark', scheme: 'skrih', motion: 'expressive' });
  assert.equal(meta.content, '#141311');
  assert.equal(resolveTheme('system', false), 'light');
  assert.equal(resolveTheme('system', true), 'dark');
});
