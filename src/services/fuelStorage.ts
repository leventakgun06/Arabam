
import type { FuelRecord } from "@/types/fuel";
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
import { getVehicleStorage } from "@/services/vehicleStorage";

const STORAGE_KEY = "@arabam/fuel/v1";

function getStorageKey(): string {
  const uid = auth.currentUser?.uid;
  return uid ? `${STORAGE_KEY}/users/${uid}` : STORAGE_KEY;
}

function calculateFuelMetrics(records: FuelRecord[]): FuelRecord[] {
  return records.map((record) => {
    if (record.startKm === undefined) {
      return record;
    }

    const startKm = Number(record.startKm);
    const endKm = Number(record.endKm);
    const liters = Number(record.liters);

    const isValid =
      Number.isFinite(startKm) &&
      Number.isFinite(endKm) &&
      endKm > startKm &&
      Number.isFinite(liters) &&
      liters > 0;

    if (!isValid) {
      return {
        ...record,
        distanceSinceLastFill: null,
        consumptionPer100Km: null,
      };
    }

    const distance = endKm - startKm;

    return {
      ...record,
      distanceSinceLastFill: distance,
      consumptionPer100Km: (liters / distance) * 100,
    };
  });
}

async function readRecords(key: string): Promise<FuelRecord[]> {
  try {
    const storedData = await AsyncStorage.getItem(key);

    if (!storedData) return [];

    const parsed: unknown = JSON.parse(storedData);

    if (!Array.isArray(parsed)) return [];

    return parsed.filter(
      (record): record is FuelRecord =>
        typeof record === "object" &&
        record !== null &&
        "id" in record &&
        "vehicleId" in record,
    );
  } catch (error) {
    console.error("Yakıt kayıtları okunamadı:", error);
    return [];
  }
}

async function writeRecords(records: FuelRecord[]): Promise<void> {
  await AsyncStorage.setItem(
    getStorageKey(),
    JSON.stringify(records),
  );
}

function sortRecords(records: FuelRecord[]): FuelRecord[] {
  return [...records].sort(
    (a, b) =>
      new Date(b.date).getTime() - new Date(a.date).getTime(),
  );
}

/**
 * Yakıt kayıtlarını getirir.
 * Doğrulanmış kullanıcıda Firebase önceliklidir.
 */
export async function getFuelRecords(
  vehicleId: string,
): Promise<FuelRecord[]> {
  const uid = getCloudUserId();

  if (!uid) {
    const records = await readRecords(getStorageKey());

    return sortRecords(
      calculateFuelMetrics(
        records.filter((record) => record.vehicleId === vehicleId),
      ),
    );
  }

  const localRecords = await readRecords(getStorageKey());

  try {
    const snapshot = await getDocs(
      getVehicleSubcollection(uid, vehicleId, "fuel"),
    );

    const cloudRecords = calculateFuelMetrics(
      snapshot.docs.map((item) => item.data() as FuelRecord),
    );

    // Bulutta henüz kayıt yoksa UID'ye ait yerel kayıtları aktar.
    if (cloudRecords.length === 0) {
      const localVehicleRecords = localRecords.filter(
        (record) => record.vehicleId === vehicleId,
      );

      if (localVehicleRecords.length > 0) {
        const calculatedRecords = calculateFuelMetrics(localVehicleRecords);

        for (const record of calculatedRecords) {
          await setDoc(
            getVehicleSubdocument(uid, vehicleId, "fuel", record.id),
            record as unknown as Record<string, unknown>,
          );
        }

        return sortRecords(calculatedRecords);
      }
    }

    const otherVehicleRecords = localRecords.filter(
      (record) => record.vehicleId !== vehicleId,
    );

    await writeRecords([
      ...otherVehicleRecords,
      ...cloudRecords,
    ]);

    return sortRecords(cloudRecords);
  } catch (error) {
    console.error(
      "Firebase yakıt kayıtları yüklenemedi. Yerel veriler kullanılacak:",
      error,
    );

    return sortRecords(
      calculateFuelMetrics(
        localRecords.filter((record) => record.vehicleId === vehicleId),
      ),
    );
  }
}

/**
 * Misafir alanındaki yakıt kayıtlarını getirir.
 * Kullanıcının onayladığı veri aktarımında kullanılır.
 */
export async function getGuestFuelRecords(
  vehicleId: string,
): Promise<FuelRecord[]> {
  const records = await readRecords(STORAGE_KEY);

  return sortRecords(
    calculateFuelMetrics(
      records.filter((record) => record.vehicleId === vehicleId),
    ),
  );
}

/**
 * Yakıt kaydını Firebase'e ve yerel önbelleğe kaydeder.
 */
export async function saveFuelRecord(
  record: FuelRecord,
): Promise<void> {
  const uid = getCloudUserId();
  const records = await readRecords(getStorageKey());

  const vehicleRecords = records.filter(
    (item) => item.vehicleId === record.vehicleId && item.id !== record.id,
  );

  const otherRecords = records.filter(
    (item) => item.vehicleId !== record.vehicleId,
  );

  const updatedVehicleRecords = calculateFuelMetrics([
    ...vehicleRecords,
    record,
  ]);

  const updatedRecord = updatedVehicleRecords.find(
    (item) => item.id === record.id,
  );

  if (!updatedRecord) {
    throw new Error("Yakıt kaydı hazırlanamadı.");
  }

  // Doğrulanmış kullanıcıda önce Firebase'e yaz.
  if (uid) {
    await setDoc(
      getVehicleSubdocument(
        uid,
        record.vehicleId,
        "fuel",
        record.id,
      ),
      updatedRecord as unknown as Record<string, unknown>,
    );
  }

  await writeRecords([
    ...otherRecords,
    ...updatedVehicleRecords,
  ]);
}

/**
 * Yakıt kaydını Firebase'den ve yerel alandan siler.
 */
export async function deleteFuelRecord(
  recordId: string,
): Promise<void> {
  const uid = getCloudUserId();
  const records = await readRecords(getStorageKey());

  if (uid) {
    const vehicleStorage = await getVehicleStorage();

    for (const vehicle of vehicleStorage.vehicles) {
      await deleteDoc(
        getVehicleSubdocument(
          uid,
          vehicle.id,
          "fuel",
          recordId,
        ),
      );
    }
  }

  const updatedRecords = calculateFuelMetrics(
    records.filter((record) => record.id !== recordId),
  );

  await writeRecords(updatedRecords);
}

/**
 * Bir araca ait bütün yakıt kayıtlarını siler.
 */
export async function deleteFuelRecordsByVehicle(
  vehicleId: string,
): Promise<void> {
  const uid = getCloudUserId();

  if (uid) {
    const snapshot = await getDocs(
      getVehicleSubcollection(uid, vehicleId, "fuel"),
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
