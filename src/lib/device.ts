// RW.MENU.PAGES-IN-HAMBURGER: what kind of device this is, decided by the device and never by the window's width: a phone
// or a tablet hides the This PC page completely (the user, 21 Dec 2026: "a phone or tablet should hide the this pc section
// completely"), a PC keeps it at any window width (a narrow PC window included), and the desktop app, a Chrome window on
// a PC, always shows it. One helper, so the navigation, the menu, the router and the notices ask the same question.

/** What the check reads of the device: the page's own `navigator` and `matchMedia` fit; a test passes its own. */
export interface DeviceEnv {
  userAgent?: string;
  /** navigator.platform: 'MacIntel' on a Mac and on an iPad that asks for the desktop site. */
  platform?: string;
  maxTouchPoints?: number;
  /** navigator.userAgentData, where the browser has it (Chromium): `mobile` is true on a phone. */
  userAgentData?: { mobile?: boolean } | null;
  matchMedia?: ((query: string) => { matches: boolean }) | null;
}

const PHONE_OR_TABLET_UA = /iPhone|iPad|iPod|Android|\bMobi/i;
/** A desktop operating system's own token: a PC says so, whatever its screen can do. Linux is left out (see below). */
const DESKTOP_UA = /Windows NT|CrOS|Macintosh/i;

/**
 * Whether this is a phone or a tablet. The first sure sign wins:
 * 1. userAgentData.mobile is true (Chromium: a phone; an Android tablet says false, so it goes on to the next);
 * 2. the user agent names an iPhone, an iPad, an iPod or Android, or says Mobile;
 * 3. an iPad that asks for the desktop site says Macintosh, but a Mac has no touch screen: more than one touch point is an iPad;
 * 4. a desktop operating system (Windows, ChromeOS, a Mac) is a PC, even with a touch screen: a Surface or a touch laptop
 *    is the PC the local service runs on;
 * 5. no sure sign (Linux, which a phone asking for the desktop site also says, or an unknown agent): a coarse primary pointer
 *    with no hover, a finger and no mouse, is a phone or a tablet.
 */
export function isPhoneOrTablet(env: DeviceEnv = deviceEnv()): boolean {
  if (env.userAgentData?.mobile === true) return true;
  const ua = env.userAgent ?? '';
  if (PHONE_OR_TABLET_UA.test(ua)) return true;
  const touch = env.maxTouchPoints ?? 0;
  if (/Macintosh/i.test(ua) && touch > 1) return true;
  if (env.platform === 'MacIntel' && touch > 1) return true;
  if (DESKTOP_UA.test(ua)) return false;
  const q = env.matchMedia;
  if (!q) return false;
  return q('(pointer: coarse)').matches && q('(hover: none)').matches;
}

/** Whether the This PC page is offered: on a PC at any window width, never on a phone or a tablet. */
export const showsThisPc = (env: DeviceEnv = deviceEnv()): boolean => !isPhoneOrTablet(env);

/** The page's own device: navigator and matchMedia; an empty one (a PC) where there is no window (a server render, a test). */
export function deviceEnv(): DeviceEnv {
  if (typeof navigator === 'undefined') return {};
  const nav = navigator as Navigator & { userAgentData?: { mobile?: boolean } };
  return {
    userAgent: nav.userAgent,
    platform: nav.platform,
    maxTouchPoints: nav.maxTouchPoints,
    userAgentData: nav.userAgentData ?? null,
    matchMedia: typeof matchMedia === 'function' ? (q) => matchMedia(q) : null,
  };
}

let own: boolean | undefined;

/** Whether this page's device is a phone or a tablet, read once: a device does not turn into another while the page is open. */
export function onPhoneOrTablet(): boolean {
  own ??= isPhoneOrTablet();
  return own;
}

/** Whether this page offers This PC. */
export const thisPcShown = (): boolean => !onPhoneOrTablet();

/** For a test: forget the reading of the page's own device. */
export function resetDevice(): void {
  own = undefined;
}
