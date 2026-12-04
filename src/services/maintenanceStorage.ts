import { auth } from "@/firebase/firebaseConfig";
import {
  getCloudUserId,
  getVehicleSubcollection,
  getVehicleSubdocument,
} from "@/services/cloudStorage";
import type { MaintenanceRecord } from "@/types/maintenance";
import AsyncStorage from "@react-native-async-storage/async-storage";
import { deleteDoc, getDocs, setDoc } from "firebase/firestore";

const STORAGE_KEY = "@arabam/maintenance/v1";

export const DEFAULT_MAINTENANCE_ALERT_SETTINGS = {
  kmThreshold: 1000,
  daysThreshold: 30,
  notificationsEnabled: true,
};

function getStorageKey(): string {
  const uid = auth.currentUser?.uid;
  return uid ? `${STORAGE_KEY}/users/${uid}` : STORAGE_KEY;
}

function normalizeRecord(record: MaintenanceRecord): MaintenanceRecord {
  return {
    ...record,
    alertSettings: {
      ...DEFAULT_MAINTENANCE_ALERT_SETTINGS,
      ...record.alertSettings,
    },
  };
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

async function readRecords(key: string): Promise<MaintenanceRecord[]> {
  try {
    const storedData = await AsyncStorage.getItem(key);

    if (!storedData) return [];

    const parsed: unknown = JSON.parse(storedData);

    if (!Array.isArray(parsed)) return [];

    return parsed
      .filter(
        (record): record is MaintenanceRecord =>
          typeof record === "object" &&
          record !== null &&
          "id" in record &&
          "vehicleId" in record,
      )
      .map(normalizeRecord);
  } catch (error) {
    console.error("Bakım kayıtları okunamadı:", error);
    return [];
  }
}

async function writeRecords(records: MaintenanceRecord[]): Promise<void> {
  await AsyncStorage.setItem(getStorageKey(), JSON.stringify(records));
}

/**
 * Bakım kayıtlarını getirir.
 * Doğrulanmış kullanıcıda Firebase önceliklidir.
 */
export async function getMaintenanceRecords(
  vehicleId: string,
): Promise<MaintenanceRecord[]> {
  const uid = getCloudUserId();

  if (!uid) {
    const records = await readRecords(getStorageKey());
    return records.filter((record) => record.vehicleId === vehicleId);
  }

  const localRecords = await readRecords(getStorageKey());

  try {
    const snapshot = await getDocs(
      getVehicleSubcollection(uid, vehicleId, "maintenance"),
    );

    const cloudRecords = snapshot.docs.map((item) =>
      normalizeRecord(item.data() as MaintenanceRecord),
    );

    // Bulutta henüz bakım kaydı yoksa UID'ye ait
    // yerel kayıtları ilk aktarım olarak kullan.
    if (cloudRecords.length === 0) {
      const localVehicleRecords = localRecords.filter(
        (record) => record.vehicleId === vehicleId,
      );

      if (localVehicleRecords.length > 0) {
        for (const record of localVehicleRecords) {
          await setDoc(
            getVehicleSubdocument(uid, vehicleId, "maintenance", record.id),
            cleanForFirestore(record) as Record<string, unknown>,
          );
        }

        return localVehicleRecords;
      }
    }

    const otherVehicleRecords = localRecords.filter(
      (record) => record.vehicleId !== vehicleId,
    );

    const updatedRecords = [...otherVehicleRecords, ...cloudRecords];

    await writeRecords(updatedRecords);

    return cloudRecords;
  } catch (error) {
    console.error(
      "Firebase bakım kayıtları yüklenemedi. Yerel veriler kullanılacak:",
      error,
    );

    return localRecords.filter((record) => record.vehicleId === vehicleId);
  }
}

/**
 * Misafir alanındaki bakım kayıtlarını getirir.
 * Yalnızca kullanıcının onayladığı veri aktarımında kullanılır.
 */
export async function getGuestMaintenanceRecords(
  vehicleId: string,
): Promise<MaintenanceRecord[]> {
  const records = await readRecords(STORAGE_KEY);

  return records.filter((record) => record.vehicleId === vehicleId);
}

/**
 * Bakım kaydını yerel alana ve doğrulanmış kullanıcının
 * Firebase hesabına kaydeder.
 */
export async function saveMaintenanceRecord(
  record: MaintenanceRecord,
): Promise<void> {
  const normalizedRecord = normalizeRecord(record);
  const uid = getCloudUserId();

  // Doğrulanmış kullanıcıda önce Firebase'e yaz.
  if (uid) {
    await setDoc(
      getVehicleSubdocument(uid, record.vehicleId, "maintenance", record.id),
      cleanForFirestore(normalizedRecord) as Record<string, unknown>,
    );
  }

  const records = await readRecords(getStorageKey());

  const existingIndex = records.findIndex(
    (item) =>
      item.id === normalizedRecord.id &&
      item.vehicleId === normalizedRecord.vehicleId,
  );

  const updatedRecords = [...records];

  if (existingIndex >= 0) {
    updatedRecords[existingIndex] = normalizedRecord;
  } else {
    updatedRecords.push(normalizedRecord);
  }

  await writeRecords(updatedRecords);
}

/**
 * Bakım kaydını Firebase'den ve yerel alandan siler.
 */
export async function deleteMaintenanceRecord(recordId: string): Promise<void> {
  const uid = getCloudUserId();
  const records = await readRecords(getStorageKey());

  const matchingRecords = records.filter((record) => record.id === recordId);

  if (uid) {
    for (const record of matchingRecords) {
      await deleteDoc(
        getVehicleSubdocument(uid, record.vehicleId, "maintenance", recordId),
      );
    }
  }

  const updatedRecords = records.filter((record) => record.id !== recordId);

  await writeRecords(updatedRecords);
}
