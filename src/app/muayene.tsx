import { useAuth } from "@/context/AuthContext";
import { useResponsiveLayout } from "@/hooks/useResponsiveLayout";
import {
  cancelVehicleReminderNotification,
  requestNotificationPermission,
  scheduleVehicleReminderNotification,
} from "@/services/notificationService";
import {
  getVehicleReminders,
  saveVehicleReminder,
} from "@/services/vehicleReminderStorage";
import { getActiveVehicle } from "@/services/vehicleStorage";
import { useFocusEffect, useRouter } from "expo-router";
import { useCallback, useState } from "react";
import {
  ActivityIndicator,
  Alert,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  View,
} from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";

import { useTheme, type ThemeColors } from "@/context/ThemeContext";
import type { VehicleProfile } from "@/types/vehicle";
import type { VehicleReminderRecord } from "@/types/vehicleReminder";

const WARNING = "#F5A623";
const DANGER = "#EF5350";
const SUCCESS = "#35C98A";

const REMINDER_OPTIONS = [30, 15, 7, 1];

function formatDate(date: string): string {
  return new Date(`${date}T12:00:00`).toLocaleDateString("tr-TR", {
    day: "2-digit",
    month: "long",
    year: "numeric",
  });
}

function getDateStatus(date: string): {
  label: string;
  color: string;
} {
  const [year, month, day] = date.split("-").map(Number);

  const dueDate = Date.UTC(year, month - 1, day);

  const today = new Date();
  const todayDate = Date.UTC(
    today.getFullYear(),
    today.getMonth(),
    today.getDate(),
  );

  const remaining = Math.round((dueDate - todayDate) / 86400000);

  if (remaining < 0) {
    return { label: "Muayene süresi dolmuş", color: DANGER };
  }

  if (remaining === 0) {
    return { label: "Muayene bugün sona eriyor", color: DANGER };
  }

  if (remaining <= 30) {
    return {
      label: `${remaining} gün kaldı`,
      color: WARNING,
    };
  }

  return {
    label: `${remaining} gün kaldı`,
    color: SUCCESS,
  };
}

export default function MuayeneScreen() {
  const router = useRouter();

  const { isAuthenticated, isLoading: authLoading } = useAuth();

  const { colors: COLORS, theme } = useTheme();
  const { scaleFont, scaleSize, horizontalPadding } = useResponsiveLayout();
  const styles = createStyles(COLORS, scaleFont, scaleSize);

  const [vehicle, setVehicle] = useState<VehicleProfile | null>(null);
  const [record, setRecord] = useState<VehicleReminderRecord | null>(null);
  const [date, setDate] = useState("");
  const [daysBefore, setDaysBefore] = useState(30);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);

  const loadData = useCallback(async () => {
    if (authLoading) return;

    if (!isAuthenticated) {
      setVehicle(null);
      setRecord(null);
      setDate("");
      setLoading(false);

      Alert.alert(
        "Ücretsiz Arabam Hesabı",
        "Muayene takibini kullanmak için ücretsiz Arabam hesabı oluşturmalı ve e-posta adresinizi doğrulamalısınız.",
        [
          {
            text: "Daha Sonra",
            style: "cancel",
            onPress: () => router.replace("/"),
          },
          {
            text: "Hesap Oluştur",
            onPress: () => router.replace("/kayit" as never),
          },
          {
            text: "Giriş Yap",
            onPress: () => router.replace("/giris" as never),
          },
        ],
      );
      return;
    }

    try {
      setLoading(true);

      const activeVehicle = await getActiveVehicle();
      setVehicle(activeVehicle);

      if (!activeVehicle) {
        setRecord(null);
        setDate("");
        return;
      }

      const reminders = await getVehicleReminders(activeVehicle.id);
      const inspection = reminders.find((item) => item.type === "inspection");

      setRecord(inspection ?? null);
      setDate(inspection?.dueDate ?? "");
      setDaysBefore(inspection?.daysBefore ?? 30);
    } catch (error) {
      console.error("Muayene bilgileri yüklenemedi:", error);
      Alert.alert("Hata", "Muayene bilgileri yüklenemedi.");
    } finally {
      setLoading(false);
    }
  }, [authLoading, isAuthenticated, router]);

  useFocusEffect(
    useCallback(() => {
      loadData();
    }, [loadData]),
  );

  const handleDateChange = (value: string) => {
    const digits = value.replace(/[^0-9]/g, "").slice(0, 8);

    let formatted = digits;

    if (digits.length > 4) {
      formatted = `${digits.slice(0, 2)}.${digits.slice(2, 4)}.${digits.slice(4)}`;
    } else if (digits.length > 2) {
      formatted = `${digits.slice(0, 2)}.${digits.slice(2)}`;
    }

    setDate(formatted);
  };

  const parseDate = (): string | null => {
    const match = date.match(/^(\d{2})\.(\d{2})\.(\d{4})$/);

    if (!match) return null;

    const day = Number(match[1]);
    const month = Number(match[2]);
    const year = Number(match[3]);

    const parsed = new Date(year, month - 1, day);

    if (
      parsed.getFullYear() !== year ||
      parsed.getMonth() !== month - 1 ||
      parsed.getDate() !== day
    ) {
      return null;
    }

    return `${year}-${String(month).padStart(2, "0")}-${String(day).padStart(2, "0")}`;
  };

  const handleSave = async () => {
    if (authLoading || !isAuthenticated) {
      Alert.alert(
        "Ücretsiz Arabam Hesabı",
        "Muayene bilgisi kaydetmek için doğrulanmış Arabam hesabı gereklidir.",
      );
      return;
    }

    if (!vehicle) return;

    const dueDate = parseDate();

    if (!dueDate) {
      Alert.alert(
        "Geçersiz tarih",
        "Lütfen GG.AA.YYYY biçiminde geçerli bir muayene tarihi gir.",
      );
      return;
    }

    try {
      setSaving(true);

      const permissionGranted = await requestNotificationPermission();

      if (record?.notificationId) {
        await cancelVehicleReminderNotification(record.notificationId);
      }

      const notificationId = permissionGranted
        ? await scheduleVehicleReminderNotification(
            "inspection",
            dueDate,
            daysBefore,
          )
        : null;

      const now = new Date().toISOString();

      const updatedRecord: VehicleReminderRecord = {
        id: record?.id ?? `inspection-${vehicle.id}`,
        vehicleId: vehicle.id,
        type: "inspection",
        dueDate,
        daysBefore,
        notificationId,
        createdAt: record?.createdAt ?? now,
        updatedAt: now,
      };

      await saveVehicleReminder(updatedRecord);
      setRecord(updatedRecord);

      Alert.alert(
        "Başarılı",
        notificationId
          ? "Muayene tarihi ve hatırlatması kaydedildi."
          : permissionGranted
            ? "Muayene tarihi kaydedildi. Hatırlatma zamanı geçmiş olduğu için bildirim planlanmadı."
            : "Muayene tarihi kaydedildi. Bildirim izni verilmediği için hatırlatma oluşturulmadı.",
      );
    } catch (error) {
      console.error("Muayene kaydedilemedi:", error);
      Alert.alert("Kayıt hatası", "Muayene bilgisi kaydedilemedi.");
    } finally {
      setSaving(false);
    }
  };

  if (loading) {
    return (
      <SafeAreaView style={styles.loadingContainer}>
        <ActivityIndicator size="large" color={COLORS.primary} />
        <Text style={styles.loadingText}>Muayene bilgileri yükleniyor...</Text>
      </SafeAreaView>
    );
  }

  return (
    <SafeAreaView style={styles.container} edges={["top", "left", "right"]}>
      <ScrollView
        showsVerticalScrollIndicator={false}
        contentContainerStyle={[
          styles.scrollContent,
          { paddingHorizontal: horizontalPadding },
        ]}
      >
        <View style={styles.header}>
          <Pressable onPress={() => router.back()} style={styles.backButton}>
            <Text style={styles.backButtonText}>‹</Text>
          </Pressable>

          <View style={styles.headerTitleContainer}>
            <Text style={styles.headerTitle}>MUAYENE TAKİBİ</Text>
            <Text style={styles.headerSubtitle}>
              Araç muayene tarihi ve hatırlatması
            </Text>
          </View>
        </View>

        {vehicle ? (
          <>
            <View style={styles.vehicleCard}>
              <Text style={styles.eyebrow}>AKTİF ARAÇ</Text>
              <Text style={styles.vehicleName}>
                {vehicle.brand} {vehicle.model}
              </Text>
              <Text style={styles.vehicleDetails}>
                {vehicle.modelYear} • {vehicle.plate}
              </Text>
            </View>

            <View style={styles.formCard}>
              <Text style={styles.sectionTitle}>Muayene Bitiş Tarihi</Text>
              <Text style={styles.description}>
                Aracının bir sonraki muayene bitiş tarihini gir.
              </Text>

              <View style={styles.dateInput}>
                <TextInput
                  style={styles.dateTextInput}
                  value={date}
                  onChangeText={handleDateChange}
                  placeholder="GG.AA.YYYY"
                  placeholderTextColor={COLORS.muted}
                  keyboardType="number-pad"
                  maxLength={10}
                />
                <Text style={styles.calendarIcon}>📅</Text>
              </View>

              <Text style={styles.fieldHint}>Örnek: 17.01.2028</Text>

              <View style={styles.divider} />

              <Text style={styles.sectionTitle}>Hatırlatma Zamanı</Text>
              <Text style={styles.description}>
                Muayene tarihinden kaç gün önce bildirim almak istiyorsun?
              </Text>

              <View style={styles.optionsContainer}>
                {REMINDER_OPTIONS.map((option) => (
                  <Pressable
                    key={option}
                    style={[
                      styles.optionButton,
                      daysBefore === option && styles.optionSelected,
                    ]}
                    onPress={() => setDaysBefore(option)}
                  >
                    <Text
                      style={[
                        styles.optionText,
                        daysBefore === option && styles.optionTextSelected,
                      ]}
                    >
                      {option} gün
                    </Text>
                  </Pressable>
                ))}
              </View>

              <Pressable
                style={[styles.saveButton, saving && styles.saveButtonDisabled]}
                onPress={handleSave}
                disabled={saving}
              >
                <Text style={styles.saveButtonText}>
                  {saving ? "Kaydediliyor..." : "Muayene Bilgisini Kaydet"}
                </Text>
              </Pressable>
            </View>

            {record && (
              <View style={styles.statusCard}>
                <Text style={styles.statusTitle}>KAYITLI MUAYENE BİLGİSİ</Text>
                <Text style={styles.statusDate}>
                  {formatDate(record.dueDate)}
                </Text>
                <Text
                  style={[
                    styles.statusLabel,
                    { color: getDateStatus(record.dueDate).color },
                  ]}
                >
                  {getDateStatus(record.dueDate).label}
                </Text>
                <Text style={styles.statusReminder}>
                  {record.daysBefore} gün önceden hatırlatma
                </Text>
              </View>
            )}
          </>
        ) : (
          <View style={styles.emptyCard}>
            <Text style={styles.emptyTitle}>Henüz araç eklenmemiş</Text>
            <Text style={styles.emptyText}>
              Muayene takibini kullanabilmek için önce aracını kaydetmelisin.
            </Text>
            <Pressable
              style={styles.saveButton}
              onPress={() => router.push("/arac-ekle")}
            >
              <Text style={styles.saveButtonText}>Araç Ekle</Text>
            </Pressable>
          </View>
        )}
      </ScrollView>
    </SafeAreaView>
  );
}

const createStyles = (
  COLORS: ThemeColors,
  scaleFont: (value: number) => number = (value) => value,
  scaleSize: (value: number) => number = (value) => value,
) =>
  StyleSheet.create({
    container: {
      flex: 1,
      backgroundColor: COLORS.background,
    },
    loadingContainer: {
      flex: 1,
      backgroundColor: COLORS.background,
      alignItems: "center",
      justifyContent: "center",
    },
    loadingText: {
      color: COLORS.muted,
      marginTop: scaleSize(14),
      fontSize: scaleFont(14),
    },
    scrollContent: {
      paddingTop: scaleSize(12),
      paddingBottom: scaleSize(35),
    },
    header: {
      flexDirection: "row",
      alignItems: "center",
      marginBottom: scaleSize(22),
    },
    backButton: {
      width: scaleSize(42),
      height: scaleSize(42),
      borderRadius: scaleSize(13),
      backgroundColor: COLORS.surface,
      alignItems: "center",
      justifyContent: "center",
      marginRight: scaleSize(12),
    },
    backButtonText: {
      color: COLORS.text,
      fontSize: scaleFont(32),
      lineHeight: scaleSize(36),
      marginTop: scaleSize(-4),
    },
    headerTitleContainer: {
      flex: 1,
    },
    headerTitle: {
      color: COLORS.text,
      fontSize: scaleFont(21),
      fontWeight: "800",
      letterSpacing: scaleSize(1.2),
    },
    headerSubtitle: {
      color: COLORS.muted,
      fontSize: scaleFont(12),
      marginTop: scaleSize(3),
    },
    vehicleCard: {
      backgroundColor: COLORS.surface,
      borderRadius: scaleSize(18),
      borderWidth: 1,
      borderColor: COLORS.border,
      padding: scaleSize(18),
      marginBottom: scaleSize(14),
    },
    eyebrow: {
      color: COLORS.muted,
      fontSize: scaleFont(10),
      fontWeight: "700",
      letterSpacing: scaleSize(1.3),
    },
    vehicleName: {
      color: COLORS.text,
      fontSize: scaleFont(22),
      fontWeight: "800",
      marginTop: scaleSize(12),
    },
    vehicleDetails: {
      color: COLORS.muted,
      fontSize: scaleFont(13),
      marginTop: scaleSize(5),
    },
    formCard: {
      backgroundColor: COLORS.surface,
      borderRadius: scaleSize(18),
      borderWidth: 1,
      borderColor: COLORS.border,
      padding: scaleSize(18),
      marginBottom: scaleSize(14),
    },
    sectionTitle: {
      color: COLORS.text,
      fontSize: scaleFont(15),
      fontWeight: "800",
    },
    description: {
      color: COLORS.muted,
      fontSize: scaleFont(12),
      lineHeight: scaleSize(19),
      marginTop: scaleSize(6),
      marginBottom: scaleSize(13),
    },
    dateInput: {
      flexDirection: "row",
      alignItems: "center",
      backgroundColor: COLORS.background,
      borderWidth: 1,
      borderColor: COLORS.border,
      borderRadius: scaleSize(12),
      paddingHorizontal: scaleSize(14),
    },
    dateTextInput: {
      flex: 1,
      height: scaleSize(52),
      color: COLORS.text,
      fontSize: scaleFont(18),
      fontWeight: "700",
    },
    calendarIcon: {
      fontSize: scaleFont(20),
    },
    fieldHint: {
      color: COLORS.muted,
      fontSize: scaleFont(11),
      marginTop: scaleSize(7),
    },
    divider: {
      height: 1,
      backgroundColor: COLORS.border,
      marginVertical: scaleSize(20),
    },
    optionsContainer: {
      flexDirection: "row",
      flexWrap: "wrap",
      gap: scaleSize(9),
      marginTop: scaleSize(4),
    },
    optionButton: {
      flexGrow: 1,
      minWidth: "20%",
      backgroundColor: COLORS.background,
      borderWidth: 1,
      borderColor: COLORS.border,
      borderRadius: scaleSize(10),
      paddingVertical: scaleSize(12),
      alignItems: "center",
    },
    optionSelected: {
      backgroundColor: COLORS.surfaceLight,
      borderColor: COLORS.primary,
    },
    optionText: {
      color: COLORS.muted,
      fontSize: scaleFont(12),
      fontWeight: "700",
    },
    optionTextSelected: {
      color: COLORS.text,
    },
    saveButton: {
      backgroundColor: COLORS.primary,
      borderRadius: scaleSize(12),
      minHeight: scaleSize(49),
      justifyContent: "center",
      alignItems: "center",
      marginTop: scaleSize(22),
      paddingHorizontal: scaleSize(12),
    },
    saveButtonDisabled: {
      opacity: 0.6,
    },
    saveButtonText: {
      color: COLORS.text,
      fontSize: scaleFont(14),
      fontWeight: "800",
    },
    statusCard: {
      backgroundColor: COLORS.surface,
      borderRadius: scaleSize(16),
      borderWidth: 1,
      borderColor: COLORS.border,
      padding: scaleSize(17),
    },
    statusTitle: {
      color: COLORS.muted,
      fontSize: scaleFont(10),
      fontWeight: "800",
      letterSpacing: scaleSize(1),
    },
    statusDate: {
      color: COLORS.text,
      fontSize: scaleFont(21),
      fontWeight: "800",
      marginTop: scaleSize(12),
    },
    statusLabel: {
      fontSize: scaleFont(13),
      fontWeight: "800",
      marginTop: scaleSize(8),
    },
    statusReminder: {
      color: COLORS.muted,
      fontSize: scaleFont(12),
      marginTop: scaleSize(9),
    },
    emptyCard: {
      backgroundColor: COLORS.surface,
      borderRadius: scaleSize(18),
      padding: scaleSize(24),
      alignItems: "center",
      marginTop: scaleSize(25),
    },
    emptyTitle: {
      color: COLORS.text,
      fontSize: scaleFont(18),
      fontWeight: "800",
      textAlign: "center",
    },
    emptyText: {
      color: COLORS.muted,
      fontSize: scaleFont(13),
      lineHeight: scaleSize(20),
      textAlign: "center",
      marginTop: scaleSize(10),
    },
  });
