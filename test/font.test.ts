import fs from 'node:fs';
import path from 'node:path';
import { describe, expect, it } from 'vitest';

// RW.FONT.F1-LIKE.APPLY: Titillium Web (the user's pick A on RW.FONT.F1-LIKE.CHOICES) self-hosted, the one font of the
// app, times and tables included. There is no browser here, so the files, the @font-face rules, the stack and the credit
// are checked as they stand; that the browser really sets every name, label, time and table in the four faces, offline
// too, and that the accented names (México, São Paulo, the Hungarian ő and ű) come out in it is checked in a real browser
// by docs/screens/font-shots.mjs (its results and screens are in docs/screens/RW.FONT.F1-LIKE.APPLY/).

const ROOT = path.resolve(import.meta.dirname, '..');
const read = (p: string) => fs.readFileSync(path.join(ROOT, p), 'utf8');
const FONT_DIR = 'public/fonts/titillium-web';
const WEIGHTS = [400, 600, 700, 900];
const SUBSETS = ['latin', 'latin-ext'];
/** a CSS file without its comments, for the rules that must hold in the code and not in the prose */
const code = (p: string) => read(p).replace(/\/\*[\s\S]*?\*\//g, '');

describe('the font files', () => {
  it('has the four weights in a Latin and a Latin Extended woff2, and nothing else but the licence', () => {
    const want = WEIGHTS.flatMap((w) => SUBSETS.map((s) => `titillium-web-${w}-${s}.woff2`));
    expect(fs.readdirSync(path.join(ROOT, FONT_DIR)).sort()).toEqual([...want, 'OFL.txt'].sort());
  });

  it('are real woff2 files, a few tens of kilobytes each', () => {
    for (const w of WEIGHTS) {
      for (const s of SUBSETS) {
        const file = fs.readFileSync(path.join(ROOT, FONT_DIR, `titillium-web-${w}-${s}.woff2`));
        expect(file.subarray(0, 4).toString('latin1'), `${w} ${s}`).toBe('wOF2');
        expect(file.length, `${w} ${s}`).toBeGreaterThan(5_000);
        expect(file.length, `${w} ${s}`).toBeLessThan(60_000);
      }
    }
  });

  it('keeps the SIL Open Font License text, with the copyright, next to them', () => {
    const ofl = read(`${FONT_DIR}/OFL.txt`);
    expect(ofl).toContain('SIL OPEN FONT LICENSE Version 1.1');
    expect(ofl).toMatch(/Copyright \(c\) 2009-2011 by Accademia di Belle Arti di Urbino/);
  });
});

describe('the @font-face rules', () => {
  const css = read('src/fonts.css');
  const faces = css.match(/@font-face\s*\{[^}]*\}/g) ?? [];

  it('has one rule per weight and subset, each swapping, in woff2, with a unicode-range', () => {
    expect(faces).toHaveLength(WEIGHTS.length * SUBSETS.length);
    for (const w of WEIGHTS) {
      for (const s of SUBSETS) {
        const face = faces.find((f) => f.includes(`titillium-web-${w}-${s}.woff2`));
        expect(face, `${w} ${s}`).toBeDefined();
        expect(face, `${w} ${s}`).toContain('font-family: "Titillium Web"');
        expect(face, `${w} ${s}`).toContain(`font-weight: ${w}`);
        expect(face, `${w} ${s}`).toContain('font-display: swap');
        expect(face, `${w} ${s}`).toContain('format("woff2")');
        expect(face, `${w} ${s}`).toContain('unicode-range: U+');
      }
    }
  });

  it('points every url at a file that is there, from the app itself and never an outside site', () => {
    const urls = [...css.matchAll(/url\(([^)]+)\)/g)].map((m) => m[1]);
    expect(urls).toHaveLength(faces.length);
    for (const u of urls) {
      expect(u, u).toMatch(/^\/fonts\/titillium-web\/titillium-web-\d+-latin(-ext)?\.woff2$/);
      expect(fs.existsSync(path.join(ROOT, 'public', u)), u).toBe(true);
    }
    for (const p of ['src/fonts.css', 'src/styles.css', 'src/calendar.css', 'index.html']) {
      expect(read(p), p).not.toMatch(/fonts\.(googleapis|gstatic)|fontsource\.org|jsdelivr|typekit|use\.fontawesome|cdnjs|unpkg/i);
    }
  });

  it('puts the Latin Extended subset (the Hungarian ő and ű) in its own file, beyond the Latin one', () => {
    const ext = faces.find((f) => f.includes('titillium-web-400-latin-ext.woff2')) ?? '';
    const latin = faces.find((f) => f.includes('titillium-web-400-latin.woff2')) ?? '';
    // U+0150 (Ő) and U+0151 (ő), U+0170 (Ű) and U+0171 (ű) lie in U+0100-02BA; São Paulo and México lie in U+0000-00FF
    expect(ext).toContain('U+0100-02BA');
    expect(latin).toContain('U+0000-00FF');
  });

  it('is loaded by the app before its styles', () => {
    const main = read('src/main.tsx');
    expect(main).toContain("import './fonts.css'");
    expect(main.indexOf("import './fonts.css'")).toBeLessThan(main.indexOf("import './styles.css'"));
  });
});

describe('the stack', () => {
  const cal = code('src/calendar.css');
  const styles = code('src/styles.css');

  it('is one --sans stack, Titillium Web first and the old Segoe UI behind it', () => {
    expect(cal).toMatch(/--sans:\s*"Titillium Web",\s*"Segoe UI",\s*system-ui/);
    expect(cal.match(/--sans:/g)).toHaveLength(1);
  });

  it('leaves no monospace in the styles: times, dates and tables are in the same font', () => {
    for (const [p, css] of [['calendar.css', cal], ['styles.css', styles]] as const) {
      expect(css, p).not.toMatch(/ui-monospace|monospace|consolas|courier|var\(--mono\)|--mono:/i);
    }
  });

  it('lines the figures up with tabular numbers where columns must align', () => {
    expect(cal).toMatch(/font-variant-numeric:\s*tabular-nums/);
  });

  it('sets the race and place names wide: the heaviest weight with open tracking', () => {
    // the weekend card, the list banner and the day sheet: weight 900 and .07em; a month cell's day card: 900 and .05em
    const body = (selector: string) => {
      const start = cal.indexOf(`${selector} {`);
      expect(start, selector).toBeGreaterThanOrEqual(0);
      return cal.slice(start, cal.indexOf('}', start));
    };
    for (const sel of ['.rw .wh .rn', '.rw .lt > .rn', '.rw .ph .rn']) {
      expect(body(sel), sel).toMatch(/font:\s*900 /);
      expect(body(sel), sel).toContain('letter-spacing: .07em');
    }
    expect(body('.rw .cell.card .rn')).toMatch(/font-weight:\s*900/);
    expect(body('.rw .cell.card .rn')).toContain('letter-spacing: .05em');
  });
});

describe('the credit', () => {
  const about = read('src/pages/About.tsx');

  it('names the font, its licence and its copyright on the About page, and says the app is unofficial', () => {
    expect(about).toContain('Titillium Web');
    expect(about).toContain('SIL Open Font License 1.1');
    expect(about).toContain('/fonts/titillium-web/OFL.txt');
    // the source breaks the line inside the name
    expect(about).toMatch(/Accademia di\s+Belle Arti di Urbino/);
    expect(about).toMatch(/gives no right to any Formula 1 or FIA\s+mark/);
  });

  it('keeps the space after Weather: (JSX drops whitespace between text and an element on the same line)', () => {
    expect(about).toContain('Weather: <ExternalLink');
  });
});
