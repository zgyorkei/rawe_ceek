import fs from 'node:fs';
import path from 'node:path';
import { createElement } from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { describe, expect, it } from 'vitest';
import { PhotoCredit } from '../src/components/cal/PhotoCredit';
import { CIRCUIT_ART, allCredits, creditParts, webAddress } from '../src/lib/circuitArt';
import { POP_GAP, POP_MARGIN, POP_WIDTH, placePopover, type Box } from '../src/lib/popPlace';
import type { Round } from '../src/lib/raceData';

// RW.VIEWS.PHOTO-CREDITS.MAKE: the photo credit as a small info mark (the user's pick A on
// docs/proposals/photo-credits/a-info-mark.html: beside the day number in a month cell; on the list banner and the
// weekend card a short line, the full credit on a tap). There is no DOM library here, so the credit's parts, the
// popover's place, the closed markup, the wiring and the style rules are checked here; the opening, the closing and
// the sizes in a real browser are checked by docs/parity/credit-check.mjs (its results are in docs/parity/credit/).

const ROOT = path.resolve(import.meta.dirname, '..');
const read = (p: string) => fs.readFileSync(path.join(ROOT, p), 'utf8');
const round = (circuitKey: string, city: string) => ({ circuitKey, city }) as unknown as Round;

describe('the credit a picture shows', () => {
  const pictures = allCredits().pictures;

  it('has the author, the licence, the file and the change for every one of the 19 pictures', () => {
    expect(pictures).toHaveLength(19);
    for (const { key, picture } of pictures) {
      const c = creditParts(picture);
      expect(c.title, key).toBe(picture.title);
      expect(c.author, key).toBeTruthy();
      expect(c.short, key).toBe(`Photo: ${picture.author}, ${picture.licence}`);
      expect(c.page, key).toMatch(/^https:\/\/commons\.wikimedia\.org\/wiki\/File:/);
      expect(c.via, key).toMatch(/^Via Wikimedia Commons; .*faded.*\.$/);
      // a licence link is a web address, or none (public domain)
      expect(c.licenceUrl === null || /^https?:\/\//.test(c.licenceUrl), key).toBe(true);
    }
  });

  it('links the licence of every picture that has a licence page, and only Albert Park (public domain) has none', () => {
    const without = pictures.filter(({ picture }) => creditParts(picture).licenceUrl === null).map((p) => p.key);
    expect(without).toEqual(['albert_park']);
    expect(CIRCUIT_ART.albert_park.picture?.licence).toBe('Public domain');
  });

  it('gives CC0 and public domain pictures the same credit as the others', () => {
    for (const k of ['miami', 'monaco', 'odaiba', 'albert_park']) {
      const c = creditParts(CIRCUIT_ART[k].picture!);
      expect(c.short, k).toMatch(/^Photo: .+, (CC0|Public domain)$/);
      expect(c.page, k).not.toBeNull();
    }
  });

  it('links only to a web address', () => {
    expect(webAddress('https://commons.wikimedia.org/wiki/File:A.jpg')).toBe('https://commons.wikimedia.org/wiki/File:A.jpg');
    expect(webAddress('http://creativecommons.org/publicdomain/zero/1.0/deed.en')).toMatch(/^http:/);
    for (const bad of [null, '', 'javascript:alert(1)', 'data:text/html,x', '//evil.example/x', 'https://a b', '/relative']) expect(webAddress(bad), String(bad)).toBeNull();
  });
});

describe('where the popover sits', () => {
  const frame: Box = { left: 100, top: 50, right: 1100, bottom: 850 };
  const phone: Box = { left: 0, top: 0, right: 390, bottom: 844 };
  const at = (left: number, top: number, w = 24, h = 24): Box => ({ left, top, right: left + w, bottom: top + h });

  it('is under the button, its right edge at the button\'s, on a wide window', () => {
    const a = at(500, 200);
    const s = placePopover(a, frame, at(400, 190, 140, 100), 90, false);
    expect(s.width).toBe(POP_WIDTH);
    expect(s.left + frame.left + s.width).toBe(a.right);
    expect(s.top + frame.top).toBe(a.bottom + POP_GAP);
  });

  it('stays inside the frame, at either edge', () => {
    const l = placePopover(at(105, 200), frame, at(100, 190, 140, 100), 90, false);
    expect(l.left).toBe(POP_MARGIN);
    const r = placePopover(at(1090, 200), frame, at(1000, 190, 100, 100), 90, false);
    expect(r.left + r.width + frame.left).toBeLessThanOrEqual(frame.right - POP_MARGIN);
  });

  it('flips above the button where there is no room under it, and clamps where there is room neither way', () => {
    const a = at(500, 800);
    const flip = placePopover(a, frame, at(400, 790, 140, 60), 90, false);
    expect(flip.top + frame.top + 90).toBe(a.top - POP_GAP);
    const tight = placePopover(at(500, 60), { ...frame, bottom: 150 }, at(400, 55, 140, 60), 200, false);
    expect(tight.top).toBeGreaterThanOrEqual(POP_MARGIN);
  });

  it('is as wide as the card on a phone, and never wider than the frame', () => {
    const card = at(8, 300, 374, 220);
    const s = placePopover(at(340, 306, 40, 40), phone, card, 110, true);
    expect(s).toMatchObject({ left: 8, width: 374 });
    const tiny = placePopover(at(100, 100), at(0, 0, 200, 600), at(0, 90, 200, 100), 80, false);
    expect(tiny.width).toBe(200 - 2 * POP_MARGIN);
    expect(tiny.left).toBe(POP_MARGIN);
  });
});

describe('the mark and the line, closed', () => {
  it('is one real button with a name, closed, and no popover until it is tapped', () => {
    const html = renderToStaticMarkup(createElement(PhotoCredit, { round: round('suzuka', 'Suzuka'), variant: 'mark' }));
    expect(html).toMatch(/^<button type="button" class="pc mark"/);
    expect(html).toContain('aria-label="Photo credit, Suzuka"');
    expect(html).toContain('aria-haspopup="dialog"');
    expect(html).toContain('aria-expanded="false"');
    expect(html).not.toContain('aria-controls');
    expect(html).not.toContain('pcp');
    // the "i" is decoration for a reader; the button's name says what it is
    expect(html).toContain('<i class="pci" aria-hidden="true">i</i>');
    expect(html).not.toContain('Wata0929');
  });

  it('shows the short line, "Photo: author, licence", on the list and the weekend card', () => {
    const html = renderToStaticMarkup(createElement(PhotoCredit, { round: round('suzuka', 'Suzuka'), variant: 'line' }));
    expect(html).toContain('class="pc line"');
    expect(html).toContain('<span class="pcs">Photo: Wata0929, CC BY-SA 4.0</span>');
    expect(html).toContain('aria-label="Photo: Wata0929, CC BY-SA 4.0, show the full credit"');
  });

  it('shows a public domain picture and a non-Latin author as they are, and nothing for a circuit without a picture', () => {
    const line = (key: string, city: string) => renderToStaticMarkup(createElement(PhotoCredit, { round: round(key, city), variant: 'line' }));
    expect(line('albert_park', 'Melbourne')).toContain('<span class="pcs">Photo: Donaldytong, Public domain</span>');
    expect(line('odaiba', 'Tokyo')).toContain('<span class="pcs">Photo: 先従隗始, CC0</span>');
    expect(line('hungaroring', 'Budapest')).toBe('');
    expect(line('nowhere', 'Nowhere')).toBe('');
    expect(renderToStaticMarkup(createElement(PhotoCredit, { round: round('hungaroring', 'Budapest'), variant: 'mark' }))).toBe('');
  });
});

describe('where the credit is wired in', () => {
  it('puts the mark beside the day number, outside the day\'s button (a button cannot hold one)', () => {
    const src = read('src/components/cal/Month.tsx');
    const hd = /<button type="button" className=\{`hd[^`]*`\}[\s\S]*?<\/button>/.exec(src)?.[0] ?? '';
    expect(hd).toContain('className="dn"');
    expect(hd).not.toContain('PhotoCredit');
    expect(src).toMatch(/<\/button>\s*\n\s*\{credit && <PhotoCredit round=\{lead\.round\} variant="mark" \/>\}/);
    // a cell with a mark keeps room for it
    expect(src).toContain("`hd${credit ? ' cr' : ''}`");
  });

  it('puts the short line on the list banner and the weekend card header, inside the banner', () => {
    const list = read('src/components/cal/ListView.tsx');
    expect(list).toMatch(/<div className="lt">[\s\S]*<PhotoCredit round=\{lead\.round\} variant="line" \/>\s*<\/div>\s*<\/div>/);
    const week = read('src/components/cal/WeekendView.tsx');
    expect(week).toMatch(/<header className="wh">[\s\S]*<PhotoCredit round=\{lead\.round\} variant="line" \/>\s*<\/header>/);
  });

  it('keeps the credit on the day sheet and on About, where it already was', () => {
    expect(read('src/components/cal/DaySheet.tsx')).toContain('pictureCredit(art.picture)');
    expect(read('src/pages/About.tsx')).toContain('credits.pictures.map');
  });

  it('opens a link to another site in a new browser tab, through ExternalLink', () => {
    const src = read('src/components/cal/PhotoCredit.tsx');
    expect(src).toContain("import ExternalLink from '../ExternalLink'");
    expect(src).not.toMatch(/<a\s/);
    expect(read('src/components/ExternalLink.tsx')).toMatch(/target="_blank" rel="noopener noreferrer"/);
  });

  it('closes on Escape, a tap outside, a scroll and a resize, and gives the focus back to the button', () => {
    const src = read('src/components/cal/PhotoCredit.tsx');
    for (const needle of ["e.key === 'Escape'", "'pointerdown'", "'scroll'", "'resize'", 'btn.current?.focus()', 'aria-expanded={open}']) expect(src, needle).toContain(needle);
  });
});

describe('the style of the credit', () => {
  const css = read('src/calendar.css');
  const rule = (selector: string) => {
    const start = css.indexOf(`${selector} {`);
    expect(start, selector).toBeGreaterThanOrEqual(0);
    return css.slice(start, css.indexOf('}', start));
  };
  const px = (body: string, prop: string) => Number(new RegExp(`(?:^|[;{ ])${prop}:\\s*(\\d+)px`).exec(body)?.[1]);

  it('does not reuse the day sheet\'s classes, and sits under the sheets', () => {
    expect(css).not.toMatch(/\.rw \.pcp[^{]*\.pop\b/);
    const z = (s: string) => Number(/z-index:\s*(\d+)/.exec(rule(s))?.[1]);
    expect(z('.rw .pcp')).toBeLessThan(z('.rw .pop-layer'));
    expect(z('.rw .pcp')).toBeGreaterThan(z('.rw .bar'));
  });

  it('is at least 24 px to tap on a wide window and 40 px on the phone\'s day card', () => {
    const mark = rule('.rw .pc.mark');
    expect(px(mark, 'width')).toBeGreaterThanOrEqual(24);
    expect(px(mark, 'height')).toBeGreaterThanOrEqual(24);
    const card = rule('.rw .cell.ev.card > .pc.mark');
    expect(px(card, 'width')).toBeGreaterThanOrEqual(40);
    expect(px(card, 'height')).toBeGreaterThanOrEqual(40);
    // the short line: its box is 28 px, the ::after reaches 6 px more each way (40 px), on a phone 32 and 4 (40 px)
    expect(px(rule('.rw .pc.line'), 'min-height') + 12).toBeGreaterThanOrEqual(40);
    expect(px(rule('.rw[data-mode="narrow"] .pc.line'), 'min-height') + 8).toBeGreaterThanOrEqual(40);
    // a card makes room for the mark in its corner; a month cell keeps it in the corner beside the flag row, and the
    // place and the date (RW.PLACE-NAME.UNDER-FLAG: flag, place, date, one under the other) stand clear of it, which
    // the parity check measures (docs/parity/credit-check.mjs)
    expect(px(rule('.rw .cell.card .hd.cr'), 'padding-right')).toBeGreaterThanOrEqual(40);
    expect(rule('.rw .hd')).toContain('flex-direction: column');
  });
});
