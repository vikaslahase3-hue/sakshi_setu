import { toDev } from "./format";

/** Short public-facing description of where data is stored (no secrets). */
export function firebaseHint(): string {
  const on = Boolean(
    process.env.NEXT_PUBLIC_FIREBASE_API_KEY && process.env.NEXT_PUBLIC_FIREBASE_PROJECT_ID,
  );
  return on ? "संग्रह: विभागीय सर्व्हर + ☁ Firestore" : "संग्रह: विभागीय सर्व्हर (Firestore सद्यस्थितीत नाही)";
}

export function initials(name: string): string {
  const parts = name.replace(/^(श्री\.|सौ\.|श्री|सौ)\s*/, "").trim().split(/\s+/);
  return toDev(parts.slice(0, 2).map((p) => p.charAt(0)).join(""));
}

export { toDev };
