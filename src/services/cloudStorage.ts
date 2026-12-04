import { auth, db } from "@/firebase/firebaseConfig";
import {
  collection,
  doc,
  type CollectionReference,
  type DocumentData,
  type DocumentReference,
} from "firebase/firestore";

/**
 * Firebase'in kayıtlı oturumu geri yüklemesini bekler.
 * Oturum hazır olmadan yerel veri anahtarı seçilmesini önler.
 */
export async function waitForAuthReady(): Promise<void> {
  await auth.authStateReady();
}

/**
 * Yalnızca e-posta adresi doğrulanmış kullanıcıların
 * bulut verilerine erişmesine izin verir.
 */
export function getCloudUserId(): string | null {
  const user = auth.currentUser;

  if (!user || !user.emailVerified) {
    return null;
  }

  return user.uid;
}

/**
 * Kullanıcının ana Firestore belgesi.
 * users/{uid}
 */
export function getUserDocument(uid: string): DocumentReference<DocumentData> {
  return doc(db, "users", uid);
}

/**
 * Kullanıcının araç koleksiyonu.
 * users/{uid}/vehicles
 */
export function getVehiclesCollection(
  uid: string,
): CollectionReference<DocumentData> {
  return collection(db, "users", uid, "vehicles");
}

/**
 * Belirli bir aracın belgesi.
 * users/{uid}/vehicles/{vehicleId}
 */
export function getVehicleDocument(
  uid: string,
  vehicleId: string,
): DocumentReference<DocumentData> {
  return doc(db, "users", uid, "vehicles", vehicleId);
}

/**
 * Araç altındaki veri koleksiyonları.
 */
export function getVehicleSubcollection(
  uid: string,
  vehicleId: string,
  subcollectionName: "maintenance" | "fuel" | "expenses" | "reminders",
): CollectionReference<DocumentData> {
  return collection(db, "users", uid, "vehicles", vehicleId, subcollectionName);
}

/**
 * Araç altındaki tek bir kayıt belgesi.
 */
export function getVehicleSubdocument(
  uid: string,
  vehicleId: string,
  subcollectionName: "maintenance" | "fuel" | "expenses" | "reminders",
  recordId: string,
): DocumentReference<DocumentData> {
  return doc(
    db,
    "users",
    uid,
    "vehicles",
    vehicleId,
    subcollectionName,
    recordId,
  );
}
