import { useResponsiveLayout } from "@/hooks/useResponsiveLayout";
import { getMaintenanceRecords } from "@/services/maintenanceStorage";
import { getVehicleReminders } from "@/services/vehicleReminderStorage";
import { getActiveVehicle } from "@/services/vehicleStorage";
import { useFocusEffect, useRouter } from "expo-router";
import { useCallback, useState } from "react";
import { useAuth } from "@/context/AuthContext";
import {
  ActivityIndicator,
  Pressable,
  ScrollView,
  StyleSheet,
  Alert,
  Text,
  View,
} from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";

import { useTheme, type ThemeColors } from "@/context/ThemeContext";
import type { MaintenanceRecord } from "@/types/maintenance";
import type { VehicleProfile } from "@/types/vehicle";
import type { VehicleReminderRecord } from "@/types/vehicleReminder";

const WARNING = "#F5A623";
const DANGER = "#EF5350";
const SUCCESS = "#35C98A";

function formatDate(date: string): string {
  return new Date(`${date.slice(0, 10)}T12:00:00`).toLocaleDateString("tr-TR", {
    day: "2-digit",
    month: "long",
    year: "numeric",
  });
}

function getRemainingDays(date: string): number {
  const dueDate = new Date(`${date.slice(0, 10)}T00:00:00`);
  const today = new Date();
  today.setHours(0, 0, 0, 0);

  return Math.ceil((dueDate.getTime() - today.getTime()) / 86400000);
}

function getDateStatus(date: string): {
  label: string;
  color: string;
} {
  const remaining = getRemainingDays(date);

  if (remaining < 0) {
    return { label: "Süresi dolmuş", color: DANGER };
  }

  if (remaining === 0) {
    return { label: "Bugün sona eriyor", color: DANGER };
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

export default function HatirlaticilarScreen() {
  const router = useRouter();

  const { isAuthenticated, isLoading: authLoading } = useAuth();

  const { colors: COLORS, theme } = useTheme();
  const { scaleFont, scaleSize, horizontalPadding } = useResponsiveLayout();
  const styles = createStyles(COLORS, scaleFont, scaleSize);

  const [vehicle, setVehicle] = useState<VehicleProfile | null>(null);
  const [vehicleReminders, setVehicleReminders] = useState<
    VehicleReminderRecord[]
  >([]);
  const [maintenanceRecords, setMaintenanceRecords] = useState<
    MaintenanceRecord[]
  >([]);
  const [loading, setLoading] = useState(true);

  const loadData = useCallback(async () => {
  if (authLoading) return;

  if (!isAuthenticated) {
    setVehicle(null);
    setVehicleReminders([]);
    setMaintenanceRecords([]);
    setLoading(false);

    Alert.alert(
      "Ücretsiz Arabam Hesabı",
      "Hatırlatıcıları görüntülemek için ücretsiz Arabam hesabı oluşturmalı ve e-posta adresinizi doğrulamalısınız.",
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
        setVehicleReminders([]);
        setMaintenanceRecords([]);
        return;
      }

      const [reminders, maintenance] = await Promise.all([
        getVehicleReminders(activeVehicle.id),
        getMaintenanceRecords(activeVehicle.id),
      ]);

      setVehicleReminders(reminders);
      setMaintenanceRecords(maintenance);
    } catch (error) {
      console.error("Hatırlatıcılar yüklenemedi:", error);
    } finally {
      setLoading(false);
    }
  }, [authLoading, isAuthenticated, router]);

  useFocusEffect(
    useCallback(() => {
      loadData();
    }, [loadData]),
  );

  const inspection = vehicleReminders.find(
    (item) => item.type === "inspection",
  );

  const insurance = vehicleReminders.find((item) => item.type === "insurance");

  const upcomingMaintenance = maintenanceRecords
    .filter((item) => item.nextDueAt !== null || item.nextDueKm !== null)
    .sort((a, b) => {
      if (a.nextDueAt && b.nextDueAt) {
        return a.nextDueAt.localeCompare(b.nextDueAt);
      }
      if (a.nextDueAt) return -1;
      if (b.nextDueAt) return 1;
      return (a.nextDueKm ?? 0) - (b.nextDueKm ?? 0);
    });

  const currentKm = vehicle?.trackingCurrentKm ?? vehicle?.currentKm ?? null;

  const renderDateReminder = (
    title: string,
    icon: string,
    record: VehicleReminderRecord | undefined,
    onPress: () => void,
  ) => (
    <Pressable style={styles.reminderCard} onPress={onPress}>
      <View style={styles.reminderTop}>
        <View style={styles.reminderIcon}>
          <Text style={styles.iconText}>{icon}</Text>
        </View>
        <View style={styles.reminderInfo}>
          <Text style={styles.reminderTitle}>{title}</Text>
          <Text style={styles.reminderDescription}>
            {record ? formatDate(record.dueDate) : "Henüz tarih girilmedi"}
          </Text>
        </View>
        <Text style={styles.arrow}>›</Text>
      </View>

      {record ? (
        <View style={styles.reminderBottom}>
          <Text
            style={[
              styles.statusText,
              { color: getDateStatus(record.dueDate).color },
            ]}
          >
            {getDateStatus(record.dueDate).label}
          </Text>
          <Text style={styles.reminderDays}>
            {record.daysBefore} gün önceden bildirim
          </Text>
        </View>
      ) : (
        <Text style={styles.addDateText}>Tarih eklemek için dokun</Text>
      )}
    </Pressable>
  );

  if (loading) {
    return (
      <SafeAreaView style={styles.loadingContainer}>
        <ActivityIndicator size="large" color={COLORS.primary} />
        <Text style={styles.loadingText}>Hatırlatıcılar yükleniyor...</Text>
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

          <View style={styles.headerInfo}>
            <Text style={styles.headerTitle}>HATIRLATICILAR</Text>
            <Text style={styles.headerSubtitle}>
              Araç tarihlerini ve bakımlarını takip et
            </Text>
          </View>
        </View>

        {!vehicle ? (
          <View style={styles.emptyCard}>
            <Text style={styles.emptyIcon}>🚘</Text>
            <Text style={styles.emptyTitle}>Henüz araç eklenmemiş</Text>
            <Text style={styles.emptyDescription}>
              Hatırlatıcıları kullanabilmek için önce aracını eklemelisin.
            </Text>
            <Pressable
              style={styles.primaryButton}
              onPress={() => router.push("/arac-ekle")}
            >
              <Text style={styles.primaryButtonText}>Araç Ekle</Text>
            </Pressable>
          </View>
        ) : (
          <>
            <View style={styles.vehicleCard}>
              <Text style={styles.vehicleLabel}>AKTİF ARAÇ</Text>
              <Text style={styles.vehicleName}>
                {vehicle.brand} {vehicle.model}
              </Text>
              <Text style={styles.vehicleDetails}>
                {vehicle.modelYear} • {vehicle.plate}
              </Text>
            </View>

            <Text style={styles.sectionTitle}>Resmî Tarihler</Text>

            {renderDateReminder("Araç Muayenesi", "🔍", inspection, () =>
              router.push("/muayene"),
            )}

            {renderDateReminder("Trafik Sigortası", "🛡️", insurance, () =>
              router.push("/sigorta"),
            )}

            <View style={styles.sectionHeader}>
              <Text style={styles.sectionTitle}>Bakım Hatırlatmaları</Text>
              <Pressable onPress={() => router.push("/bakim")}>
                <Text style={styles.seeAllText}>Bakımlara Git ›</Text>
              </Pressable>
            </View>

            {upcomingMaintenance.length > 0 ? (
              upcomingMaintenance.map((item) => {
                const remainingKm =
                  item.nextDueKm !== null && currentKm !== null
                    ? item.nextDueKm - currentKm
                    : null;

                const remainingDays = item.nextDueAt
                  ? getRemainingDays(item.nextDueAt)
                  : null;

                const isOverdue =
                  (remainingKm !== null && remainingKm <= 0) ||
                  (remainingDays !== null && remainingDays < 0);

                return (
                  <Pressable
                    key={item.id}
                    style={styles.maintenanceCard}
                    onPress={() => router.push("/bakim/gecmis")}
                  >
                    <View style={styles.maintenanceTop}>
                      <View style={styles.maintenanceIcon}>
                        <Text style={styles.iconText}>🔧</Text>
                      </View>
                      <View style={styles.reminderInfo}>
                        <Text style={styles.reminderTitle}>{item.title}</Text>
                        <Text style={styles.reminderDescription}>
                          Sonraki bakım
                        </Text>
                      </View>
                      <Text style={styles.arrow}>›</Text>
                    </View>

                    <View style={styles.maintenanceDetails}>
                      {item.nextDueAt && (
                        <Text style={styles.maintenanceDetailText}>
                          Tarih: {formatDate(item.nextDueAt)}
                        </Text>
                      )}

                      {item.nextDueKm !== null && (
                        <Text style={styles.maintenanceDetailText}>
                          Hedef KM: {item.nextDueKm.toLocaleString("tr-TR")} KM
                        </Text>
                      )}

                      {remainingKm !== null && (
                        <Text
                          style={[
                            styles.statusText,
                            {
                              color:
                                remainingKm <= 0
                                  ? DANGER
                                  : remainingKm <= 1000
                                    ? WARNING
                                    : SUCCESS,
                            },
                          ]}
                        >
                          {remainingKm <= 0
                            ? `${Math.abs(remainingKm).toLocaleString("tr-TR")} KM gecikmiş`
                            : `${remainingKm.toLocaleString("tr-TR")} KM kaldı`}
                        </Text>
                      )}

                      {remainingDays !== null && (
                        <Text
                          style={[
                            styles.statusText,
                            {
                              color: isOverdue
                                ? DANGER
                                : remainingDays <= 30
                                  ? WARNING
                                  : SUCCESS,
                            },
                          ]}
                        >
                          {remainingDays < 0
                            ? `${Math.abs(remainingDays)} gün gecikmiş`
                            : remainingDays === 0
                              ? "Bugün bakım zamanı"
                              : `${remainingDays} gün kaldı`}
                        </Text>
                      )}
                    </View>
                  </Pressable>
                );
              })
            ) : (
              <View style={styles.emptyMaintenance}>
                <Text style={styles.emptyMaintenanceText}>
                  Henüz planlanmış bakım hatırlatması bulunmuyor.
                </Text>
                <Pressable onPress={() => router.push("/bakim")}>
                  <Text style={styles.addMaintenanceText}>
                    Bakım kayıtlarına git ›
                  </Text>
                </Pressable>
              </View>
            )}
          </>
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
      justifyContent: "center",
      alignItems: "center",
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
    headerInfo: {
      flex: 1,
    },
    headerTitle: {
      color: COLORS.text,
      fontSize: scaleFont(20),
      fontWeight: "800",
      letterSpacing: scaleSize(1),
    },
    headerSubtitle: {
      color: COLORS.muted,
      fontSize: scaleFont(12),
      marginTop: scaleSize(4),
    },
    vehicleCard: {
      backgroundColor: COLORS.surface,
      borderWidth: 1,
      borderColor: COLORS.border,
      borderRadius: scaleSize(17),
      padding: scaleSize(17),
      marginBottom: scaleSize(24),
    },
    vehicleLabel: {
      color: COLORS.muted,
      fontSize: scaleFont(10),
      fontWeight: "800",
      letterSpacing: scaleSize(1.2),
    },
    vehicleName: {
      color: COLORS.text,
      fontSize: scaleFont(21),
      fontWeight: "800",
      marginTop: scaleSize(10),
    },
    vehicleDetails: {
      color: COLORS.muted,
      fontSize: scaleFont(13),
      marginTop: scaleSize(5),
    },
    sectionTitle: {
      color: COLORS.text,
      fontSize: scaleFont(16),
      fontWeight: "800",
      marginBottom: scaleSize(12),
    },
    reminderCard: {
      backgroundColor: COLORS.surface,
      borderWidth: 1,
      borderColor: COLORS.border,
      borderRadius: scaleSize(15),
      padding: scaleSize(15),
      marginBottom: scaleSize(11),
    },
    reminderTop: {
      flexDirection: "row",
      alignItems: "center",
    },
    reminderIcon: {
      width: scaleSize(43),
      height: scaleSize(43),
      borderRadius: scaleSize(13),
      backgroundColor: COLORS.surfaceLight,
      alignItems: "center",
      justifyContent: "center",
      marginRight: scaleSize(12),
    },
    iconText: {
      fontSize: scaleFont(20),
    },
    reminderInfo: {
      flex: 1,
    },
    reminderTitle: {
      color: COLORS.text,
      fontSize: scaleFont(14),
      fontWeight: "800",
    },
    reminderDescription: {
      color: COLORS.muted,
      fontSize: scaleFont(12),
      marginTop: scaleSize(5),
    },
    arrow: {
      color: COLORS.muted,
      fontSize: scaleFont(27),
      marginLeft: scaleSize(8),
    },
    reminderBottom: {
      borderTopWidth: 1,
      borderTopColor: COLORS.border,
      marginTop: scaleSize(13),
      paddingTop: scaleSize(11),
      flexDirection: "row",
      justifyContent: "space-between",
      flexWrap: "wrap",
      gap: scaleSize(6),
    },
    statusText: {
      fontSize: scaleFont(12),
      fontWeight: "800",
      marginTop: scaleSize(7),
    },
    reminderDays: {
      color: COLORS.muted,
      fontSize: scaleFont(11),
      marginTop: scaleSize(7),
    },
    addDateText: {
      color: COLORS.primary,
      fontSize: scaleFont(12),
      fontWeight: "700",
      marginTop: scaleSize(12),
    },
    sectionHeader: {
      flexDirection: "row",
      alignItems: "center",
      justifyContent: "space-between",
      marginTop: scaleSize(18),
      marginBottom: scaleSize(12),
    },
    seeAllText: {
      color: COLORS.primary,
      fontSize: scaleFont(12),
      fontWeight: "700",
    },
    maintenanceCard: {
      backgroundColor: COLORS.surface,
      borderWidth: 1,
      borderColor: COLORS.border,
      borderRadius: scaleSize(15),
      padding: scaleSize(15),
      marginBottom: scaleSize(11),
    },
    maintenanceTop: {
      flexDirection: "row",
      alignItems: "center",
    },
    maintenanceIcon: {
      width: scaleSize(43),
      height: scaleSize(43),
      borderRadius: scaleSize(13),
      backgroundColor: COLORS.surfaceLight,
      alignItems: "center",
      justifyContent: "center",
      marginRight: scaleSize(12),
    },
    maintenanceDetails: {
      borderTopWidth: 1,
      borderTopColor: COLORS.border,
      marginTop: scaleSize(13),
      paddingTop: scaleSize(10),
    },
    maintenanceDetailText: {
      color: COLORS.muted,
      fontSize: scaleFont(12),
      marginTop: scaleSize(5),
    },
    emptyMaintenance: {
      backgroundColor: COLORS.surface,
      borderRadius: scaleSize(15),
      padding: scaleSize(18),
      borderWidth: 1,
      borderColor: COLORS.border,
    },
    emptyMaintenanceText: {
      color: COLORS.muted,
      fontSize: scaleFont(13),
      lineHeight: scaleSize(20),
    },
    addMaintenanceText: {
      color: COLORS.primary,
      fontSize: scaleFont(12),
      fontWeight: "700",
      marginTop: scaleSize(12),
    },
    emptyCard: {
      backgroundColor: COLORS.surface,
      borderRadius: scaleSize(18),
      borderWidth: 1,
      borderColor: COLORS.border,
      padding: scaleSize(24),
      alignItems: "center",
      marginTop: scaleSize(25),
    },
    emptyIcon: {
      fontSize: scaleFont(38),
      marginBottom: scaleSize(14),
    },
    emptyTitle: {
      color: COLORS.text,
      fontSize: scaleFont(18),
      fontWeight: "800",
      textAlign: "center",
    },
    emptyDescription: {
      color: COLORS.muted,
      fontSize: scaleFont(13),
      lineHeight: scaleSize(20),
      textAlign: "center",
      marginTop: scaleSize(10),
    },
    primaryButton: {
      backgroundColor: COLORS.primary,
      borderRadius: scaleSize(12),
      paddingHorizontal: scaleSize(25),
      paddingVertical: scaleSize(13),
      marginTop: scaleSize(20),
    },
    primaryButtonText: {
      color: COLORS.text,
      fontSize: scaleFont(14),
      fontWeight: "800",
    },
  });
