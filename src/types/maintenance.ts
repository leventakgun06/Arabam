export type MaintenanceCategory =
  | "engine-oil"
  | "oil-filter"
  | "air-filter"
  | "cabin-filter"
  | "fuel-filter"
  | "timing"
  | "transmission"
  | "brakes"
  | "cooling"
  | "battery"
  | "tires"
  | "spark-plugs";

export type TimingSystem = "belt" | "chain" | "unknown";

export type MaintenanceAlertSettings = {
  kmThreshold: number;
  daysThreshold: number;
  notificationsEnabled: boolean;
};

export type MaintenanceRecord = {
  id: string;
  vehicleId: string;

  // Eski kayıtlarla uyumluluk
  category?: MaintenanceCategory;

  // Servis fişi bilgileri
  title: string;
  serviceName?: string;

  performedAt: string;
  performedAtKm: number | null;

  partPrice?: number | null;
  laborPrice?: number | null;

  intervalKm: number | null;
  intervalMonths: number | null;

  nextDueAt: string | null;
  nextDueKm: number | null;

  alertSettings: MaintenanceAlertSettings;

  dateNotificationId?: string | null;

  timingSystem?: TimingSystem;
  notes: string;

  createdAt: string;
  updatedAt: string;
};
