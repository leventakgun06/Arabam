import {
  createUserWithEmailAndPassword,
  onAuthStateChanged,
  reload,
  sendEmailVerification,
  sendPasswordResetEmail,
  signInWithEmailAndPassword,
  signOut,
  type User,
} from "firebase/auth";

import { auth } from "@/firebase/firebaseConfig";

// E-posta ve şifreyle kayıt
export async function registerWithEmail(email: string, password: string) {
  const normalizedEmail = email.trim().toLowerCase();

  const credential = await createUserWithEmailAndPassword(
    auth,
    normalizedEmail,
    password,
  );

  await sendEmailVerification(credential.user);

  return credential.user;
}

// E-posta ve şifreyle giriş
export async function loginWithEmail(email: string, password: string) {
  const normalizedEmail = email.trim().toLowerCase();

  const credential = await signInWithEmailAndPassword(
    auth,
    normalizedEmail,
    password,
  );

  return credential.user;
}

// Doğrulama e-postasını yeniden gönder
export async function resendVerificationEmail(user: User) {
  await sendEmailVerification(user);
}

// E-posta doğrulama durumunu yenile
export async function refreshEmailVerification(user: User) {
  await reload(user);
  return user.emailVerified;
}

// Şifre sıfırlama e-postası gönder
export async function resetPassword(email: string) {
  const normalizedEmail = email.trim().toLowerCase();

  await sendPasswordResetEmail(auth, normalizedEmail);
}

// Çıkış yap
export async function logout() {
  await signOut(auth);
}

// Kullanıcı oturum değişikliklerini dinle
export function observeAuthState(callback: (user: User | null) => void) {
  return onAuthStateChanged(auth, callback);
}
