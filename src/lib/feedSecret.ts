// RW.CAL-SYNC.FEED-PRIVATE, the page's side of the feed's secret. The calendar feed answers only on a URL that carries a
// long random secret (lib/cal/secret.ts holds the server's side); the page builds that URL here, from a secret the user
// pastes once on each device. It is kept in this device's own storage and nowhere else: never a VITE_ variable (that
// would be baked into the public page), never sent to the site's server, never part of the settings file (RW.BACKUP).

/** At least 32 characters of the URL-safe alphabet: 32 hex digits or 22 base64url characters already hold 128 bits. */
export const FEED_SECRET_MIN = 32;
const FEED_SECRET_MAX = 256;
const FEED_SECRET_SHAPE = /^[A-Za-z0-9_-]+$/;

/** Whether a text can be the feed's secret: long enough, and only characters that need no escaping in a path. */
export function isFeedSecret(text: string): boolean {
  return text.length >= FEED_SECRET_MIN && text.length <= FEED_SECRET_MAX && FEED_SECRET_SHAPE.test(text);
}

export const FEED_SECRET_KEY = 'rw.feedsecret.v1';

type Store = Pick<Storage, 'getItem' | 'setItem' | 'removeItem'>;

/** The secret on this device, with the listeners a page needs to follow a change. The storage is handed in so a test can fake it. */
export function createFeedSecretStore(storage: () => Store | null) {
  const listeners = new Set<() => void>();
  let current: string | null | undefined;
  const open = (): Store | null => {
    try {
      return storage();
    } catch {
      return null;
    }
  };
  const readStored = (): string | null => {
    try {
      return open()?.getItem(FEED_SECRET_KEY) ?? null;
    } catch {
      return null;
    }
  };
  function read(): string | null {
    if (current === undefined) {
      const raw = readStored();
      current = raw !== null && isFeedSecret(raw) ? raw : null;
    }
    return current;
  }
  const emit = () => {
    for (const l of listeners) l();
  };
  return {
    now: read,
    // an arrow property, not a method: it is handed to useSyncExternalStore apart from the store
    subscribe: (listener: () => void) => {
      listeners.add(listener);
      return () => listeners.delete(listener);
    },
    /** Keeps the secret on this device; false (nothing kept) when the text cannot be one. */
    set(text: string): boolean {
      const secret = text.trim();
      if (!isFeedSecret(secret)) return false;
      current = secret;
      try {
        open()?.setItem(FEED_SECRET_KEY, secret);
      } catch {
        // private mode: the secret holds for this page only
      }
      emit();
      return true;
    },
    /** Forgets it on this device (the calendars already added keep the link they hold). */
    clear() {
      current = null;
      try {
        open()?.removeItem(FEED_SECRET_KEY);
      } catch {
        // nothing kept to remove
      }
      emit();
    },
  };
}

export const feedSecretStore = createFeedSecretStore(() => (typeof localStorage === 'undefined' ? null : localStorage));
