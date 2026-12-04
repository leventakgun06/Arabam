import { doc, getDoc, serverTimestamp, setDoc } from "firebase/firestore";

import { db } from "@/firebase/firebaseConfig";
import type { User } from "firebase/auth";

// Kullanıcı profilini oluştur veya güncelle
export async function saveUserProfile(user: User) {
  const userRef = doc(db, "users", user.uid);
  const userSnapshot = await getDoc(userRef);

  const profileData = {
    uid: user.uid,
    email: user.email,
    emailVerified: user.emailVerified,
    updatedAt: serverTimestamp(),
    ...(!userSnapshot.exists() && {
      createdAt: serverTimestamp(),
    }),
  };

  await setDoc(userRef, profileData, { merge: true });
}

// Kullanıcı profilini getir
export async function getUserProfile(uid: string) {
  const userRef = doc(db, "users", uid);
  const userSnapshot = await getDoc(userRef);

  if (!userSnapshot.exists()) {
    return null;
  }

  return userSnapshot.data();
}
