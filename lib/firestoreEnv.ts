// Firestore for the server routes (RW.NOTIFY's sender, RW.CAL-SYNC's feeds): the REST API as the service account, no
// Admin SDK and no client rules. The settings are environment variables the user sets on Vercel (and in .env on this
// PC), never a file of the repository and never a VITE_ variable:
//   FIREBASE_SERVICE_ACCOUNT                    the service account's JSON key (or the same in base64)
//   FIREBASE_PROJECT_ID, FIREBASE_DATABASE_ID   optional: by default the key's project and the page's database
import { FirestoreRest, googleTokenSource, serviceAccountFromEnv } from 'pwa-kit/push/server';

/** The database, or the names of what is missing (never a value). */
export function firestoreFromEnvironment(env: NodeJS.ProcessEnv = process.env): { db: FirestoreRest } | { missing: string[] } {
  const account = serviceAccountFromEnv(env);
  if (!account) return { missing: ['FIREBASE_SERVICE_ACCOUNT'] };
  const projectId = (env.FIREBASE_PROJECT_ID ?? '').trim() || account.project_id || (env.VITE_FIREBASE_PROJECT_ID ?? '').trim();
  if (!projectId) return { missing: ['FIREBASE_PROJECT_ID'] };
  const databaseId = (env.FIREBASE_DATABASE_ID || env.VITE_FIREBASE_DATABASE_ID || '(default)').trim();
  return { db: new FirestoreRest(projectId, databaseId, googleTokenSource(account)) };
}
