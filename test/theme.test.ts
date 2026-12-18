import fs from 'node:fs';
import path from 'node:path';
import vm from 'node:vm';
import { createElement } from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { fitBox, pathBox } from '../scripts/circuit-art.mjs';
import { TrackBg } from '../src/components/cal/Bits';
import { CIRCUIT_ART } from '../src/lib/circuitArt';
import { PREFS_KEY, parsePrefs, prefsStore } from '../src/lib/prefs';
import type { Round } from '../src/lib/raceData';
import { SERIES } from '../src/lib/series';
import { LIGHT_QUERY, THEME_BAR, applyTheme, followTheme, parseThemeChoice, resolveTheme, type ThemeChoice } from '../src/lib/theme';

// RW.THEME.LIGHT.MAKE: the light theme D "Overcast", following the system with a System/Light/Dark switch, and the
// track outlines centred in their tiles (the user's picks on RW.THEME.LIGHT.DESIGN, 12 Dec 2026).

const ROOT = path.resolve(import.meta.dirname, '..');
const read = (p: string) => fs.readFileSync(path.join(ROOT, p), 'utf8');

/** A page stand-in: <html>'s dataset and the theme-color meta. */
function fakeDoc(bar: string | null = THEME_BAR.dark) {
  const meta = bar === null ? null : { content: bar, getAttribute: () => meta!.content, setAttribute: (_: string, v: string) => (meta!.content = v) };
  const doc = { documentElement: { dataset: {} as Record<string, string> }, querySelector: () => meta };
  return { doc: doc as unknown as Document, root: doc.documentElement, meta };
}

/** The system's light setting, changeable like a real media query. */
function fakeSystem(light: boolean) {
  const listeners = new Set<() => void>();
  const mq = {
    matches: light,
    addEventListener: (_: string, l: () => void) => listeners.add(l),
    removeEventListener: (_: string, l: () => void) => listeners.delete(l),
  };
  const set = (v: boolean) => {
    mq.matches = v;
    for (const l of listeners) l();
  };
  const queries: string[] = [];
  const matchMedia = (q: string) => {
    queries.push(q);
    return mq as unknown as MediaQueryList;
  };
  return { matchMedia, set, listeners, queries };
}

/** A choice store stand-in. */
function fakeChoice(start: ThemeChoice) {
  let choice = start;
  const listeners = new Set<() => void>();
  return {
    now: () => choice,
    subscribe: (l: () => void) => {
      listeners.add(l);
      return () => listeners.delete(l);
    },
    set: (c: ThemeChoice) => {
      choice = c;
      for (const l of listeners) l();
    },
    listeners,
  };
}

describe('the theme choice', () => {
  it('is System unless Light or Dark was stored, and System gives the system\'s theme, dark without a light setting', () => {
    expect(parseThemeChoice(undefined)).toBe('system');
    expect(parseThemeChoice('sepia')).toBe('system');
    expect(parseThemeChoice('light')).toBe('light');
    expect(resolveTheme('system', true)).toBe('light');
    expect(resolveTheme('system', false)).toBe('dark');
    expect(resolveTheme('light', false)).toBe('light');
    expect(resolveTheme('dark', true)).toBe('dark');
    expect(LIGHT_QUERY).toBe('(prefers-color-scheme: light)');
  });

  it('follows the system live while System, keeps an override, and stops when told', () => {
    const { doc, root, meta } = fakeDoc();
    const system = fakeSystem(false);
    const choice = fakeChoice('system');
    const stop = followTheme({ matchMedia: system.matchMedia, document: doc }, choice);
    expect(system.queries).toEqual([LIGHT_QUERY]);
    expect(root.dataset.theme).toBe('dark');
    system.set(true);
    expect(root.dataset.theme).toBe('light');
    expect(meta?.content).toBe(THEME_BAR.light);

    choice.set('dark');
    expect(root.dataset.theme).toBe('dark');
    system.set(false);
    system.set(true);
    expect(root.dataset.theme).toBe('dark');

    choice.set('system');
    expect(root.dataset.theme).toBe('light');
    expect(meta?.content).toBe(THEME_BAR.light);

    stop();
    expect(system.listeners.size).toBe(0);
    expect(choice.listeners.size).toBe(0);
    system.set(false);
    expect(root.dataset.theme).toBe('light');
  });

  it('puts the theme on a page with no theme-color meta too', () => {
    const { doc, root } = fakeDoc(null);
    applyTheme(doc, 'light');
    expect(root.dataset.theme).toBe('light');
  });
});

describe('the stored choice', () => {
  afterEach(() => {
    vi.unstubAllGlobals();
  });

  it('is kept with the other per-device choices (localStorage, rw.prefs.v1) and read back', () => {
    const store = new Map<string, string>();
    vi.stubGlobal('localStorage', { getItem: (k: string) => store.get(k) ?? null, setItem: (k: string, v: string) => store.set(k, v) });
    prefsStore.set({ theme: 'light' });
    expect(PREFS_KEY).toBe('rw.prefs.v1');
    const raw = store.get(PREFS_KEY) ?? null;
    expect((JSON.parse(raw ?? '{}') as { theme?: unknown }).theme).toBe('light');
    expect(parsePrefs(raw).theme).toBe('light');
    expect(parsePrefs(JSON.stringify({ theme: 'neon' })).theme).toBe('system');
    expect(parsePrefs(null).theme).toBe('system');
    prefsStore.set({ theme: 'system' });
  });
});

describe('the theme before the first paint (index.html)', () => {
  const html = read('index.html');
  const boot = /<script>([\s\S]*?)<\/script>/.exec(html)?.[1] ?? '';

  /** The page's data-theme after the head script ran, with `stored` in rw.prefs.v1 and the system light or not. */
  const run = (stored: string | null, systemLight: boolean | null) => {
    const dataset: Record<string, string> = {};
    const matchMedia = systemLight === null ? undefined : (q: string) => ({ matches: q === LIGHT_QUERY && systemLight });
    const ctx = {
      localStorage: { getItem: (k: string) => (k === PREFS_KEY ? stored : null) },
      matchMedia,
      window: { matchMedia },
      document: { documentElement: { dataset } },
    };
    vm.runInNewContext(boot, ctx);
    return dataset.theme;
  };

  it('runs in the head, before the app\'s module', () => {
    expect(boot).toContain(PREFS_KEY);
    expect(html.indexOf('<script>')).toBeLessThan(html.indexOf('</head>'));
    expect(html.indexOf('<script>')).toBeLessThan(html.indexOf('type="module"'));
  });

  it('gives the theme the app gives: the stored choice, else the system, dark without either', () => {
    for (const choice of ['system', 'light', 'dark'] as const) {
      for (const light of [true, false]) {
        expect(run(JSON.stringify({ view: 'list', theme: choice }), light), `${choice}, system light ${light}`).toBe(resolveTheme(choice, light));
      }
    }
    expect(run(null, true)).toBe('light');
    expect(run(null, false)).toBe('dark');
    expect(run('not json', true)).toBe('light');
    expect(run(JSON.stringify({ theme: 'light' }), null)).toBe('light');
    expect(run(null, null)).toBe('dark');
  });
});

// ---------- contrast: WCAG AA (4.5:1) for the text of each theme on its surfaces ----------

type Rgba = [number, number, number, number];

/** A token's colour: #rgb, #rrggbb or rgba(); null for anything else (a gradient, a var()). */
function colour(v: string): Rgba | null {
  const hex = /^#([0-9a-f]{3}|[0-9a-f]{6})$/i.exec(v);
  if (hex) {
    const h = hex[1].length === 3 ? [...hex[1]].map((c) => c + c).join('') : hex[1];
    return [0, 2, 4].map((i) => parseInt(h.slice(i, i + 2), 16)).concat(1) as Rgba;
  }
  const rgba = /^rgba?\(([^)]+)\)$/.exec(v);
  if (rgba) {
    const [r, g, b, a = 1] = rgba[1].split(',').map(Number);
    return [r, g, b, a];
  }
  return null;
}

const over = (top: Rgba, under: Rgba): Rgba => [0, 1, 2].map((i) => top[i] * top[3] + under[i] * (1 - top[3])).concat(1) as Rgba;
const mix = (a: Rgba, b: Rgba, p: number): Rgba => [0, 1, 2].map((i) => a[i] * p + b[i] * (1 - p)).concat(1) as Rgba;
const lum = (c: Rgba) => {
  const [r, g, b] = c.slice(0, 3).map((v) => {
    const s = v / 255;
    return s <= 0.04045 ? s / 12.92 : ((s + 0.055) / 1.055) ** 2.4;
  });
  return 0.2126 * r + 0.7152 * g + 0.0722 * b;
};
const ratio = (a: Rgba, b: Rgba) => {
  const [x, y] = [lum(a), lum(b)].sort((m, n) => n - m);
  return (x + 0.05) / (y + 0.05);
};

/** The `--name: value` tokens of the first rule that starts with `selector {`. */
function tokens(css: string, selector: string) {
  const start = css.indexOf(`${selector} {`);
  expect(start, selector).toBeGreaterThanOrEqual(0);
  const body = css.slice(start, css.indexOf('\n}', start));
  return Object.fromEntries([...body.matchAll(/(--[\w-]+):\s*([^;]+);/g)].map((m) => [m[1], m[2].trim()]));
}

describe('contrast in both themes', () => {
  const css = read('src/calendar.css');
  const dark = tokens(css, '.rw');
  const light = { ...dark, ...tokens(css, ':root[data-theme="light"] .rw') };
  // the text tokens; --dim is left out: it is the day numbers outside the month, incidental by WCAG 1.4.3
  const TEXT = ['--fg', '--mut', '--cy', '--am', '--gr', '--mg', '--pink', '--strong', '--fg2', '--rn', '--practice'];
  const SURFACES = ['--bg', '--pn', '--pn2', '--cell', '--cell-ev', '--row', '--chip', '--box', '--box2', '--row-hover', '--rail', '--drawer', '--sheet', '--sheet-head', '--champ', '--champ-head', '--fab', '--well'];

  for (const [name, t, page] of [['dark', dark, '#0b0f1c'], ['light', light, '#d8dde2']] as const) {
    it(`${name}: every text token reads at 4.5:1 or more on every surface`, () => {
      const base = colour(page)!;
      const fails: string[] = [];
      for (const s of SURFACES) {
        const raw = colour(t[s]);
        expect(raw, `${name} ${s} ${t[s]}`).not.toBeNull();
        // a glass surface over the page, and a row over a day's tile
        const bg = s === '--row' ? over(raw!, over(colour(t['--cell-ev'])!, base)) : over(raw!, base);
        for (const x of TEXT) {
          const fg = colour(t[x]);
          expect(fg, `${name} ${x} ${t[x]}`).not.toBeNull();
          const r = ratio(fg!, bg);
          if (r < 4.5) fails.push(`${x} on ${s}: ${r.toFixed(2)}`);
        }
        // a series code: its colour mixed toward --tone
        const tone = colour(t['--tone'])!;
        const p = parseFloat(t['--tone-p']) / 100;
        for (const series of Object.values(SERIES)) {
          const r = ratio(mix(colour(series.color)!, tone, p), bg);
          if (r < 4.5) fails.push(`${series.code} on ${s}: ${r.toFixed(2)}`);
        }
      }
      expect(fails).toEqual([]);
    });
  }

  // the photo credit's "i" while its credit is open: --cy on a 6 percent wash of --cy over its row (src/calendar.css, .pc.on .pci);
  // at 14 percent the light theme's teal read 4.2:1, under the 4.5:1 a glyph this small needs
  for (const [name, t, page] of [['dark', dark, '#0b0f1c'], ['light', light, '#d8dde2']] as const) {
    it(`${name}: the open photo credit mark reads at 4.5:1 or more`, () => {
      const row = over(colour(t['--row'])!, over(colour(t['--cell-ev'])!, colour(page)!));
      expect(css).toContain('background: color-mix(in srgb, var(--cy) 6%, var(--row))');
      expect(ratio(colour(t['--cy'])!, mix(colour(t['--cy'])!, row, 0.06))).toBeGreaterThanOrEqual(4.5);
    });
  }

  it('the pages outside the calendar: the ink and the links on the paper, in both themes', () => {
    const styles = read('src/styles.css');
    const d = tokens(styles, ':root');
    const l = { ...d, ...tokens(styles, ':root[data-theme="light"]') };
    for (const t of [d, l]) {
      for (const bg of ['--paper', '--nav-bg']) {
        expect(ratio(colour(t['--ink'])!, colour(t[bg])!)).toBeGreaterThanOrEqual(4.5);
        expect(ratio(colour(t['--accent'])!, colour(t[bg])!)).toBeGreaterThanOrEqual(4.5);
      }
    }
    expect(l['--paper']).toBe('#dfe3e7');
  });

  it('the light theme is D "Overcast": its page, teal and amber, the series colours muted', () => {
    expect(light['--bg']).toBe('#dfe3e7');
    expect(light['--cy']).toBe('#0f6a71');
    expect(light['--bar-p']).toBe('70%');
    expect(light['--car-sat']).toBe('saturate(.8)');
    expect(dark['--bar-p']).toBe('100%');
  });

  it('no rule outside the two token blocks names a colour of its own, but the series colour and the live badge', () => {
    const rules = css.replace(/\.rw \{[\s\S]*?\n\}/, '').replace(/:root\[data-theme="light"\] \.rw \{[\s\S]*?\n\}/, '').replace(/\/\*[\s\S]*?\*\//g, '');
    const left = (rules.match(/rgba?\([^)]*\)|#[0-9a-f]{3,8}\b/gi) ?? []).filter((c) => !['#888', '#fff', '#b3157e'].includes(c));
    expect(left).toEqual([]);
    expect(rules.match(/#fff\b/g)).toHaveLength(2); // the live badge's text and its square
  });
});

// ---------- the outlines: centred in their tiles, whole ----------

describe('track outlines', () => {
  it('each viewBox holds its whole line with an even margin each side, so it sits in the middle of its tile', () => {
    const off: string[] = [];
    for (const [key, art] of Object.entries(CIRCUIT_ART)) {
      const o = art.outline;
      if (!o) continue;
      const [vx, vy, vw, vh] = o.viewBox.split(' ').map(Number);
      const [x0, y0, x1, y1] = pathBox(o.d, o.transform ?? null);
      const m = [(x0 - vx) / vw, (vx + vw - x1) / vw, (y0 - vy) / vh, (vy + vh - y1) / vh].map((v) => v * 100);
      if (Math.min(...m) < 2.4 || Math.abs(m[0] - m[1]) > 1 || Math.abs(m[2] - m[3]) > 1) off.push(`${key}: ${m.map((v) => v.toFixed(1)).join(' ')}`);
    }
    expect(off).toEqual([]);
    expect(Object.values(CIRCUIT_ART).filter((a) => a.outline)).toHaveLength(36);
  });

  it('a Commons outline\'s viewBox is the one fitBox gives its line, as scripts/circuit-art.mjs writes it', () => {
    const commons = Object.entries(CIRCUIT_ART).filter(([, a]) => a.outline && !a.outline.source.startsWith('F1DB'));
    expect(commons.map(([k]) => k).sort()).toEqual(['anhembi', 'brands_hatch', 'jarama', 'le_mans', 'miami_ia', 'sanya', 'tempelhof']);
    for (const [, a] of commons) expect(a.outline!.viewBox).toBe(fitBox(a.outline!.d, a.outline!.transform ?? null));
  });

  it('pathBox reads lines, curves and arcs, relative and absolute, through a transform', () => {
    expect(pathBox('M0 0 L10 0 L10 5 Z', 'translate(5 5)')).toEqual([5, 5, 15, 10]);
    expect(pathBox('m 0 0 h 10 v 4 h -10 z', 'scale(2)')).toEqual([0, 0, 20, 8]);
    const [x0, y0, x1, y1] = pathBox('M -10 0 A 10 10 0 0 1 10 0 A 10 10 0 0 1 -10 0', null);
    expect([x0, y0, x1, y1].map((v) => Math.round(v * 10) / 10)).toEqual([-10, -10, 10, 10]);
    const [, cy0, , cy1] = pathBox('M0 0 C 0 10 10 10 10 0', null);
    expect([cy0, Math.round(cy1 * 100) / 100]).toEqual([0, 7.5]);
    expect(fitBox('M0 0 L100 0 L100 50 Z', null)).toBe('-3.2 -3.2 106.4 56.4');
  });

  it('the backdrop draws the outline contain-fit and centred (xMidYMid meet), and the style centres its box', () => {
    const round = { circuitKey: 'hungaroring' } as Round;
    const html = renderToStaticMarkup(createElement(TrackBg, { round, series: 'f1' }));
    expect(html).toMatch(/<svg class="out" viewBox="[^"]+" preserveAspectRatio="xMidYMid meet">/);
    const css = read('src/calendar.css');
    const rule = /\.rw \.bg \.out \{([^}]*)\}/.exec(css)?.[1] ?? '';
    const pct = (k: string) => Number(new RegExp(`(?:^|;)\\s*${k}:\\s*([\\d.]+)%`).exec(rule)?.[1]);
    expect(pct('left') * 2 + pct('width')).toBe(100);
    expect(pct('top') * 2 + pct('height')).toBe(100);
    // no view moves or resizes it again
    expect(css.match(/\.bg \.out\b[^{]*\{/g)).toEqual(['.bg .out {', '.bg .out path {']);
  });
});
