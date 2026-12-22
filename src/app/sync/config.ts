import type { FirebaseOptions } from 'firebase/app';

/** Identifies the project; not a secret. The player codes and firebase/firestore.rules protect the data. */
export const FIREBASE_CONFIG: FirebaseOptions = {
    projectId: 'demo-aspida',
    apiKey: 'demo',
};
