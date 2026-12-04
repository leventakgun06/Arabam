import * as Notifications from "expo-notifications";
import { Platform } from "react-native";

const MAINTENANCE_CHANNEL_ID = "maintenance-reminders";
const VEHICLE_REMINDER_CHANNEL_ID = "vehicle-reminders";

/**
 * Bildirim izinlerini ister ve Android kanallarını oluşturur.
 */
export async function requestNotificationPermission(): Promise<boolean> {
  try {
    if (Platform.OS === "android") {
      await Notifications.setNotificationChannelAsync(MAINTENANCE_CHANNEL_ID, {
        name: "Bakım Hatırlatmaları",
        importance: Notifications.AndroidImportance.HIGH,
        vibrationPattern: [0, 250, 250, 250],
        lightColor: "#168BFF",
      });

      await Notifications.setNotificationChannelAsync(
        VEHICLE_REMINDER_CHANNEL_ID,
        {
          name: "Araç Hatırlatmaları",
          importance: Notifications.AndroidImportance.HIGH,
          vibrationPattern: [0, 250, 250, 250],
          lightColor: "#168BFF",
        },
      );
    }

    const currentPermission = await Notifications.getPermissionsAsync();
    let finalStatus = currentPermission.status;

    if (finalStatus !== "granted") {
      const requestedPermission = await Notifications.requestPermissionsAsync();
      finalStatus = requestedPermission.status;
    }

    return finalStatus === "granted";
  } catch (error) {
    console.error("Bildirim izni alınamadı:", error);
    return false;
  }
}

/**
 * Bakım tarihinden belirlenen gün sayısı önce bildirim planlar.
 */
export async function scheduleMaintenanceNotification(
  title: string,
  dueDate: string,
  daysBefore: number = 30,
): Promise<string | null> {
  try {
    if (!Number.isInteger(daysBefore) || daysBefore < 0) return null;

    const reminderDate = new Date(dueDate);
    if (Number.isNaN(reminderDate.getTime())) return null;

    reminderDate.setHours(9, 0, 0, 0);
    reminderDate.setDate(reminderDate.getDate() - daysBefore);

    if (reminderDate.getTime() <= Date.now()) return null;

    return await Notifications.scheduleNotificationAsync({
      content: {
        title: "Bakım Hatırlatması",
        body: `${title} bakımının zamanı yaklaşıyor.`,
        sound: true,
        data: { type: "maintenance", title },
      },
      trigger: {
        type: Notifications.SchedulableTriggerInputTypes.DATE,
        date: reminderDate,
        ...(Platform.OS === "android"
          ? { channelId: MAINTENANCE_CHANNEL_ID }
          : {}),
      },
    });
  } catch (error) {
    console.error("BAKIM BİLDİRİMİ PLANLAMA HATASI:", error);
    return null;
  }
}

/**
 * Muayene veya sigorta için bildirim planlar.
 */
export async function scheduleVehicleReminderNotification(
  type: "inspection" | "insurance",
  dueDate: string,
  daysBefore: number = 30,
): Promise<string | null> {
  try {
    if (!Number.isInteger(daysBefore) || daysBefore < 0) return null;

    const reminderDate = new Date(dueDate);
    if (Number.isNaN(reminderDate.getTime())) return null;

    reminderDate.setHours(9, 0, 0, 0);
    reminderDate.setDate(reminderDate.getDate() - daysBefore);

    if (reminderDate.getTime() <= Date.now()) return null;

    const title =
      type === "inspection" ? "Muayene Hatırlatması" : "Sigorta Hatırlatması";

    const body =
      type === "inspection"
        ? "Araç muayenenizin bitiş tarihi yaklaşıyor."
        : "Araç sigortanızın bitiş tarihi yaklaşıyor.";

    return await Notifications.scheduleNotificationAsync({
      content: {
        title,
        body,
        sound: true,
        data: { type },
      },
      trigger: {
        type: Notifications.SchedulableTriggerInputTypes.DATE,
        date: reminderDate,
        ...(Platform.OS === "android"
          ? { channelId: VEHICLE_REMINDER_CHANNEL_ID }
          : {}),
      },
    });
  } catch (error) {
    console.error("ARAÇ HATIRLATICI BİLDİRİMİ PLANLAMA HATASI:", error);
    return null;
  }
}

/**
 * Daha önce planlanmış tek bir bildirimi iptal eder.
 */
export async function cancelMaintenanceNotification(
  notificationId: string,
): Promise<void> {
  try {
    if (!notificationId) return;
    await Notifications.cancelScheduledNotificationAsync(notificationId);
  } catch (error) {
    console.error("Bakım bildirimi iptal edilemedi:", error);
  }
}

/**
 * Muayene veya sigorta bildirimini iptal eder.
 */
export async function cancelVehicleReminderNotification(
  notificationId: string,
): Promise<void> {
  try {
    if (!notificationId) return;
    await Notifications.cancelScheduledNotificationAsync(notificationId);
  } catch (error) {
    console.error("Araç hatırlatıcı bildirimi iptal edilemedi:", error);
  }
}
