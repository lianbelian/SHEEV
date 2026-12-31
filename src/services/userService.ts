import { doc, getDoc, serverTimestamp, setDoc } from 'firebase/firestore';
import type { User } from 'firebase/auth';
import { db } from '../firebase/firebase';
import type { UserProfile } from '../types/models';

/**
 * Membuat atau memperbarui dokumen profil pengguna di Firestore (users/{uid})
 * secara otomatis menggunakan merge agar data yang sudah ada tidak tertimpa.
 */
export async function syncUserProfile(
  user: User,
  overrideDisplayName?: string
): Promise<UserProfile> {
  const userRef = doc(db, 'users', user.uid);
  const existingSnap = await getDoc(userRef);

  const resolvedName =
    overrideDisplayName?.trim() ||
    user.displayName?.trim() ||
    user.email?.split('@')[0] ||
    'Pengguna SHEEV';

  const resolvedEmail = user.email || '';
  const resolvedPhoto = user.photoURL || null;

  if (!existingSnap.exists()) {
    const newProfileData = {
      uid: user.uid,
      displayName: resolvedName,
      email: resolvedEmail,
      photoURL: resolvedPhoto,
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    };
    await setDoc(userRef, newProfileData, { merge: true });
  } else {
    // Perbarui field yang relevan tanpa menimpa createdAt atau data kustom lain
    const updatePayload: Record<string, unknown> = {
      uid: user.uid,
      email: resolvedEmail,
      updatedAt: serverTimestamp(),
    };
    if (overrideDisplayName?.trim()) {
      updatePayload.displayName = overrideDisplayName.trim();
    } else if (!existingSnap.data()?.displayName) {
      updatePayload.displayName = resolvedName;
    }
    if (resolvedPhoto && !existingSnap.data()?.photoURL) {
      updatePayload.photoURL = resolvedPhoto;
    }
    await setDoc(userRef, updatePayload, { merge: true });
  }

  const latestSnap = await getDoc(userRef);
  const data = latestSnap.data();

  return {
    uid: user.uid,
    displayName: (data?.displayName as string) || resolvedName,
    email: (data?.email as string) || resolvedEmail,
    photoURL: (data?.photoURL as string | null) ?? resolvedPhoto,
    createdAt: data?.createdAt,
    updatedAt: data?.updatedAt,
  };
}
