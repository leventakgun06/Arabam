import type { MaintenanceCategory } from "@/types/maintenance";

import type { MaintenanceAlertSettings } from "@/types/maintenance";

export const DEFAULT_MAINTENANCE_ALERT_SETTINGS: MaintenanceAlertSettings = {
  kmThreshold: 1000,
  daysThreshold: 30,
  notificationsEnabled: true,
};


export type MaintenanceCategoryInfo = {
  id: MaintenanceCategory;
  title: string;
  description: string;
};

export const MAINTENANCE_CATEGORIES: MaintenanceCategoryInfo[] = [
  {
    id: "engine-oil",
    title: "Motor Yağı",
    description: "Motor yağı değişim takibi",
  },
  {
    id: "oil-filter",
    title: "Yağ Filtresi",
    description: "Yağ filtresi değişim takibi",
  },
  {
    id: "air-filter",
    title: "Hava Filtresi",
    description: "Motor hava filtresi",
  },
  {
    id: "cabin-filter",
    title: "Polen Filtresi",
    description: "Klima ve kabin filtresi",
  },
  {
    id: "fuel-filter",
    title: "Yakıt Filtresi",
    description: "Yakıt filtresi değişim takibi",
  },
  {
    id: "timing",
    title: "Triger Sistemi",
    description: "Kayış veya zincir kontrolü",
  },
  {
    id: "transmission",
    title: "Şanzıman Yağı",
    description: "Şanzıman bakım takibi",
  },
  {
    id: "brakes",
    title: "Fren Sistemi",
    description: "Balata, disk ve fren hidroliği",
  },
  {
    id: "cooling",
    title: "Soğutma Sistemi",
    description: "Antifriz ve soğutma sıvısı",
  },
  {
    id: "battery",
    title: "Akü",
    description: "Akü yaşı ve durum takibi",
  },
  {
    id: "tires",
    title: "Lastikler",
    description: "Lastik kontrolü ve değişimi",
  },
  {
    id: "spark-plugs",
    title: "Bujiler",
    description: "Buji değişim takibi",
  },
];
