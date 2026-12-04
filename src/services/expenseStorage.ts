
import type { ExpenseRecord } from "@/types/expense";
import AsyncStorage from "@react-native-async-storage/async-storage";
import { auth } from "@/firebase/firebaseConfig";
import {
  deleteDoc,
  getDocs,
  setDoc,
} from "firebase/firestore";
import {
  getCloudUserId,
  getVehicleSubcollection,
  getVehicleSubdocument,
} from "@/services/cloudStorage";

const STORAGE_KEY = "@arabam/expenses/v1";

function getStorageKey(): string {
  const uid = auth.currentUser?.uid;

  return uid ? `${STORAGE_KEY}/users/${uid}` : STORAGE_KEY;
}

function cleanForFirestore(value: unknown): unknown {
  if (Array.isArray(value)) {
    return value.map(cleanForFirestore);
  }

  if (typeof value === "object" && value !== null) {
    return Object.fromEntries(
      Object.entries(value)
        .filter(([, item]) => item !== undefined)
        .map(([key, item]) => [key, cleanForFirestore(item)]),
    );
  }

  return value;
}

async function readRecords(key: string): Promise<ExpenseRecord[]> {
  try {
    const stored = await AsyncStorage.getItem(key);

    if (!stored) return [];

    const parsed: unknown = JSON.parse(stored);

    return Array.isArray(parsed)
      ? (parsed as ExpenseRecord[])
      : [];
  } catch (error) {
    console.error("Masraf kayıtları alınamadı:", error);
    return [];
  }
}

async function writeRecords(records: ExpenseRecord[]): Promise<void> {
  await AsyncStorage.setItem(
    getStorageKey(),
    JSON.stringify(records),
  );
}

/**
 * Masraf kayıtlarını getirir.
 * Doğrulanmış kullanıcıda Firebase önceliklidir.
 */
export async function getExpenseRecords(
  vehicleId: string,
): Promise<ExpenseRecord[]> {
  const uid = getCloudUserId();

  if (!uid) {
    const records = await readRecords(getStorageKey());

    return records.filter(
      (record) => record.vehicleId === vehicleId,
    );
  }

  const localRecords = await readRecords(getStorageKey());

  try {
    const snapshot = await getDocs(
      getVehicleSubcollection(uid, vehicleId, "expenses"),
    );

    const cloudRecords = snapshot.docs.map(
      (item) => item.data() as ExpenseRecord,
    );

    // Bulutta henüz masraf kaydı yoksa UID'ye ait
    // yerel kayıtları ilk aktarım olarak kullan.
    if (cloudRecords.length === 0) {
      const localVehicleRecords = localRecords.filter(
        (record) => record.vehicleId === vehicleId,
      );

      if (localVehicleRecords.length > 0) {
        for (const record of localVehicleRecords) {
          await setDoc(
            getVehicleSubdocument(
              uid,
              vehicleId,
              "expenses",
              record.id,
            ),
            cleanForFirestore(record) as Record<string, unknown>,
          );
        }

        return localVehicleRecords;
      }
    }

    const otherVehicleRecords = localRecords.filter(
      (record) => record.vehicleId !== vehicleId,
    );

    await writeRecords([
      ...otherVehicleRecords,
      ...cloudRecords,
    ]);

    return cloudRecords;
  } catch (error) {
    console.error(
      "Firebase masraf kayıtları yüklenemedi. Yerel veriler kullanılacak:",
      error,
    );

    return localRecords.filter(
      (record) => record.vehicleId === vehicleId,
    );
  }
}

/**
 * Misafir alanındaki masraf kayıtlarını getirir.
 * Yalnızca kullanıcının onayladığı veri aktarımında kullanılır.
 */
export async function getGuestExpenseRecords(
  vehicleId: string,
): Promise<ExpenseRecord[]> {
  const records = await readRecords(STORAGE_KEY);

  return records.filter(
    (record) => record.vehicleId === vehicleId,
  );
}

/**
 * Masraf kaydını Firebase'e ve yerel önbelleğe kaydeder.
 */
export async function saveExpenseRecord(
  record: ExpenseRecord,
): Promise<void> {
  try {
    const uid = getCloudUserId();

    // Doğrulanmış kullanıcıda önce Firebase'e yaz.
    if (uid) {
      await setDoc(
        getVehicleSubdocument(
          uid,
          record.vehicleId,
          "expenses",
          record.id,
        ),
        cleanForFirestore(record) as Record<string, unknown>,
      );
    }

    const records = await readRecords(getStorageKey());

    const index = records.findIndex(
      (item) =>
        item.id === record.id &&
        item.vehicleId === record.vehicleId,
    );

    const updatedRecords = [...records];

    if (index >= 0) {
      updatedRecords[index] = record;
    } else {
      updatedRecords.unshift(record);
    }

    await writeRecords(updatedRecords);
  } catch (error) {
    console.error("Masraf kaydı kaydedilemedi:", error);
    throw error;
  }
}

/**
 * Masraf kaydını Firebase'den ve yerel alandan siler.
 */
export async function deleteExpenseRecord(
  vehicleId: string,
  recordId: string,
): Promise<void> {
  try {
    const uid = getCloudUserId();

    // Önce Firebase'den sil.
    if (uid) {
      await deleteDoc(
        getVehicleSubdocument(
          uid,
          vehicleId,
          "expenses",
          recordId,
        ),
      );
    }

    const records = await readRecords(getStorageKey());

    const updatedRecords = records.filter(
      (record) =>
        !(record.vehicleId === vehicleId && record.id === recordId),
    );

    await writeRecords(updatedRecords);
  } catch (error) {
    console.error("Masraf kaydı silinemedi:", error);
    throw error;
  }
}

/**
 * Bir araca ait bütün masraf kayıtlarını siler.
 */
export async function deleteExpenseRecordsByVehicle(
  vehicleId: string,
): Promise<void> {
  const uid = getCloudUserId();

  if (uid) {
    const snapshot = await getDocs(
      getVehicleSubcollection(uid, vehicleId, "expenses"),
    );

    for (const item of snapshot.docs) {
      await deleteDoc(item.ref);
    }
  }

  const records = await readRecords(getStorageKey());

  const updatedRecords = records.filter(
    (record) => record.vehicleId !== vehicleId,
  );

  await writeRecords(updatedRecords);
}
