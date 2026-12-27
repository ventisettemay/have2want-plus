import { initializeApp, getApps, getApp, type FirebaseApp } from 'firebase/app';
import {
  getAuth,
  signInWithCustomToken,
  signOut,
  type Auth,
} from 'firebase/auth';
import {
  getFirestore,
  initializeFirestore,
  persistentLocalCache,
  persistentMultipleTabManager,
  memoryLocalCache,
  doc,
  getDocFromServer,
  type Firestore,
} from 'firebase/firestore';
import firebaseConfigJson from '../../firebase-applet-config.json';

export enum OperationType {
  CREATE = 'create',
  UPDATE = 'update',
  DELETE = 'delete',
  LIST = 'list',
  GET = 'get',
  WRITE = 'write',
}

export interface FirestoreErrorInfo {
  error: string;
  operationType: OperationType;
  path: string | null;
  authInfo: {
    userId?: string | null;
    email?: string | null;
    emailVerified?: boolean | null;
    isAnonymous?: boolean | null;
    tenantId?: string | null;
    providerInfo?: {
      providerId?: string | null;
      email?: string | null;
    }[];
  };
}

const MISSING_API_KEY_PLACEHOLDER = 'AIzaSyMissingFirebaseWebApiKeyPlaceholder';
const FIRESTORE_DATABASE_ID = firebaseConfigJson.firestoreDatabaseId || '(default)';

let firebaseApp: FirebaseApp | null = null;

// Live bindings: valorizzate da initFirebase() prima che l'app venga importata.
// Finché initFirebase() non è stato chiamato (test, preview senza config) valgono
// undefined: chi legge auth/db deve usare l'accesso opzionale, non dare per scontato
// che esistano.
export let auth: Auth;
export let db: Firestore;
export let firebaseConfigError: string | null = null;

export function initFirebase(apiKey: string): void {
  if (firebaseApp) return;

  const resolved = apiKey.trim();
  firebaseConfigError = resolved
    ? null
    : 'Firebase apiKey non disponibile: manca VITE_FIREBASE_API_KEY nella build e /api/firebase-config non ha risposto. Auth e Firestore restano disattivati.';
  if (firebaseConfigError) console.error(`[Firebase] ${firebaseConfigError}`);

  firebaseApp = getApps().length > 0
    ? getApp()
    : initializeApp({ ...firebaseConfigJson, apiKey: resolved || MISSING_API_KEY_PLACEHOLDER });

  // getAuth() lancia auth/invalid-api-key con chiave vuota: il placeholder evita
  // che un errore di configurazione blocchi il mount dell'interfaccia.
  auth = getAuth(firebaseApp);
  db = createFirestoreInstance(firebaseApp);
}

// La apiKey Web è pubblica: se non è arrivata al build la chiediamo al Worker.
export async function resolveFirebaseApiKey(): Promise<string> {
  const fromBuild = String(import.meta.env.VITE_FIREBASE_API_KEY || '').trim();
  if (fromBuild) return fromBuild;

  try {
    const timeout = typeof AbortSignal !== 'undefined' && 'timeout' in AbortSignal
      ? AbortSignal.timeout(4000)
      : undefined;
    const res = await fetch('/api/firebase-config', {
      headers: { Accept: 'application/json' },
      signal: timeout,
    });
    if (!res.ok) return '';
    const payload = (await res.json()) as { apiKey?: unknown };
    return typeof payload?.apiKey === 'string' ? payload.apiKey.trim() : '';
  } catch {
    return '';
  }
}

function createFirestoreInstance(firebaseApp: FirebaseApp): Firestore {
  const databaseId = FIRESTORE_DATABASE_ID;
  const isBrowser = typeof window !== 'undefined';
  const hasIndexedDb = isBrowser && typeof window.indexedDB !== 'undefined';

  if (hasIndexedDb) {
    try {
      return initializeFirestore(
        firebaseApp,
        {
          localCache: persistentLocalCache({
            tabManager: persistentMultipleTabManager(),
          }),
        },
        databaseId
      );
    } catch (err) {
      // Fallback sicuro per Pi Browser WebView in modalità restrittiva / privata o ri-inizializzazioni HMR
      console.warn('[Firebase] persistentLocalCache non disponibile, uso fallback sicuro:', err);
      try {
        return initializeFirestore(
          firebaseApp,
          { localCache: memoryLocalCache() },
          databaseId
        );
      } catch {
        return getFirestore(firebaseApp, databaseId);
      }
    }
  }

  return getFirestore(firebaseApp, databaseId);
}

export function createFirestoreErrorInfo(
  error: unknown,
  operationType: OperationType,
  path: string | null
): FirestoreErrorInfo {
  return {
    error: error instanceof Error ? error.message : String(error),
    authInfo: {
      userId: auth.currentUser?.uid ?? null,
      email: auth.currentUser?.email ?? null,
      emailVerified: auth.currentUser?.emailVerified ?? null,
      isAnonymous: auth.currentUser?.isAnonymous ?? null,
      tenantId: auth.currentUser?.tenantId ?? null,
      providerInfo:
        auth.currentUser?.providerData?.map((provider) => ({
          providerId: provider.providerId,
          email: provider.email,
        })) || [],
    },
    operationType,
    path,
  };
}

export function handleFirestoreError(
  error: unknown,
  operationType: OperationType,
  path: string | null,
  options: { silentReturn?: boolean } = {}
): FirestoreErrorInfo {
  const errInfo = createFirestoreErrorInfo(error, operationType, path);
  if (options.silentReturn) {
    console.warn('Firestore Error:', JSON.stringify(errInfo));
    return errInfo;
  }
  console.error('Firestore Error:', JSON.stringify(errInfo));
  throw new Error(JSON.stringify(errInfo));
}

export async function signInWithFirebaseCustomToken(customToken: string): Promise<string | null> {
  if (!customToken) return null;
  const credential = await signInWithCustomToken(auth, customToken);
  return credential.user?.uid ?? null;
}

export async function signOutFirebase(): Promise<void> {
  try {
    if (auth.currentUser) {
      await signOut(auth);
    }
  } catch {
    // ignore sign-out failures in offline preview
  }
}

// Validazione connessione iniziale a Firestore (solo in browser, evita chiamate di rete in Node test runner)
async function testConnection() {
  if (typeof window === 'undefined') return;
  try {
    if (typeof process !== 'undefined' && process.env?.VITEST) return;
  } catch {
    // ignore in pure browser
  }
  try {
    await getDocFromServer(doc(db, 'test', 'connection'));
  } catch (error) {
    if (error instanceof Error && error.message.includes('the client is offline')) {
      console.warn('Firestore in modalità offline o connessione in corso.');
    }
  }
}
void testConnection();
