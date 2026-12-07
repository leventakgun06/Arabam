import { auth } from "@/firebase/firebaseConfig";
import {
  getCloudUserId,
  getUserDocument,
  getVehicleDocument,
  getVehiclesCollection,
  getVehicleSubcollection,
  waitForAuthReady,
} from "@/services/cloudStorage";
import type {
  PreviewVehicle,
  VehicleProfile,
  VehicleStorage,
} from "@/types/vehicle";
import AsyncStorage from "@react-native-async-storage/async-storage";
import { deleteDoc, getDoc, getDocs, setDoc } from "firebase/firestore";

const STORAGE_KEY = "@arabam/vehicles/v1";
const PREVIEW_VEHICLE_KEY = "@arabam/preview-vehicle/v1";

const EMPTY_STORAGE: VehicleStorage = {
  vehicles: [],
  activeVehicleId: null,
};

/**
 * Oturum açmış her kullanıcıya ayrı yerel alan.
 * Doğrulanmamış hesaplar da misafir alanına karışmaz.
 */
function getStorageKey(): string {
  const uid = auth.currentUser?.uid;

  return uid ? `${STORAGE_KEY}/users/${uid}` : STORAGE_KEY;
}

async function readStorage(key: string): Promise<VehicleStorage> {
  try {
    const storedData = await AsyncStorage.getItem(key);

    if (!storedData) {
      return { ...EMPTY_STORAGE };
    }

    const parsed: unknown = JSON.parse(storedData);

    if (
      typeof parsed !== "object" ||
      parsed === null ||
      !("vehicles" in parsed) ||
      !Array.isArray(parsed.vehicles)
    ) {
      return { ...EMPTY_STORAGE };
    }

    const data = parsed as VehicleStorage;

    const activeVehicleId =
      data.activeVehicleId &&
      data.vehicles.some((vehicle) => vehicle.id === data.activeVehicleId)
        ? data.activeVehicleId
        : (data.vehicles[0]?.id ?? null);

    return {
      vehicles: data.vehicles,
      activeVehicleId,
    };
  } catch (error) {
    console.error("Araç bilgileri okunamadı:", error);
    return { ...EMPTY_STORAGE };
  }
}

async function writeStorage(
  storage: VehicleStorage,
  key: string = getStorageKey(),
): Promise<void> {
  await AsyncStorage.setItem(key, JSON.stringify(storage));
}

/**
 * Firestore'dan araçları yükler.
 * Firebase erişilemezse yerel önbellek korunur.
 */
export async function getVehicleStorage(): Promise<VehicleStorage> {
  await waitForAuthReady();

  const storageKey = getStorageKey();
  const uid = getCloudUserId();

  if (!uid) {
    return readStorage(storageKey);
  }

  const localStorage = await readStorage(storageKey);

  try {
    const [vehiclesSnapshot, userSnapshot] = await Promise.all([
      getDocs(getVehiclesCollection(uid)),
      getDoc(getUserDocument(uid)),
    ]);

    const cloudVehicles = vehiclesSnapshot.docs.map(
      (item) => item.data() as VehicleProfile,
    );

    // Bulutta henüz araç yoksa UID'ye ait yerel araçları koru
    // ve kullanıcının hesabına kaydet.
    if (cloudVehicles.length === 0 && localStorage.vehicles.length > 0) {
      for (const vehicle of localStorage.vehicles) {
        await setDoc(getVehicleDocument(uid, vehicle.id), vehicle);
      }

      await setDoc(
        getUserDocument(uid),
        { activeVehicleId: localStorage.activeVehicleId },
        { merge: true },
      );

      return localStorage;
    }

    const cloudActiveVehicleId = userSnapshot.exists()
      ? userSnapshot.data().activeVehicleId
      : null;

    const activeVehicleId =
      cloudActiveVehicleId &&
      cloudVehicles.some((vehicle) => vehicle.id === cloudActiveVehicleId)
        ? cloudActiveVehicleId
        : (cloudVehicles[0]?.id ?? null);

    const updatedStorage: VehicleStorage = {
      vehicles: cloudVehicles,
      activeVehicleId,
    };

    await writeStorage(updatedStorage, storageKey);

    if (
      !userSnapshot.exists() ||
      userSnapshot.data().activeVehicleId !== activeVehicleId
    ) {
      await setDoc(getUserDocument(uid), { activeVehicleId }, { merge: true });
    }

    return updatedStorage;
  } catch (error) {
    console.error(
      "Firebase araçları yüklenemedi. Yerel veriler kullanılacak:",
      error,
    );

    return localStorage;
  }
}

export async function saveVehicle(vehicle: VehicleProfile): Promise<void> {
  await waitForAuthReady();

  const storageKey = getStorageKey();
  const uid = getCloudUserId();

  const storage = await readStorage(storageKey);

  const existingIndex = storage.vehicles.findIndex(
    (item) => item.id === vehicle.id,
  );

  const vehicles = [...storage.vehicles];

  if (existingIndex >= 0) {
    vehicles[existingIndex] = vehicle;
  } else {
    vehicles.push(vehicle);
  }

  const activeVehicleId =
    storage.activeVehicleId &&
    vehicles.some((item) => item.id === storage.activeVehicleId)
      ? storage.activeVehicleId
      : vehicle.id;

  const updatedStorage: VehicleStorage = {
    vehicles,
    activeVehicleId,
  };

  // Önce yerel önbelleğe kaydet.
  await writeStorage(updatedStorage, storageKey);

  if (uid) {
    const cloudVehicle = Object.fromEntries(
      Object.entries(vehicle).filter(([, value]) => value !== undefined),
    );

    await setDoc(getVehicleDocument(uid, vehicle.id), cloudVehicle);
  }
}

export async function getActiveVehicle(): Promise<VehicleProfile | null> {
  const storage = await getVehicleStorage();

  return (
    storage.vehicles.find(
      (vehicle) => vehicle.id === storage.activeVehicleId,
    ) ?? null
  );
}

export async function setActiveVehicle(vehicleId: string): Promise<void> {
  await waitForAuthReady();
  const storage = await readStorage(getStorageKey());

  const exists = storage.vehicles.some((vehicle) => vehicle.id === vehicleId);

  if (!exists) {
    throw new Error("Araç kaydı bulunamadı.");
  }

  const updatedStorage: VehicleStorage = {
    ...storage,
    activeVehicleId: vehicleId,
  };

  await writeStorage(updatedStorage);

  const uid = getCloudUserId();

  if (uid) {
    await setDoc(
      getUserDocument(uid),
      { activeVehicleId: vehicleId },
      { merge: true },
    );
  }
}

/**
 * Aracı ve ona bağlı tüm Firebase alt kayıtlarını siler.
 */
async function deleteVehicleFromCloud(
  uid: string,
  vehicleId: string,
): Promise<void> {
  const subcollections = [
    "maintenance",
    "fuel",
    "expenses",
    "reminders",
  ] as const;

  for (const name of subcollections) {
    const snapshot = await getDocs(
      getVehicleSubcollection(uid, vehicleId, name),
    );

    for (const item of snapshot.docs) {
      await deleteDoc(item.ref);
    }
  }

  await deleteDoc(getVehicleDocument(uid, vehicleId));
}

export async function deleteVehicle(vehicleId: string): Promise<void> {
  await waitForAuthReady();
  const storage = await readStorage(getStorageKey());

  const vehicles = storage.vehicles.filter(
    (vehicle) => vehicle.id !== vehicleId,
  );

  const activeVehicleId =
    storage.activeVehicleId === vehicleId
      ? (vehicles[0]?.id ?? null)
      : storage.activeVehicleId;

  const updatedStorage: VehicleStorage = {
    vehicles,
    activeVehicleId,
  };

  const uid = getCloudUserId();

  if (uid) {
    await deleteVehicleFromCloud(uid, vehicleId);

    await setDoc(getUserDocument(uid), { activeVehicleId }, { merge: true });
  }
  await writeStorage(updatedStorage);
}

export async function savePreviewVehicle(
  vehicle: PreviewVehicle,
): Promise<void> {
  await AsyncStorage.setItem(PREVIEW_VEHICLE_KEY, JSON.stringify(vehicle));
}

export async function getPreviewVehicle(): Promise<PreviewVehicle | null> {
  try {
    const storedData = await AsyncStorage.getItem(PREVIEW_VEHICLE_KEY);

    if (!storedData) {
      return null;
    }

    return JSON.parse(storedData) as PreviewVehicle;
  } catch (error) {
    console.error("Ön izleme araç bilgileri okunamadı:", error);
    return null;
  }
}

export async function deletePreviewVehicle(): Promise<void> {
  await AsyncStorage.removeItem(PREVIEW_VEHICLE_KEY);
}
