import { join } from 'node:path';
import { readFileSync } from 'node:fs';

/** The pre-React canvas is painted by an inline bootstrap in `index.html`, which
 *  no bundle imports, so the only way to hold it to the resolved palette is to
 *  run the script the document actually ships. */
const bootstrap = (() => {
  const html = readFileSync(join(__dirname, '..', '..', 'index.html'), 'utf8');
  const script = [...html.matchAll(/<script>([\s\S]*?)<\/script>/g)]
    .map(([, body]) => body)
    .find((body) => body.includes('#loading-container'));

  if (!script) {
    throw new Error('index.html no longer carries a #loading-container bootstrap');
  }

  return script;
})();

const canvasFor = (stored: string | null, matching: string[]): string | undefined => {
  document.documentElement.classList.remove('dark', 'light');
  window.localStorage.clear();
  if (stored !== null) {
    window.localStorage.setItem('color-theme', stored);
  }
  window.matchMedia = ((query: string) =>
    ({ matches: matching.includes(query) }) as MediaQueryList) as typeof window.matchMedia;
  document.head.querySelectorAll('style').forEach((node) => node.remove());

  new Function(bootstrap)();

  return document.head
    .querySelector('style')
    ?.innerHTML.match(/background-color:\s*([^;\s]+)/)?.[1];
};

const DARK_SCHEME = '(prefers-color-scheme: dark)';
const MORE_CONTRAST = '(prefers-contrast: more)';
const CUSTOM_CONTRAST = '(prefers-contrast: custom)';
const FORCED_COLORS = '(forced-colors: active)';

describe('loading canvas', () => {
  it.each([
    ['dark', [], 'dark'],
    ['light', [DARK_SCHEME], 'light'],
    ['system', [DARK_SCHEME], 'dark'],
    ['system', [], 'light'],
    [null, [DARK_SCHEME], 'dark'],
  ] as const)(
    'aplica a classe do tema antes da primeira pintura (%s, %j)',
    (stored, media, mode) => {
      canvasFor(stored, [...media]);
      const classes = document.documentElement.classList;
      expect(classes.contains('dark')).toBe(mode === 'dark');
      expect(classes.contains('light')).toBe(mode === 'light');
    },
  );

  it.each([
    ['high-contrast-dark', [], '#000000'],
    ['high-contrast-light', [], '#ffffff'],
    ['dark', [], 'rgb(var(--surface-canvas))'],
    ['light', [], 'rgb(var(--surface-canvas))'],
  ])('paints the stored %s mode', (stored, matching, expected) => {
    expect(canvasFor(stored, matching as string[])).toBe(expected);
  });

  /** The mismatch this guards: `system` plus `prefers-contrast: more` resolves to
   *  the pure-black palette, so the standard-dark canvas would flash behind it
   *  for the whole application load. */
  it('follows both OS preferences under system', () => {
    expect(canvasFor('system', [DARK_SCHEME, MORE_CONTRAST])).toBe('#000000');
    expect(canvasFor('system', [DARK_SCHEME])).toBe('rgb(var(--surface-canvas))');
    expect(canvasFor('system', [MORE_CONTRAST])).toBe('#ffffff');
    expect(canvasFor('system', [])).toBe('rgb(var(--surface-canvas))');
  });

  /** A Windows Contrast Theme reports `forced-colors: active` with
   *  `prefers-contrast: custom`, never `more`, so keying the canvas off `more`
   *  alone flashes rgb(var(--surface-canvas)) on the platform the theme README names. */
  it('treats a forced-colors palette as a contrast request', () => {
    expect(canvasFor('system', [DARK_SCHEME, CUSTOM_CONTRAST, FORCED_COLORS])).toBe('#000000');
    expect(canvasFor('system', [DARK_SCHEME, FORCED_COLORS])).toBe('#000000');
  });

  /** An unset or unrecognised value is what `getInitialTheme` resolves as
   *  `system`, so the canvas has to resolve it the same way. */
  it('treats an unset or unknown mode as system', () => {
    expect(canvasFor(null, [DARK_SCHEME])).toBe('rgb(var(--surface-canvas))');
    expect(canvasFor(null, [DARK_SCHEME, MORE_CONTRAST])).toBe('#000000');
    expect(canvasFor('sepia', [DARK_SCHEME, MORE_CONTRAST])).toBe('#000000');
  });
});
