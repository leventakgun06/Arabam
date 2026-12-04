export type VehicleProfile = {
  id: string;
  brand: string;
  model: string;
  modelYear: number;
  color: string;
  colorName: string;
  plate: string;
  currentKm?: number;
  trackingCurrentKm?: number;
  createdAt: string;
  updatedAt: string;
};

export type VehicleStorage = {
  vehicles: VehicleProfile[];
  activeVehicleId: string | null;
};

export type PreviewVehicle = {
  brand: string;
  model: string;
  modelYear: number;
  color: string;
  colorName: string;
  plate: string;
};