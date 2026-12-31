import { initializeApp, getApps, getApp, type FirebaseApp } from 'firebase/app';
import { getAnalytics, isSupported, type Analytics } from 'firebase/analytics';
import {
  getAuth,
  browserLocalPersistence,
  setPersistence,
  type Auth,
} from 'firebase/auth';
import { getFirestore, type Firestore } from 'firebase/firestore';

// Konfigurasi Firebase SHEEV dari environment variables (.env.local / Vercel Env)
const firebaseConfig = {
  apiKey: import.meta.env.VITE_FIREBASE_API_KEY,
  authDomain: import.meta.env.VITE_FIREBASE_AUTH_DOMAIN,
  projectId: import.meta.env.VITE_FIREBASE_PROJECT_ID,
  storageBucket: import.meta.env.VITE_FIREBASE_STORAGE_BUCKET,
  messagingSenderId: import.meta.env.VITE_FIREBASE_MESSAGING_SENDER_ID,
  appId: import.meta.env.VITE_FIREBASE_APP_ID,
  measurementId: import.meta.env.VITE_FIREBASE_MEASUREMENT_ID,
};

export const isFirebaseConfigured = Boolean(
  firebaseConfig.apiKey && firebaseConfig.projectId && firebaseConfig.appId
);

if (!isFirebaseConfigured) {
  console.error(
    '[SHEEV] Environment Variables Firebase belum terisi! Pastikan VITE_FIREBASE_* sudah diatur di .env.local atau Vercel Environment Variables.'
  );
}

// Gunakan nilai placeholder hanya jika env kosong agar modul tidak crash saat import,
// lalu App.tsx akan menampilkan layar panduan konfigurasi yang jelas.
const safeConfig = isFirebaseConfigured
  ? firebaseConfig
  : {
      apiKey: 'missing-api-key',
      authDomain: 'missing.firebaseapp.com',
      projectId: 'missing-project',
      appId: '1:000:web:000',
    };

export const app: FirebaseApp =
  getApps().length > 0 ? getApp() : initializeApp(safeConfig);

export const auth: Auth = getAuth(app);
if (isFirebaseConfigured) {
  setPersistence(auth, browserLocalPersistence).catch((err) => {
    console.warn('[SHEEV] Gagal mengatur persistence auth:', err);
  });
}

export const db: Firestore = getFirestore(app);

let analyticsInstance: Analytics | null = null;

export const initAnalyticsSafely = async (): Promise<Analytics | null> => {
  if (!isFirebaseConfigured) return null;
  if (analyticsInstance) return analyticsInstance;
  try {
    const supported = await isSupported();
    if (supported && firebaseConfig.measurementId) {
      analyticsInstance = getAnalytics(app);
      return analyticsInstance;
    }
  } catch (err) {
    console.info('[SHEEV] Firebase Analytics tidak aktif pada lingkungan ini:', err);
  }
  return null;
};

void initAnalyticsSafely();
