// npm run google-consent: the one-time consent that lets the data sync write the sessions into your Google Calendar
// (RW.CAL-SYNC.GOOGLE-API, docs/GOOGLE-CALENDAR-SETUP.md). You run it yourself, in your own terminal, once:
//
//   1. It reads the OAuth client you made (RAWE_CEEK_GOOGLE_CLIENT_ID and RAWE_CEEK_GOOGLE_CLIENT_SECRET, set first).
//   2. It listens on 127.0.0.1 on a free port and opens Google's consent page in your normal browser (the system's
//      default handler for a link: no debugging port, nothing attached to the browser). It also prints the address, to
//      open by hand.
//   3. You say yes to the one scope, calendar.app.created ("Make secondary Google calendars, and see, create, change,
//      and delete events on them"). Google sends the browser back to 127.0.0.1 with a code, which this script trades
//      for a refresh token: the installed-app loopback flow with PKCE, from Google's "OAuth 2.0 for iOS & Desktop
//      Apps" (https://developers.google.com/identity/protocols/oauth2/native-app).
//   4. It prints the refresh token once, here, for you to set as RAWE_CEEK_GOOGLE_REFRESH_TOKEN. It writes it nowhere:
//      no file, no log, no key store.
//
//   --no-browser   print the address only (open it yourself)
//   --timeout <s>  how long to wait for Google's answer (300 by default)
import { spawn } from 'node:child_process';
import { randomBytes } from 'node:crypto';
import { createServer } from 'node:http';
import {
  GOOGLE_CLIENT_ID_VARIABLE,
  GOOGLE_CLIENT_SECRET_VARIABLE,
  GOOGLE_REFRESH_TOKEN_VARIABLE,
  GOOGLE_SCOPE,
  consentUrl,
  exchangeCode,
  pkcePair,
} from '../service/sync/google.mjs';

const argv = process.argv.slice(2);
let openBrowser = true;
let timeoutSeconds = 300;
for (let i = 0; i < argv.length; i++) {
  const a = argv[i];
  if (a === '--no-browser') openBrowser = false;
  else if (a === '--timeout') timeoutSeconds = Number(argv[++i]);
  else if (a === '--help' || a === '-h') {
    console.log('npm run google-consent [-- --no-browser] [-- --timeout <seconds>]: docs/GOOGLE-CALENDAR-SETUP.md, step 4.');
    process.exit(0);
  } else {
    console.error(`google-consent: unknown argument ${a}`);
    process.exit(2);
  }
}
if (!Number.isFinite(timeoutSeconds) || timeoutSeconds < 30) {
  console.error('google-consent: --timeout takes a number of seconds, 30 or more');
  process.exit(2);
}

const clientId = process.env[GOOGLE_CLIENT_ID_VARIABLE]?.trim() ?? '';
const clientSecret = process.env[GOOGLE_CLIENT_SECRET_VARIABLE]?.trim() ?? '';
const missing = [[GOOGLE_CLIENT_ID_VARIABLE, clientId], [GOOGLE_CLIENT_SECRET_VARIABLE, clientSecret]].filter(([, v]) => !v).map(([n]) => n);
if (missing.length) {
  console.error(`google-consent: set ${missing.join(' and ')} first (docs/GOOGLE-CALENDAR-SETUP.md, step 2), then open a new terminal and run this again.`);
  process.exit(1);
}

/**
 * Opens the address with the system's own handler for a link: the default browser, as a double-clicked link would.
 * No shell (the & in the address stays the address's), no browser flags.
 * @param {string} url
 */
function openInBrowser(url) {
  const [cmd, args] =
    process.platform === 'win32' ? ['explorer.exe', [url]] : process.platform === 'darwin' ? ['open', [url]] : ['xdg-open', [url]];
  try {
    const child = spawn(cmd, args, { stdio: 'ignore', detached: true, windowsHide: true });
    child.on('error', () => console.log('(The browser did not open: open the address above yourself.)'));
    child.unref();
  } catch {
    console.log('(The browser did not open: open the address above yourself.)');
  }
}

/** The small page the browser lands on. @param {string} title @param {string} text */
const page = (title, text) =>
  `<!doctype html><html lang="en"><meta charset="utf-8"><title>Rawe Ceek: ${title}</title>` +
  `<body style="font:16px system-ui,sans-serif;max-width:36em;margin:4em auto;padding:0 1em;color:#1d2a1f;background:#f4f2ec">` +
  `<h1 style="font-size:1.3em">${title}</h1><p>${text}</p></body></html>`;

const { verifier, challenge } = pkcePair();
const state = randomBytes(16).toString('hex');

const server = createServer();
await new Promise((resolve, reject) => {
  server.once('error', reject);
  // 127.0.0.1 only, a port the system picks: Google's native-app page, "Loopback IP address"
  server.listen(0, '127.0.0.1', () => resolve(undefined));
});
const address = server.address();
const port = typeof address === 'object' && address ? address.port : 0;
const redirectUri = `http://127.0.0.1:${port}`;
const url = consentUrl({ clientId, redirectUri, challenge, state });

/** @type {Promise<string>} the code, once Google sends the browser back */
const codeArrives = new Promise((resolve, reject) => {
  const timer = setTimeout(() => reject(new Error(`no answer from Google in ${timeoutSeconds} seconds: run npm run google-consent again`)), timeoutSeconds * 1000);
  server.on('request', (req, res) => {
    const at = new URL(req.url ?? '/', redirectUri);
    if (at.pathname !== '/') {
      res.writeHead(404).end();
      return;
    }
    const answer = (/** @type {number} */ status, /** @type {string} */ title, /** @type {string} */ text) =>
      res.writeHead(status, { 'Content-Type': 'text/html; charset=utf-8', 'Cache-Control': 'no-store' }).end(page(title, text));
    if (at.searchParams.get('state') !== state) {
      answer(400, 'Not this consent', 'This answer does not belong to the consent the terminal is waiting for. Go back to the terminal.');
      return;
    }
    clearTimeout(timer);
    const error = at.searchParams.get('error');
    const code = at.searchParams.get('code');
    if (error || !code) {
      answer(200, 'No consent given', 'Nothing was granted. Go back to the terminal.');
      reject(new Error(`Google answered ${error ?? 'without a code'}: nothing was granted`));
      return;
    }
    answer(200, 'Done', 'Rawe Ceek may now write its own calendars. Go back to the terminal to finish; you can close this tab.');
    resolve(code);
  });
});

console.log('');
console.log('Rawe Ceek: the one-time consent for Google Calendar');
console.log('');
console.log(`Waiting on ${redirectUri} for Google's answer (${timeoutSeconds} seconds).`);
console.log(openBrowser ? 'Opening the consent page in your browser. If it does not open, open this address yourself:' : 'Open this address in your browser:');
console.log('');
console.log(url);
console.log('');
console.log('Choose your Google account, then allow "Make secondary Google calendars, and see, create, change, and');
console.log('delete events on them" (tick its box if it shows one) and press Continue.');
console.log('With a Personal mode app (the setup page, step 1) no warning shows. With the fallback (an External app in');
console.log('production) Google first shows "Google hasn\'t verified this app": that is your own app. Choose Advanced, then');
console.log('"Go to <your app> (unsafe)".');
if (openBrowser) openInBrowser(url);

let exitCode = 0;
try {
  const code = await codeArrives;
  const { refreshToken, scope, expiresInSeconds } = await exchangeCode({ clientId, clientSecret, code, verifier, redirectUri });
  if (!scope.split(/\s+/).includes(GOOGLE_SCOPE)) {
    console.error('');
    console.error(`google-consent: Google granted ${scope || 'no scope'}, not ${GOOGLE_SCOPE}. Run it again and leave the calendar box ticked.`);
    exitCode = 1;
  } else {
    if (expiresInSeconds) {
      const days = Math.max(1, Math.round(expiresInSeconds / 86_400));
      console.log('');
      console.log(`Note: this access ends by itself in about ${days} day${days === 1 ? '' : 's'} (access for a limited time was chosen on`);
      console.log('the consent page). For a writer that keeps working, run this again and grant access without a time limit.');
    }
    console.log('');
    console.log(`The refresh token (shown this once; it is saved nowhere). Set it as ${GOOGLE_REFRESH_TOKEN_VARIABLE}:`);
    console.log('');
    console.log(refreshToken);
    console.log('');
    console.log('Where: Windows search, "Edit environment variables for your account", User variables, New: the name');
    console.log(`${GOOGLE_REFRESH_TOKEN_VARIABLE}, the value the line above (pasting it there keeps it out of the shell's history).`);
    console.log('Then clear this terminal (cls), restart the desktop-kit service from a new terminal, and check the calendar');
    console.log('panel: "Google Calendar: on". docs/GOOGLE-CALENDAR-SETUP.md, steps 5 to 7.');
  }
} catch (e) {
  console.error('');
  console.error(`google-consent: ${e instanceof Error ? e.message : String(e)}`);
  exitCode = 1;
} finally {
  server.close();
}
process.exit(exitCode);
