import { afterEach, describe, expect, it, vi } from 'vitest';
import { deviceEnv, isPhoneOrTablet, onPhoneOrTablet, resetDevice, showsThisPc, thisPcShown, type DeviceEnv } from '../src/lib/device';

// RW.MENU.PAGES-IN-HAMBURGER: the one helper that decides whether a device is a phone or a tablet (which hide This PC
// completely) or a PC (which shows it at any window width). By the device, never by the window's width.

const UA = {
  iphone: 'Mozilla/5.0 (iPhone; CPU iPhone OS 17_5 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/17.5 Mobile/15E148 Safari/604.1',
  ipad: 'Mozilla/5.0 (iPad; CPU OS 17_5 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/17.5 Mobile/15E148 Safari/604.1',
  // an iPad that asks for the desktop site says it is a Mac
  ipadAsMac: 'Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/17.5 Safari/605.1.15',
  androidPhone: 'Mozilla/5.0 (Linux; Android 14; Pixel 8) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/126.0.0.0 Mobile Safari/537.36',
  // an Android tablet's Chrome leaves out the Mobile token
  androidTablet: 'Mozilla/5.0 (Linux; Android 14; SM-X710) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/126.0.0.0 Safari/537.36',
  windowsChrome: 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/126.0.0.0 Safari/537.36',
  windowsEdge: 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/126.0.0.0 Safari/537.36 Edg/126.0.0.0',
  mac: 'Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/126.0.0.0 Safari/537.36',
  chromeOs: 'Mozilla/5.0 (X11; CrOS x86_64 14541.0.0) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/126.0.0.0 Safari/537.36',
  linux: 'Mozilla/5.0 (X11; Linux x86_64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/126.0.0.0 Safari/537.36',
};

/** The pointer a device has: matchMedia as a browser answers it for these two queries. */
const pointer = (coarse: boolean, hover: boolean): DeviceEnv['matchMedia'] => (q) => ({
  matches: q === '(pointer: coarse)' ? coarse : q === '(hover: none)' ? !hover : false,
});

describe('the phone-or-tablet check', () => {
  it('knows an iPhone, an iPad and an iPod by the user agent', () => {
    expect(isPhoneOrTablet({ userAgent: UA.iphone })).toBe(true);
    expect(isPhoneOrTablet({ userAgent: UA.ipad })).toBe(true);
    expect(isPhoneOrTablet({ userAgent: 'Mozilla/5.0 (iPod touch; CPU iPhone OS 15_0 like Mac OS X)' })).toBe(true);
  });

  it('knows an iPad that reports as a Mac by its touch screen, and a Mac by having none', () => {
    expect(isPhoneOrTablet({ userAgent: UA.ipadAsMac, maxTouchPoints: 5 })).toBe(true);
    expect(isPhoneOrTablet({ userAgent: UA.mac, platform: 'MacIntel', maxTouchPoints: 5 })).toBe(true);
    expect(isPhoneOrTablet({ userAgent: UA.mac, platform: 'MacIntel', maxTouchPoints: 0 })).toBe(false);
    expect(isPhoneOrTablet({ userAgent: UA.mac, platform: 'MacIntel' })).toBe(false);
    // a Mac's trackpad is not a touch point
    expect(isPhoneOrTablet({ userAgent: UA.mac, platform: 'MacIntel', maxTouchPoints: 1 })).toBe(false);
  });

  it('knows an Android phone and an Android tablet (which has no Mobile token)', () => {
    expect(isPhoneOrTablet({ userAgent: UA.androidPhone })).toBe(true);
    expect(isPhoneOrTablet({ userAgent: UA.androidTablet })).toBe(true);
    expect(isPhoneOrTablet({ userAgent: UA.androidTablet, userAgentData: { mobile: false }, maxTouchPoints: 5 })).toBe(true);
  });

  it('takes userAgentData.mobile true as a phone, whatever the user agent says', () => {
    expect(isPhoneOrTablet({ userAgent: UA.windowsChrome, userAgentData: { mobile: true } })).toBe(true);
    expect(isPhoneOrTablet({ userAgent: UA.linux, userAgentData: { mobile: true } })).toBe(true);
    expect(isPhoneOrTablet({ userAgentData: { mobile: true } })).toBe(true);
  });

  it('keeps a PC a PC: Windows, a Mac and a Chromebook, a narrow window or a touch screen included', () => {
    expect(isPhoneOrTablet({ userAgent: UA.windowsChrome })).toBe(false);
    expect(isPhoneOrTablet({ userAgent: UA.windowsEdge, userAgentData: { mobile: false } })).toBe(false);
    expect(isPhoneOrTablet({ userAgent: UA.mac, platform: 'MacIntel', maxTouchPoints: 0 })).toBe(false);
    expect(isPhoneOrTablet({ userAgent: UA.chromeOs })).toBe(false);
    // a Surface or a touch laptop: Windows with a touch screen and a finger as the first pointer is still the PC
    expect(isPhoneOrTablet({ userAgent: UA.windowsChrome, maxTouchPoints: 10, matchMedia: pointer(true, false) })).toBe(false);
    expect(isPhoneOrTablet({ userAgent: UA.chromeOs, maxTouchPoints: 10, matchMedia: pointer(true, false) })).toBe(false);
  });

  it('decides an agent with no sure sign (Linux) by its pointer: a finger with no hover is a phone or a tablet', () => {
    expect(isPhoneOrTablet({ userAgent: UA.linux, matchMedia: pointer(true, false) })).toBe(true);
    expect(isPhoneOrTablet({ userAgent: UA.linux, matchMedia: pointer(false, true) })).toBe(false);
    // a coarse pointer that can hover (a stylus, a touch laptop on Linux) is not enough
    expect(isPhoneOrTablet({ userAgent: UA.linux, matchMedia: pointer(true, true) })).toBe(false);
    expect(isPhoneOrTablet({ userAgent: UA.linux, matchMedia: pointer(false, false) })).toBe(false);
  });

  it('is a PC when it knows nothing (no window, an empty environment, no matchMedia)', () => {
    expect(isPhoneOrTablet({})).toBe(false);
    expect(isPhoneOrTablet({ userAgent: '' })).toBe(false);
    expect(isPhoneOrTablet({ userAgent: UA.linux, matchMedia: null })).toBe(false);
    expect(isPhoneOrTablet({ userAgentData: null })).toBe(false);
  });

  it('offers This PC exactly when it is not a phone or a tablet', () => {
    for (const env of [{ userAgent: UA.iphone }, { userAgent: UA.androidTablet }, { userAgent: UA.windowsChrome }, {}] as DeviceEnv[]) {
      expect(showsThisPc(env)).toBe(!isPhoneOrTablet(env));
    }
    expect(showsThisPc({ userAgent: UA.iphone })).toBe(false);
    expect(showsThisPc({ userAgent: UA.windowsChrome })).toBe(true);
  });
});

describe('the page\'s own device', () => {
  afterEach(() => {
    vi.unstubAllGlobals();
    resetDevice();
  });

  it('is empty, and a PC, where there is no window (a server render)', () => {
    vi.stubGlobal('navigator', undefined);
    expect(deviceEnv()).toEqual({});
    expect(onPhoneOrTablet()).toBe(false);
    expect(thisPcShown()).toBe(true);
  });

  it('reads the navigator and matchMedia of the page, and keeps what it read', () => {
    vi.stubGlobal('navigator', { userAgent: UA.linux, platform: 'Linux armv8l', maxTouchPoints: 5, userAgentData: undefined });
    vi.stubGlobal('matchMedia', pointer(true, false));
    expect(deviceEnv().userAgent).toBe(UA.linux);
    expect(deviceEnv().maxTouchPoints).toBe(5);
    expect(deviceEnv().userAgentData).toBeNull();
    expect(onPhoneOrTablet()).toBe(true);
    expect(thisPcShown()).toBe(false);
    // read once: a device does not turn into another while the page is open
    vi.stubGlobal('navigator', { userAgent: UA.windowsChrome });
    expect(thisPcShown()).toBe(false);
    resetDevice();
    expect(thisPcShown()).toBe(true);
  });
});
