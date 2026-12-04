
import { auth } from "@/firebase/firebaseConfig";
import type { VehicleReminderRecord } from "@/types/vehicleReminder";
import AsyncStorage from "@react-native-async-storage/async-storage";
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

const STORAGE_KEY = "@arabam/vehicle-reminders/v1";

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

async function readRecords(
  key: string,
): Promise<VehicleReminderRecord[]> {
  try {
    const storedData = await AsyncStorage.getItem(key);

    if (!storedData) return [];

    const parsed: unknown = JSON.parse(storedData);

    if (!Array.isArray(parsed)) return [];

    return parsed as VehicleReminderRecord[];
  } catch (error) {
    console.error("Araç hatırlatıcıları okunamadı:", error);
    return [];
  }
}

async function writeRecords(
  records: VehicleReminderRecord[],
): Promise<void> {
  await AsyncStorage.setItem(
    getStorageKey(),
    JSON.stringify(records),
  );
}

/**
 * Hatırlatıcıları getirir.
 * Doğrulanmış kullanıcıda Firebase önceliklidir.
 */
export async function getVehicleReminders(
  vehicleId: string,
): Promise<VehicleReminderRecord[]> {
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
      getVehicleSubcollection(uid, vehicleId, "reminders"),
    );

    const cloudRecords = snapshot.docs.map(
      (item) => item.data() as VehicleReminderRecord,
    );

    // Bulutta henüz hatırlatıcı yoksa UID'ye ait
    // yerel kayıtları ilk aktarım olarak kullan.
    if (cloudRecords.length === 0) {
      const localVehicleRecords = localRecords.filter(
        (record) => record.vehicleId === vehicleId,
      );

      if (localVehicleRecords.length > 0) {
        for (const reminder of localVehicleRecords) {
          await setDoc(
            getVehicleSubdocument(
              uid,
              vehicleId,
              "reminders",
              reminder.type,
            ),
            cleanForFirestore(reminder) as Record<string, unknown>,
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
      "Firebase hatırlatıcıları yüklenemedi. Yerel veriler kullanılacak:",
      error,
    );

    return localRecords.filter(
      (record) => record.vehicleId === vehicleId,
    );
  }
}

/**
 * Misafir alanındaki hatırlatıcıları getirir.
 * Yalnızca kullanıcının onayladığı veri aktarımında kullanılır.
 */
export async function getGuestVehicleReminders(
  vehicleId: string,
): Promise<VehicleReminderRecord[]> {
  const records = await readRecords(STORAGE_KEY);

  return records.filter(
    (record) => record.vehicleId === vehicleId,
  );
}

/**
 * Hatırlatıcıyı Firebase'e ve yerel önbelleğe kaydeder.
 * Aynı araç ve hatırlatıcı türü için mevcut kayıt güncellenir.
 */
export async function saveVehicleReminder(
  reminder: VehicleReminderRecord,
): Promise<void> {
  const uid = getCloudUserId();

  if (uid) {
    await setDoc(
      getVehicleSubdocument(
        uid,
        reminder.vehicleId,
        "reminders",
        reminder.type,
      ),
      cleanForFirestore(reminder) as Record<string, unknown>,
    );
  }

  const records = await readRecords(getStorageKey());

  const existingIndex = records.findIndex(
    (item) =>
      item.vehicleId === reminder.vehicleId &&
      item.type === reminder.type,
  );

  const updatedRecords = [...records];

  if (existingIndex >= 0) {
    updatedRecords[existingIndex] = reminder;
  } else {
    updatedRecords.push(reminder);
  }

  await writeRecords(updatedRecords);
}

/**
 * Belirli bir aracın belirli türdeki hatırlatıcısını siler.
 */
export async function deleteVehicleReminder(
  vehicleId: string,
  type: VehicleReminderRecord["type"],
): Promise<void> {
  const uid = getCloudUserId();

  if (uid) {
    await deleteDoc(
      getVehicleSubdocument(
        uid,
        vehicleId,
        "reminders",
        type,
      ),
    );
  }

  const records = await readRecords(getStorageKey());

  const updatedRecords = records.filter(
    (record) =>
      !(record.vehicleId === vehicleId && record.type === type),
  );

  await writeRecords(updatedRecords);
}

/**
 * Bir araca ait bütün hatırlatıcıları siler.
 */
export async function deleteVehicleRemindersByVehicle(
  vehicleId: string,
): Promise<void> {
  const uid = getCloudUserId();

  if (uid) {
    const snapshot = await getDocs(
      getVehicleSubcollection(uid, vehicleId, "reminders"),
    );

    for (const item of snapshot.docs) {
      await deleteDoc(item.ref);
    }
  }

  const records = await readRecords(getStorageKey());

  const updatedRecords = records.filter(
    (reminder) => reminder.vehicleId !== vehicleId,
  );

  await writeRecords(updatedRecords);
}
