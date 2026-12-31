import {
  createUserWithEmailAndPassword,
  GoogleAuthProvider,
  sendPasswordResetEmail,
  signInWithEmailAndPassword,
  signInWithPopup,
  signOut,
  updateProfile,
  type UserCredential,
} from 'firebase/auth';
import { FirebaseError } from 'firebase/app';
import { auth } from '../firebase/firebase';
import { syncUserProfile } from './userService';

const googleProvider = new GoogleAuthProvider();
googleProvider.setCustomParameters({
  prompt: 'select_account',
});

/**
 * Mengubah kode error Firebase Auth menjadi pesan Bahasa Indonesia yang jelas.
 */
export function mapAuthError(error: unknown): string {
  if (error instanceof FirebaseError) {
    switch (error.code) {
      case 'auth/invalid-email':
        return 'Format alamat email tidak valid.';
      case 'auth/user-disabled':
        return 'Akun ini telah dinonaktifkan. Hubungi administrator.';
      case 'auth/user-not-found':
      case 'auth/wrong-password':
      case 'auth/invalid-credential':
        return 'Email atau kata sandi yang Anda masukkan salah.';
      case 'auth/email-already-in-use':
        return 'Email ini sudah terdaftar. Silakan masuk atau gunakan email lain.';
      case 'auth/weak-password':
        return 'Kata sandi terlalu lemah. Gunakan minimal 6 karakter.';
      case 'auth/too-many-requests':
        return 'Terlalu banyak percobaan gagal. Silakan tunggu beberapa saat sebelum mencoba lagi.';
      case 'auth/popup-closed-by-user':
        return 'Jendela login Google ditutup sebelum proses selesai.';
      case 'auth/popup-blocked':
        return 'Pop-up login diblokir oleh browser. Izinkan pop-up untuk melanjutkan.';
      case 'auth/network-request-failed':
        return 'Koneksi internet bermasalah. Periksa jaringan Anda dan coba lagi.';
      case 'auth/operation-not-allowed':
        return 'Metode login ini belum diaktifkan di Firebase Console.';
      default:
        return `Terjadi kesalahan autentikasi (${error.code}). Silakan coba lagi.`;
    }
  }
  if (error instanceof Error) {
    return error.message;
  }
  return 'Terjadi kesalahan yang tidak terduga. Silakan coba lagi.';
}

/**
 * Mendaftar akun baru menggunakan email dan kata sandi, lalu menyimpan profil ke Firestore.
 */
export async function registerWithEmail(
  fullName: string,
  email: string,
  password: string
): Promise<UserCredential> {
  const credential = await createUserWithEmailAndPassword(auth, email.trim(), password);
  await updateProfile(credential.user, {
    displayName: fullName.trim(),
  });
  await syncUserProfile(credential.user, fullName.trim());
  return credential;
}

/**
 * Masuk menggunakan email dan kata sandi.
 */
export async function loginWithEmail(
  email: string,
  password: string
): Promise<UserCredential> {
  const credential = await signInWithEmailAndPassword(auth, email.trim(), password);
  await syncUserProfile(credential.user);
  return credential;
}

/**
 * Masuk menggunakan akun Google.
 */
export async function loginWithGoogle(): Promise<UserCredential> {
  const credential = await signInWithPopup(auth, googleProvider);
  await syncUserProfile(credential.user);
  return credential;
}

/**
 * Mengirim email reset kata sandi.
 */
export async function resetPassword(email: string): Promise<void> {
  await sendPasswordResetEmail(auth, email.trim());
}

/**
 * Keluar dari sesi saat ini.
 */
export async function logoutUser(): Promise<void> {
  await signOut(auth);
}
