export type FuelType = "benzin" | "dizel" | "lpg";

export type FuelRecord = {
  id: string;
  vehicleId: string;

  fuelType: FuelType;
  stationName?: string;

  date: string;

  // Yeni kilometre alanları
  startKm?: number;
  endKm?: number | null;

  // Eski kayıtlarla uyumluluk
  currentKm: number;

  liters: number;
  pricePerLiter: number;
  totalPrice: number;

  distanceSinceLastFill: number | null;
  consumptionPer100Km: number | null;

  notes: string;

  createdAt: string;
  updatedAt: string;
};
