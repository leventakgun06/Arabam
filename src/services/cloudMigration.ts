import { getDoc, getDocs, setDoc } from "firebase/firestore";

import {
  getCloudUserId,
  getUserDocument,
  getVehicleDocument,
  getVehiclesCollection,
  getVehicleSubcollection,
  getVehicleSubdocument,
} from "@/services/cloudStorage";

import { getGuestExpenseRecords } from "@/services/expenseStorage";
import { getGuestFuelRecords } from "@/services/fuelStorage";
import { getGuestMaintenanceRecords } from "@/services/maintenanceStorage";
import { getGuestVehicleReminders } from "@/services/vehicleReminderStorage";
import { getGuestVehicleStorage } from "@/services/vehicleStorage";

type SubcollectionName = "maintenance" | "fuel" | "expenses" | "reminders";

type MigratableRecord = {
  vehicleId: string;
  id?: string;
  type?: string;
};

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

/**
 * Bir aracın kayıtlarını ilgili Firebase alt koleksiyonuna aktarır.
 * Daha önce aktarılmış kayıtların üzerine yazmaz.
 */
async function migrateSubcollection<T extends MigratableRecord>(
  uid: string,
  vehicleId: string,
  collectionName: SubcollectionName,
  records: T[],
): Promise<void> {
  if (records.length === 0) return;

  const collectionRef = getVehicleSubcollection(uid, vehicleId, collectionName);

  const snapshot = await getDocs(collectionRef);

  const existingRecordIds = new Set(snapshot.docs.map((item) => item.id));

  for (const record of records) {
    const recordId =
      collectionName === "reminders"
        ? String(record.type ?? "")
        : String(record.id ?? "");

    if (!recordId || existingRecordIds.has(recordId)) {
      continue;
    }

    await setDoc(
      getVehicleSubdocument(uid, vehicleId, collectionName, recordId),
      cleanForFirestore(record) as Record<string, unknown>,
    );

    existingRecordIds.add(recordId);
  }
}

/**
 * Kullanıcının açık onayıyla misafir verilerini Firebase'e aktarır.
 *
 * - Yalnızca doğrulanmış hesaba aktarım yapar.
 * - Buluttaki mevcut kayıtların üzerine yazmaz.
 * - Yarım kalan aktarım tekrar çalıştırılabilir.
 * - Misafir kayıtlarını cihazdan silmez.
 */
export async function migrateLocalDataToCloud(
  userConfirmed: boolean,
): Promise<boolean> {
  if (!userConfirmed) return false;

  const uid = getCloudUserId();

  if (!uid) return false;

  try {
    const guestStorage = await getGuestVehicleStorage();

    if (guestStorage.vehicles.length === 0) {
      return true;
    }

    const userRef = getUserDocument(uid);

    const [userSnapshot, cloudVehiclesSnapshot] = await Promise.all([
      getDoc(userRef),
      getDocs(getVehiclesCollection(uid)),
    ]);

    const existingVehicleIds = new Set(
      cloudVehiclesSnapshot.docs.map((item) => item.id),
    );

    for (const vehicle of guestStorage.vehicles) {
      // Araç bulutta yoksa oluştur.
      // Varsa mevcut bulut kaydını koru.
      if (!existingVehicleIds.has(vehicle.id)) {
        await setDoc(
          getVehicleDocument(uid, vehicle.id),
          cleanForFirestore(vehicle) as Record<string, unknown>,
        );

        existingVehicleIds.add(vehicle.id);
      }

      const [maintenanceRecords, fuelRecords, expenseRecords, reminderRecords] =
        await Promise.all([
          getGuestMaintenanceRecords(vehicle.id),
          getGuestFuelRecords(vehicle.id),
          getGuestExpenseRecords(vehicle.id),
          getGuestVehicleReminders(vehicle.id),
        ]);

      await migrateSubcollection(
        uid,
        vehicle.id,
        "maintenance",
        maintenanceRecords,
      );

      await migrateSubcollection(uid, vehicle.id, "fuel", fuelRecords);

      await migrateSubcollection(uid, vehicle.id, "expenses", expenseRecords);

      await migrateSubcollection(uid, vehicle.id, "reminders", reminderRecords);
    }

    const cloudActiveVehicleId = userSnapshot.exists()
      ? userSnapshot.data().activeVehicleId
      : null;

    const activeVehicleId =
      cloudActiveVehicleId && existingVehicleIds.has(cloudActiveVehicleId)
        ? cloudActiveVehicleId
        : guestStorage.activeVehicleId &&
            existingVehicleIds.has(guestStorage.activeVehicleId)
          ? guestStorage.activeVehicleId
          : (guestStorage.vehicles[0]?.id ?? null);

    // Bulutta seçili araç varsa onu koru.
    // Yoksa misafir hesabındaki aktif aracı kullan.
    if (
      !userSnapshot.exists() ||
      userSnapshot.data().activeVehicleId !== activeVehicleId
    ) {
      await setDoc(userRef, { activeVehicleId }, { merge: true });
    }

    return true;
  } catch (error) {
    console.error("Firebase veri aktarımı tamamlanamadı:", error);

    return false;
  }
}
