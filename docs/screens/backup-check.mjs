// @ts-check
// RW.BACKUP: the About page's "Your settings" in Edge, launched by Playwright itself over a pipe (never a remote
// debugging port), on a development build, at the PC window's size (1400 x 900) and a phone's (390 x 844):
// - Export settings writes one file through the save dialog (stubbed here: the dialog is the browser's own and needs a
//   person), which the app's own reader (src/lib/backup.ts, loaded through Vite) reads back whole, with no key, token
//   or credential in it; on the phone, where Chrome has no save dialog, it is a download of the same file;
// - Import settings with test/fixtures/backup/good.json shows the changes, and Apply puts them in place: the stored
//   choices (rw.prefs.v1, rw.calapp.v1) and the light theme on <html> at once, and after a reload;
// - a file that is not one (bad-value.json, unknown-key.json, not-json.json) is refused with its reason, nothing changed;
// - no page error and no console error, and no sideways scroll.
//
//   node docs/screens/backup-check.mjs [the folder of playwright-core, when this repository does not have it installed]
import fs from 'node:fs';
import path from 'node:path';
import { pathToFileURL } from 'node:url';

const ROOT = path.resolve(import.meta.dirname, '../..');
const PORT = 5298;
const BASE = `http://127.0.0.1:${PORT}`;
const OUT = path.join(ROOT, 'docs/screens/RW.BACKUP');
const FIXTURES = path.join(ROOT, 'test/fixtures/backup');
const pw = process.argv[2];
/** @type {typeof import('playwright-core')} */
const { chromium } = pw ? await import(pathToFileURL(path.join(pw, 'index.mjs')).href) : await import('playwright-core');
process.env.VITE_PUBLIC_ORIGIN ??= 'https://rawe-ceek.example';
const { createServer } = await import('vite');

fs.mkdirSync(OUT, { recursive: true });
const vite = await createServer({ root: ROOT, configFile: path.join(ROOT, 'vite.config.ts'), server: { host: '127.0.0.1', port: PORT, strictPort: true, hmr: false }, logLevel: 'warn' });
await vite.listen();
/** @type {typeof import('../../src/lib/backup')} */
const backupLib = /** @type {any} */ (await vite.ssrLoadModule('/src/lib/backup.ts'));
const browser = await chromium.launch({ channel: 'msedge', headless: true });

/** @type {{ size: string, what: string, ok: boolean, detail: string }[]} */
const results = [];
/** @type {{ file: string, what: string }[]} */
const shots = [];
/** @type {string[]} */
const errors = [];

// the save dialog, stubbed: what the page writes is kept on window.__saved
const SAVE_STUB = () => {
  /** @type {any} */ (window).showSaveFilePicker = async (/** @type {{ suggestedName: string }} */ o) => ({
    createWritable: async () => {
      /** @type {Blob[]} */
      const parts = [];
      return {
        write: async (/** @type {Blob} */ b) => { parts.push(b); },
        close: async () => { /** @type {any} */ (window).__saved = { name: o.suggestedName, text: await new Blob(parts).text() }; },
      };
    },
  });
};

for (const [size, viewport, mobile] of /** @type {const} */ ([['pc', { width: 1400, height: 900 }, false], ['phone', { width: 390, height: 844 }, true]])) {
  const check = (/** @type {string} */ what, /** @type {unknown} */ ok, detail = '') => {
    results.push({ size, what, ok: Boolean(ok), detail });
    if (!ok) console.log(`FAIL ${size}: ${what}${detail ? `: ${detail}` : ''}`);
  };
  const context = await browser.newContext({ viewport, isMobile: mobile, hasTouch: mobile, deviceScaleFactor: mobile ? 2 : 1, acceptDownloads: true });
  // a PC: the save dialog, stubbed; a phone: none, as Chrome on Android has none (desktop Edge keeps it under emulation)
  await context.addInitScript(mobile ? () => Object.defineProperty(window, 'showSaveFilePicker', { value: undefined, configurable: true }) : SAVE_STUB);
  const page = await context.newPage();
  page.on('pageerror', (e) => errors.push(`${size}: ${e.message}`));
  page.on('console', (m) => { if (m.type() === 'error') errors.push(`${size}: ${m.text()}`); });
  await page.goto(`${BASE}/about`, { timeout: 240_000 });
  await page.waitForSelector('#backup-title', { timeout: 120_000 });
  const section = page.locator('section.backup');
  await section.scrollIntoViewIfNeeded();

  // Export
  /** @type {string | null} */
  let exported = null;
  if (mobile) {
    const [download] = await Promise.all([page.waitForEvent('download'), page.getByRole('button', { name: 'Export settings' }).click()]);
    exported = fs.readFileSync(await download.path(), 'utf8');
    check('Export on the phone is a download named by the day', /^rawe-ceek-settings-\d{4}-\d\d-\d\d\.json$/.test(download.suggestedFilename()), download.suggestedFilename());
  } else {
    await page.getByRole('button', { name: 'Export settings' }).click();
    await page.waitForFunction(() => /** @type {any} */ (window).__saved);
    const saved = await page.evaluate(() => /** @type {any} */ (window).__saved);
    exported = saved.text;
    check('Export on a PC goes through the save dialog, named by the day', /^rawe-ceek-settings-\d{4}-\d\d-\d\d\.json$/.test(saved.name), saved.name);
  }
  const read = backupLib.readBackup(exported ?? '');
  check('the exported file reads back whole', read.ok, read.ok ? '' : read.error);
  check('the exported file holds no key, token or credential', !/key|token|secret|password|credential|AIza|ya29\.|BEGIN/i.test(exported ?? ''));
  await section.locator('[role="status"]').waitFor();
  check('Export says the file was saved', /^Saved rawe-ceek-settings-/.test(await section.locator('[role="status"]').innerText()), await section.locator('[role="status"]').innerText());
  await shot(page, section, `${size}-export`, `${size}: Your settings on the About page, after Export`);

  // A file that is not one: refused, nothing changed
  const before = await page.evaluate(() => [localStorage.getItem('rw.prefs.v1'), localStorage.getItem('rw.calapp.v1')]);
  for (const [name, reason] of [['bad-value.json', 'device.prefs.view is not auto, month, weekend or list.'], ['unknown-key.json', 'The file has unknown keys: apiKey.'], ['not-json.json', 'The file is not JSON.']]) {
    await page.locator('[data-backup-file]').setInputFiles(path.join(FIXTURES, name));
    await page.waitForFunction((r) => document.querySelector('.backup [role="status"]')?.textContent?.includes(r), reason);
    const said = await section.locator('[role="status"]').innerText();
    check(`${name} is refused with its reason`, said === `Not imported: ${reason}`, said);
    check(`${name} asks nothing and changes nothing`, (await page.locator('.backup-confirm').count()) === 0 && JSON.stringify(await page.evaluate(() => [localStorage.getItem('rw.prefs.v1'), localStorage.getItem('rw.calapp.v1')])) === JSON.stringify(before));
  }
  await shot(page, section, `${size}-refused`, `${size}: a file that is not one, refused with its reason`);

  // A good file: the changes, then Apply
  await page.locator('[data-backup-file]').setInputFiles(path.join(FIXTURES, 'good.json'));
  await page.waitForSelector('.backup-confirm');
  const rows = await page.locator('.backup-changes tbody tr').allInnerTexts();
  check('Import shows what it changes', rows.some((r) => r.startsWith('Theme')) && rows.some((r) => r.startsWith('View')) && rows.some((r) => r.startsWith('Calendar app')), `${rows.length} rows`);
  check('signed out, the notification settings wait for a sign-in', (await page.locator('.backup-confirm').innerText()).includes('need a sign-in'));
  await shot(page, page.locator('.backup-confirm'), `${size}-confirm`, `${size}: Import settings with good.json: what it changes, before Apply`);
  const overflow = await page.evaluate(() => document.documentElement.scrollWidth > innerWidth);
  check('no sideways scroll', !overflow);
  await page.getByRole('button', { name: 'Apply' }).click();
  await page.waitForFunction(() => document.querySelector('.backup [role="status"]')?.textContent?.startsWith('Imported'));
  const stored = await page.evaluate(() => ({ prefs: JSON.parse(localStorage.getItem('rw.prefs.v1') ?? 'null'), calApp: localStorage.getItem('rw.calapp.v1'), theme: document.documentElement.dataset.theme }));
  check('Apply stores the choices', stored.prefs?.view === 'list' && stored.prefs?.theme === 'light' && stored.prefs?.wecClass === 'lmgt3' && stored.prefs?.shown?.f3 === false && stored.calApp === 'outlook', JSON.stringify(stored));
  check('Apply turns the light theme on at once', stored.theme === 'light', String(stored.theme));
  check('Apply says the notification settings were left for a sign-in', (await section.locator('[role="status"]').innerText()).includes('sign in under Series'));
  await shot(page, section, `${size}-applied`, `${size}: after Apply, in the light theme the file chose`);
  await page.reload();
  await page.waitForSelector('#backup-title');
  check('a reload keeps the imported choices', (await page.evaluate(() => document.documentElement.dataset.theme)) === 'light');
  await context.close();
}

/** @param {import('playwright-core').Page} page @param {import('playwright-core').Locator} el @param {string} name @param {string} what */
async function shot(page, el, name, what) {
  await el.scrollIntoViewIfNeeded();
  await page.screenshot({ path: path.join(OUT, `${name}.jpg`), type: 'jpeg', quality: 82 });
  shots.push({ file: `${name}.jpg`, what });
}

await browser.close();
await vite.close();
const failed = results.filter((r) => !r.ok).length;
results.push({ size: 'both', what: 'no page or console errors', ok: errors.length === 0, detail: errors.slice(0, 4).join(' | ') });
const esc = (/** @type {string} */ s) => String(s).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');
const all = results.length;
const bad = results.filter((r) => !r.ok).length;
fs.writeFileSync(path.join(OUT, 'report.json'), `${JSON.stringify({ at: new Date().toISOString(), results, shots, errors }, null, 2)}\n`);
fs.writeFileSync(path.join(OUT, 'index.html'), `<!DOCTYPE html>
<html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1">
<title>RW.BACKUP: export and import the settings</title>
<style>
body{font:15px/1.5 system-ui,sans-serif;margin:0;background:#1f2a24;color:#e6e9ed}main{max-width:1200px;margin:0 auto;padding:24px}
h1{font-size:22px;margin:0 0 6px}.ok{color:#7fd6a0;font-weight:700}.bad{color:#ff8f8f;font-weight:700}
.grid{display:grid;grid-template-columns:repeat(auto-fill,minmax(320px,1fr));gap:16px;margin:16px 0}
figure{margin:0;background:#26332c;border:1px solid #3a4a41;border-radius:10px;overflow:hidden}figure img{display:block;width:100%}
figcaption{padding:8px 12px;font-size:13px}table{border-collapse:collapse;width:100%;font-size:13px}td,th{border-bottom:1px solid #3a4a41;padding:4px 8px;text-align:left}
</style></head><body><main>
<h1>RW.BACKUP: export and import the settings</h1>
<p>Edge, started by Playwright over a pipe, ${esc(new Date().toISOString())}: <span class="${bad ? 'bad' : 'ok'}">${all - bad} of ${all} checks pass</span>.</p>
<div class="grid">${shots.map((s) => `<figure><a href="${esc(s.file)}"><img src="${esc(s.file)}" alt="${esc(s.what)}"></a><figcaption>${esc(s.what)}</figcaption></figure>`).join('')}</div>
<table><tr><th>Size</th><th>Check</th><th>Result</th><th>Detail</th></tr>
${results.map((r) => `<tr><td>${esc(r.size)}</td><td>${esc(r.what)}</td><td class="${r.ok ? 'ok' : 'bad'}">${r.ok ? 'ok' : 'FAIL'}</td><td>${esc(r.detail)}</td></tr>`).join('\n')}
</table></main></body></html>
`);
console.log(`${bad ? 'FAIL' : 'ok  '} ${all - bad}/${all} checks pass (${failed} before the error check)`);
process.exit(bad ? 1 : 0);
