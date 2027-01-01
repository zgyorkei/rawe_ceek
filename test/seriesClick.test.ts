import fs from 'node:fs';
import path from 'node:path';
import { createElement } from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { MemoryRouter } from 'react-router';
import { describe, expect, it } from 'vitest';
import { SeriesMenu } from '../src/components/cal/SeriesMenu';
import { DEFAULT_PREFS } from '../src/lib/calendar';
import { SERIES_LIST } from '../src/lib/series';

// RW.MENU.SERIES-CLICK (the user, 1 Jan 2027: "in rawe ceek menu, the series can't be clicked, so enabling / disabling them doesn't
// work", and then "it click on the whole menu item, shows a disabled icon instead of the mouse pointer"). On a device without the
// feed secret (every new device) each row's calendar button is a disabled <button class="cal-add">, and it is a direct child of
// the row, like the row's own button. The row's rules were written as `.si > button`, so they matched it too: width 100% and
// min-height 54px on top of its absolute position made it cover the whole row, with the not-allowed pointer, and every click
// went to it. The rules of the row's own button must leave the calendar button out. (docs/parity/series-click.mjs is the same
// check with a real click in a real browser.)

const css = fs.readFileSync(path.resolve(import.meta.dirname, '../src/calendar.css'), 'utf8');

/** The selectors of every rule in a stylesheet (comments removed), each split at its top-level commas. */
function selectors(sheet: string): string[] {
  const out: string[] = [];
  for (const block of sheet.replace(/\/\*[\s\S]*?\*\//g, '').split('}')) {
    const head = block.split('{')[0]?.trim();
    if (!head || head.startsWith('@')) continue;
    let depth = 0;
    let start = 0;
    for (let i = 0; i <= head.length; i++) {
      const ch = head[i];
      if (ch === '(') depth++;
      else if (ch === ')') depth--;
      else if (i === head.length || (ch === ',' && depth === 0)) {
        out.push(head.slice(start, i).trim());
        start = i + 1;
      }
    }
  }
  return out;
}

/** The selectors that reach every button directly inside a series row, the calendar button included. */
const reachesCalendarButton = (sheet: string) => selectors(sheet).filter((s) => /\.si\s*>\s*button\b/.test(s) && !s.includes(':not(.cal-add)'));

describe('the rules of the series row', () => {
  it('never reach the row\'s calendar button: only the row\'s own button takes the row\'s size, padding and border', () => {
    expect(reachesCalendarButton(css)).toEqual([]);
  });

  it('still style the row\'s own button, open and folded', () => {
    const own = selectors(css).filter((s) => /\.si\s*>\s*button:not\(\.cal-add\)/.test(s));
    expect(own.length).toBeGreaterThanOrEqual(4);
    expect(own.some((s) => s.includes('[data-menu="closed"]'))).toBe(true);
    expect(own.some((s) => s.endsWith(':hover'))).toBe(true);
  });

  it('catches the rule that broke the rows (the check itself)', () => {
    const before = '.rw .si > button { width: 100%; min-height: 54px; }\n.rw .cal-add { position: absolute; width: 34px; }\n.rw .si > button:hover { background: red; }';
    expect(reachesCalendarButton(before)).toEqual(['.rw .si > button', '.rw .si > button:hover']);
    expect(reachesCalendarButton('.rw .si > button:not(.cal-add) { width: 100%; }')).toEqual([]);
  });

  it('keeps the calendar button small: 34 px, at the right end of the row, in the row\'s own stacking', () => {
    const rule = /\.rw \.cal-add \{([^}]*)\}/.exec(css)?.[1] ?? '';
    for (const part of ['position: absolute', 'right: 8px', 'width: 34px', 'height: 34px']) expect(rule).toContain(part);
    expect(css).toMatch(/\.rw \.si \{ position: relative; \}/);
  });
});

describe('the calendar button in a row of a device without the feed secret', () => {
  const html = renderToStaticMarkup(createElement(MemoryRouter, { initialEntries: ['/'] }, createElement(SeriesMenu, { prefs: DEFAULT_PREFS, id: 'rw-series' })));
  const rows = html.split('<li class="si ').slice(1);

  it('is a disabled button with the cal-add class in every row, next to the row\'s own button', () => {
    expect(rows).toHaveLength(SERIES_LIST.length);
    for (const row of rows) {
      expect(row).toMatch(/<button type="button" class="cal-add" disabled=""/);
      // the row's own button is the first child, a separate element, and the only one with aria-pressed besides the WEC class switch
      expect(row).toMatch(/^(on|off)" [^>]*><button type="button" aria-pressed="(true|false)"/);
    }
  });

  it('does not put the row\'s name or its tag into the calendar button', () => {
    for (const row of rows) {
      const add = /<button type="button" class="cal-add"[\s\S]*?<\/button>/.exec(row)?.[0] ?? '';
      expect(add).not.toContain('class="nm"');
      expect(add).not.toContain('class="tg"');
    }
  });
});
