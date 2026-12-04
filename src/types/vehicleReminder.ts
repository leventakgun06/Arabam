export type VehicleReminderType = "inspection" | "insurance";

export type VehicleReminderRecord = {
  id: string;
  vehicleId: string;
  type: VehicleReminderType;
  dueDate: string;
  daysBefore: number;
  notificationId: string | null;
  createdAt: string;
  updatedAt: string;
};
