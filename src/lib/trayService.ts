import { useEffect } from 'react';
import { connectService, type ConnectServiceOptions, type ServiceConnection } from 'pwa-kit/service';
import { APP } from '../../app.config';

// PWA.SERVICE.EXIT.RW: the page's link to the local service's tray (pwa-kit/service). While a window of the app is open
// the page holds the service's event stream (GET /tray/rawe-ceek/events) open, and the service counts the app as open.
// That link is what brings the app back after the tray's Exit (desktop-kit's README, "Exit (DK.TRAY.EXIT)", point 4): Exit
// removes the icon, stops the app's timed jobs and closes its windows, and the app returns only when a window of it opens
// and its page connects. Without this the icon and rawe-ceek-daily stay off after an Exit, with no way back from the app's
// own window.
//
// No onAction: the link closes the window on the tray's Exit itself (pwa-kit 0.8.0), and the app has no tray menu choice
// of its own. Where the service does not run (a phone, another PC, the service stopped) nothing happens and nothing is
// shown or thrown; the link tries again with a backoff.

/**
 * The service's own key for this app (lower case, digits and hyphens): it names the tray icon and the routes, and is
 * desktop-kit's tray setting key. The app's id, so never typed twice.
 */
export const TRAY_APP_NAME = APP.name;

/**
 * The number the tray icon carries. The app keeps no count of unseen things (a push is shown by the worker and tapped
 * open; nothing is counted), so it is 0: the icon shows no number.
 */
export const TRAY_COUNT = 0;

/**
 * Opens the link and returns it; close() ends the stream (the service counts the page as closed). `options` is for a
 * test (a fake fetch, a short retry); the app passes none.
 */
export function startTrayService(options: Partial<ConnectServiceOptions> = {}): ServiceConnection {
  return connectService({ app: TRAY_APP_NAME, count: TRAY_COUNT, ...options });
}

/**
 * While `enabled`, keeps the link open: once per enabled spell, closed when it ends or the page goes away. Called once,
 * from the app's root. `enabled` is false on a phone or a tablet, which have no local service to ask.
 */
export function useTrayService(enabled: boolean): void {
  useEffect(() => {
    if (!enabled) return;
    const link = startTrayService();
    return () => link.close();
  }, [enabled]);
}
