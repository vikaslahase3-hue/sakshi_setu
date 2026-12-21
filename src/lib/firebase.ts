/**
 * Firebase (Firestore) mirror.
 *
 * The departmental server (Postgres + Drizzle) is the working source of truth so the
 * app runs out of the box. When the NEXT_PUBLIC_FIREBASE_* project values are present
 * every saved requisition is also written to the Firestore collection
 * `witnessRequests`, giving the department a cloud copy with its own quota:
 *   Spark (free) plan — 1 GiB stored, 10 GiB/month egress,
 *   50,000 reads + 20,000 writes per day, 1 MiB per document.
 *
 * See README.md → "Firebase setup" for the security rules.
 */
import { initializeApp, getApps, type FirebaseApp } from "firebase/app";
import { getFirestore, doc, setDoc, serverTimestamp, type Firestore } from "firebase/firestore";

const config = {
  apiKey: process.env.NEXT_PUBLIC_FIREBASE_API_KEY,
  authDomain: process.env.NEXT_PUBLIC_FIREBASE_AUTH_DOMAIN,
  projectId: process.env.NEXT_PUBLIC_FIREBASE_PROJECT_ID,
  storageBucket: process.env.NEXT_PUBLIC_FIREBASE_STORAGE_BUCKET,
  messagingSenderId: process.env.NEXT_PUBLIC_FIREBASE_MESSAGING_SENDER_ID,
  appId: process.env.NEXT_PUBLIC_FIREBASE_APP_ID,
};

export const firebaseEnabled = Boolean(config.apiKey && config.projectId);

let app: FirebaseApp | null = null;
let store: Firestore | null = null;

export function firestore(): Firestore | null {
  if (!firebaseEnabled) return null;
  try {
    if (!store) {
      app = getApps().length ? getApps()[0] : initializeApp(config as Record<string, string>);
      store = getFirestore(app);
    }
    return store;
  } catch {
    return null;
  }
}

/** Mirror one requisition into Firestore. Returns true when the cloud copy was written. */
export async function mirrorRequisition(payload: Record<string, unknown>): Promise<boolean> {
  const db = firestore();
  if (!db) return false;
  try {
    await setDoc(
      doc(db, "witnessRequests", String(payload.id ?? Date.now())),
      { ...payload, updatedAt: serverTimestamp() },
      { merge: true },
    );
    return true;
  } catch {
    return false;
  }
}
