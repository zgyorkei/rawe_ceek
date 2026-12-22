// RW.CAL-SYNC.FEED-PRIVATE: the secret that lets the calendar feed answer. The feed republishes the race schedule, and
// the sources' terms limit redistribution (firestore.rules), so it answers only on /api/cal/<secret>/<file>. The
// secret comes only from the environment (Vercel's settings on the site, .env here), never a file of the repository
// and never an OS key store; it is long and random (at least 32 characters of the URL-safe alphabet, 128 bits when
// made as the README says) and is compared in constant time. Its value is never logged, sent or put in an answer.
import crypto from 'node:crypto';
import { isFeedSecret } from '../../src/lib/feedSecret.js';

/** The environment variable that holds the feed's secret. */
export const FEED_SECRET_ENV = 'RAWE_FEED_SECRET';

/** The configured secret, or null when it is not set or too weak to be one (then the feed answers nobody). */
export function feedSecretFromEnvironment(env: NodeJS.ProcessEnv = process.env): string | null {
  const value = env[FEED_SECRET_ENV]?.trim();
  return value && isFeedSecret(value) ? value : null;
}

/**
 * Whether the secret asked with is the configured one. Both are hashed first, so the two buffers have one length (the
 * compare would throw on two lengths, and a quick answer for a wrong length would tell it), and then compared with
 * crypto.timingSafeEqual: the time taken does not tell how many leading characters were right.
 */
export function secretMatches(given: string, expected: string): boolean {
  const a = crypto.createHash('sha256').update(given, 'utf8').digest();
  const b = crypto.createHash('sha256').update(expected, 'utf8').digest();
  return crypto.timingSafeEqual(a, b);
}
