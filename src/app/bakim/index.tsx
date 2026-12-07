import { useAuth } from "@/context/AuthContext";
import { useResponsiveLayout } from "@/hooks/useResponsiveLayout";
import {
  deleteMaintenanceRecord,
  getMaintenanceRecords,
} from "@/services/maintenanceStorage";
import { cancelMaintenanceNotification } from "@/services/notificationService";
import { getActiveVehicle, saveVehicle } from "@/services/vehicleStorage";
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
import type { MaintenanceRecord } from "@/types/maintenance";
import type { VehicleProfile } from "@/types/vehicle";

const STATUS_COLORS = {
  warning: "#F5A623",
  danger: "#EF5350",
  success: "#35C98A",
};

function getKmRemaining(
  record: MaintenanceRecord,
  currentKm?: number,
): number | null {
  if (currentKm === undefined || record.nextDueKm == null) {
    return null;
  }

  return record.nextDueKm - currentKm;
}

function getUpcomingLabel(
  record: MaintenanceRecord,
  currentKm?: number,
): string {
  const remaining = getKmRemaining(record, currentKm);

  if (remaining === null) return "Kilometre bilgisi bekleniyor";
  if (remaining <= 0) return "Bakım zamanı geçti";
  if (remaining <= 500)
    return `${remaining.toLocaleString("tr-TR")} KM kaldı • Bakım çok yaklaştı`;
  if (remaining <= 1000)
    return `${remaining.toLocaleString("tr-TR")} KM kaldı • Bakım yaklaşıyor`;

  return `${remaining.toLocaleString("tr-TR")} KM kaldı`;
}

export default function BakimIndex() {
  const router = useRouter();

  const { isAuthenticated, isLoading: authLoading } = useAuth();

  const { colors: COLORS, theme } = useTheme();
  const { scaleFont, scaleSize, horizontalPadding } = useResponsiveLayout();
  const styles = createStyles(COLORS, theme === "dark", scaleFont, scaleSize);

  const [vehicle, setVehicle] = useState<VehicleProfile | null>(null);
  const [records, setRecords] = useState<MaintenanceRecord[]>([]);
  const [loading, setLoading] = useState(true);
  const [trackingKm, setTrackingKm] = useState("");
  const [savingKm, setSavingKm] = useState(false);

  useFocusEffect(
    useCallback(() => {
      let isActive = true;

      const loadData = async () => {
        try {
          setLoading(true);

          if (authLoading) return;

          if (!isAuthenticated) {
            Alert.alert(
              "Ücretsiz Arabam Hesabı",
              "Bakım takibini kullanabilmek için ücretsiz Arabam hesabı oluşturmalı ve e-posta adresinizi doğrulamalısınız.",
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

          const activeVehicle = await getActiveVehicle();

          if (!isActive) return;

          setVehicle(activeVehicle);

          setTrackingKm(
            activeVehicle
              ? String(
                  activeVehicle.trackingCurrentKm ??
                    activeVehicle.currentKm ??
                    "",
                )
              : "",
          );

          if (activeVehicle) {
            const maintenanceRecords = await getMaintenanceRecords(
              activeVehicle.id,
            );

            if (isActive) {
              setRecords(maintenanceRecords);
            }
          } else {
            setRecords([]);
          }
        } catch (error) {
          console.error("Bakım ekranı yüklenemedi:", error);
        } finally {
          if (isActive) {
            setLoading(false);
          }
        }
      };

      loadData();

      return () => {
        isActive = false;
      };
    }, [authLoading, isAuthenticated, router]),
  );

  const handleSaveTrackingKm = async () => {
    if (authLoading || !isAuthenticated) {
      Alert.alert(
        "Ücretsiz Arabam Hesabı",
        "Kilometre kaydetmek için doğrulanmış Arabam hesabı gereklidir.",
      );
      return;
    }

    if (!vehicle) return;

    const km = Number(trackingKm);

    if (trackingKm.trim() === "" || !Number.isSafeInteger(km) || km < 0) {
      Alert.alert(
        "Geçersiz kilometre",
        "Lütfen geçerli güncel araç kilometresini gir.",
      );
      return;
    }

    try {
      setSavingKm(true);

      const updatedVehicle: VehicleProfile = {
        ...vehicle,
        trackingCurrentKm: km,
        updatedAt: new Date().toISOString(),
      };

      await saveVehicle(updatedVehicle);
      setVehicle(updatedVehicle);

      Alert.alert("Başarılı", "Güncel kilometre kaydedildi.");
    } catch (error) {
      console.error("Güncel kilometre kaydedilemedi:", error);

      Alert.alert("Kayıt hatası", "Kilometre bilgisi kaydedilemedi.");
    } finally {
      setSavingKm(false);
    }
  };

  const handleDeleteMaintenance = (record: MaintenanceRecord) => {
    Alert.alert(
      "Bakım Kaydını Sil",
      `"${record.title}" bakım kaydını silmek istediğine emin misin? Bu işlem geri alınamaz.`,
      [
        { text: "Vazgeç", style: "cancel" },
        {
          text: "Sil",
          style: "destructive",
          onPress: () => {
            void (async () => {
              try {
                await deleteMaintenanceRecord(record.id);

                if (record.dateNotificationId) {
                  try {
                    await cancelMaintenanceNotification(
                      record.dateNotificationId,
                    );
                  } catch (notificationError) {
                    console.error(
                      "Bakım bildirimi silinemedi:",
                      notificationError,
                    );
                  }
                }

                setRecords((previous) =>
                  previous.filter((item) => item.id !== record.id),
                );

                Alert.alert("Başarılı", "Bakım kaydı silindi.");
              } catch (error) {
                console.error("Bakım kaydı silinemedi:", error);
                Alert.alert("Hata", "Bakım kaydı silinemedi.");
              }
            })();
          },
        },
      ],
    );
  };

  const trackingRecord = [...records]
    .filter((record) => record.nextDueKm != null)
    .sort(
      (a, b) =>
        new Date(b.performedAt).getTime() - new Date(a.performedAt).getTime(),
    )[0];

  const remainingKm = trackingRecord
    ? getKmRemaining(
        trackingRecord,
        vehicle?.trackingCurrentKm ?? vehicle?.currentKm,
      )
    : null;

  const overdueRecords =
    trackingRecord && remainingKm !== null && remainingKm <= 0
      ? [trackingRecord]
      : [];

  const upcomingRecords =
    trackingRecord &&
    remainingKm !== null &&
    remainingKm > 0 &&
    remainingKm <= 1000
      ? [trackingRecord]
      : [];

  if (loading) {
    return (
      <SafeAreaView style={styles.loadingContainer}>
        <ActivityIndicator size="large" color={COLORS.primary} />
        <Text style={styles.loadingText}>Bakım bilgileri yükleniyor...</Text>
      </SafeAreaView>
    );
  }

  return (
    <SafeAreaView style={styles.container} edges={["top", "left", "right"]}>
      <View
        style={{
          flex: 1,
          paddingHorizontal: horizontalPadding,
          paddingTop: scaleSize(12),
        }}
      >
        {/* SABİT BAŞLIK */}
        <View style={styles.header}>
          <Pressable onPress={() => router.back()} style={styles.backButton}>
            <Text style={styles.backButtonText}>‹</Text>
          </Pressable>

          <View style={styles.headerTitleContainer}>
            <Text style={styles.headerTitle}>BAKIM TAKİBİ</Text>
            <Text style={styles.headerSubtitle}>
              Aracının bakım geçmişi ve takibi
            </Text>
          </View>
        </View>

        {/* SABİT AKTİF ARAÇ KARTI */}
        {vehicle && (
          <View style={styles.vehicleCard}>
            <View style={styles.vehicleCardHeader}>
              <Text style={styles.eyebrow}>AKTİF ARAÇ</Text>
              <View
                style={[styles.colorDot, { backgroundColor: vehicle.color }]}
              />
            </View>

            <Text style={styles.vehicleName}>
              {vehicle.brand} {vehicle.model}
            </Text>

            <Text style={styles.vehicleDetails}>
              {vehicle.modelYear} • {vehicle.plate}
            </Text>
          </View>
        )}

        {/* KAYDIRILABİLİR İÇERİK */}
        <ScrollView
          style={{ flex: 1 }}
          showsVerticalScrollIndicator={false}
          contentContainerStyle={styles.scrollContent}
        >
          {vehicle ? (
            <>
              <View style={styles.trackingKmCard}>
                <Text style={styles.trackingKmTitle}>
                  BAKIM TAKİBİ GÜNCEL KİLOMETRE
                </Text>

                <TextInput
                  style={styles.trackingKmInput}
                  value={trackingKm}
                  onChangeText={(value) =>
                    setTrackingKm(value.replace(/[^0-9]/g, ""))
                  }
                  placeholder="Güncel kilometreyi gir"
                  placeholderTextColor={COLORS.muted}
                  keyboardType="number-pad"
                  maxLength={9}
                />

                <Pressable
                  style={styles.trackingKmButton}
                  onPress={handleSaveTrackingKm}
                  disabled={savingKm}
                >
                  <Text style={styles.trackingKmButtonText}>
                    {savingKm ? "Kaydediliyor..." : "Güncel KM'yi Kaydet"}
                  </Text>
                </Pressable>
              </View>

              {trackingRecord && (
                <View
                  style={[
                    styles.maintenanceStatusCard,
                    remainingKm !== null && remainingKm <= 0
                      ? styles.maintenanceOverdue
                      : remainingKm !== null && remainingKm <= 500
                        ? styles.maintenanceUrgent
                        : remainingKm !== null && remainingKm <= 1000
                          ? styles.maintenanceUpcoming
                          : styles.maintenanceNormal,
                  ]}
                >
                  <Text style={styles.maintenanceStatusTitle}>
                    {remainingKm === null
                      ? "BAKIM TAKİBİ"
                      : remainingKm <= 0
                        ? "⚠ BAKIM ZAMANI GEÇTİ"
                        : remainingKm <= 500
                          ? "⚠ BAKIM ÇOK YAKLAŞTI"
                          : remainingKm <= 1000
                            ? "BAKIM YAKLAŞIYOR"
                            : "BAKIM TAKİP EDİLİYOR"}
                  </Text>

                  <Text style={styles.maintenanceRecordTitle}>
                    {trackingRecord.title}
                  </Text>

                  <View style={styles.maintenanceKmRow}>
                    <View style={styles.maintenanceKmItem}>
                      <Text style={styles.maintenanceKmLabel}>BAKIM KM</Text>
                      <Text style={styles.maintenanceKmValue}>
                        {trackingRecord.performedAtKm != null
                          ? trackingRecord.performedAtKm.toLocaleString("tr-TR")
                          : "KM belirtilmedi"}
                      </Text>
                    </View>

                    <View style={styles.maintenanceKmItem}>
                      <Text style={styles.maintenanceKmLabel}>PERİYOT</Text>
                      <Text style={styles.maintenanceKmValue}>
                        {trackingRecord.intervalKm != null
                          ? `${trackingRecord.intervalKm.toLocaleString("tr-TR")} KM`
                          : "--"}
                      </Text>
                    </View>

                    <View style={styles.maintenanceKmItem}>
                      <Text style={styles.maintenanceKmLabel}>
                        GELECEK BAKIM
                      </Text>
                      <Text style={styles.maintenanceKmValue}>
                        {trackingRecord.nextDueKm?.toLocaleString("tr-TR")} KM
                      </Text>
                    </View>
                  </View>

                  <View style={styles.maintenanceRemaining}>
                    <Text style={styles.maintenanceRemainingLabel}>
                      KALAN MESAFE
                    </Text>
                    <Text style={styles.maintenanceRemainingValue}>
                      {remainingKm === null
                        ? "Güncel KM girilmeli"
                        : remainingKm <= 0
                          ? `${Math.abs(remainingKm).toLocaleString("tr-TR")} KM gecikti`
                          : `${remainingKm.toLocaleString("tr-TR")} KM`}
                    </Text>
                  </View>
                  <View style={styles.recordActions}>
                    <Pressable
                      style={styles.editRecordButton}
                      onPress={() =>
                        router.push({
                          pathname: "/bakim/ekle",
                          params: {
                            recordId: trackingRecord.id,
                            ...(trackingRecord.category
                              ? { category: trackingRecord.category }
                              : {}),
                          },
                        })
                      }
                    >
                      <Text style={styles.editRecordButtonText}>✎ Düzenle</Text>
                    </Pressable>

                    <Pressable
                      style={styles.deleteRecordButton}
                      onPress={() => handleDeleteMaintenance(trackingRecord)}
                    >
                      <Text style={styles.deleteRecordButtonText}>Sil</Text>
                    </Pressable>
                  </View>
                </View>
              )}

              <View style={styles.summaryContainer}>
                <View style={styles.summaryCard}>
                  <Text style={styles.summaryNumber}>{records.length}</Text>
                  <Text style={styles.summaryLabel}>Bakım kaydı</Text>
                </View>

                <View style={styles.summaryCard}>
                  <Text
                    style={[
                      styles.summaryNumber,
                      { color: STATUS_COLORS.warning },
                    ]}
                  >
                    {upcomingRecords.length}
                  </Text>
                  <Text style={styles.summaryLabel}>Yaklaşan bakım</Text>
                </View>

                <View style={styles.summaryCard}>
                  <Text
                    style={[
                      styles.summaryNumber,
                      { color: STATUS_COLORS.danger },
                    ]}
                  >
                    {overdueRecords.length}
                  </Text>
                  <Text style={styles.summaryLabel}>Gecikmiş bakım</Text>
                </View>
              </View>

              <Pressable
                style={({ pressed }) => [
                  styles.historyButton,
                  pressed && styles.historyButtonPressed,
                ]}
                android_ripple={{ color: "rgba(22,139,255,0.15)" }}
                onPress={() => router.push("/bakim/gecmis")}
                accessibilityRole="button"
              >
                <View style={styles.historyInfo}>
                  <Text style={styles.historyTitle}>
                    Bakım Geçmişi ve Masraf Dökümü
                  </Text>

                  <Text style={styles.historyDescription}>
                    Tamamlanan bakımlarını ve toplam harcamalarını görüntüle
                  </Text>
                </View>

                <View style={styles.historyArrowContainer}>
                  <Text style={styles.historyArrow}>›</Text>
                </View>
              </Pressable>

              <Pressable
                style={styles.addMaintenanceButton}
                onPress={() => router.push("/bakim/ekle")}
              >
                <Text style={styles.addMaintenanceButtonText}>
                  ＋ Yeni Bakım Kaydı Ekle
                </Text>
                <Text style={styles.addMaintenanceDescription}>
                  Servis işlemini ve masraflarını tek kayıt olarak oluştur
                </Text>
              </Pressable>

              {overdueRecords.length > 0 && (
                <View style={styles.alertCard}>
                  <Text style={styles.alertTitle}>
                    ⚠️ Gecikmiş bakım uyarısı
                  </Text>
                  <Text style={styles.alertText}>
                    {overdueRecords.length} bakımın zamanı geçmiş görünüyor.
                    Bakım kayıtlarını kontrol et.
                  </Text>
                </View>
              )}

              {upcomingRecords.length > 0 && (
                <View style={styles.upcomingCard}>
                  <Text style={styles.upcomingTitle}>◷ Yaklaşan bakımlar</Text>

                  {upcomingRecords.map((record) => (
                    <View key={record.id} style={styles.upcomingItem}>
                      <Text style={styles.upcomingItemTitle}>
                        {record.title}
                      </Text>

                      <Text style={styles.upcomingItemDate}>
                        {getUpcomingLabel(
                          record,
                          vehicle?.trackingCurrentKm ?? vehicle?.currentKm,
                        )}
                      </Text>
                    </View>
                  ))}
                </View>
              )}

              <View style={styles.infoCard}>
                <Text style={styles.infoTitle}>Bakım takibi hakkında</Text>
                <Text style={styles.infoText}>
                  Bakım takibi, kaydettiğin bakım kilometresi ve belirlediğin
                  bakım periyoduna göre yapılır. Sonraki bakım kilometresi
                  otomatik hesaplanır. Bakımına 1.000 KM kala yaklaşma, 500 KM
                  kala ise acil uyarı gösterilir.
                </Text>
              </View>
            </>
          ) : (
            <View style={styles.emptyCard}>
              <Text style={styles.emptyTitle}>Henüz araç eklenmemiş</Text>
              <Text style={styles.emptyText}>
                Bakım takibini kullanabilmek için önce aracını kaydetmelisin.
              </Text>

              <Pressable
                style={styles.addVehicleButton}
                onPress={() => router.push("/arac-ekle")}
              >
                <Text style={styles.addVehicleButtonText}>Araç Ekle</Text>
              </Pressable>
            </View>
          )}
        </ScrollView>
      </View>
    </SafeAreaView>
  );
}

const createStyles = (
  COLORS: ThemeColors,
  isDark: boolean,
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
      paddingBottom: scaleSize(100),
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

    vehicleCardHeader: {
      flexDirection: "row",
      justifyContent: "space-between",
      alignItems: "center",
    },

    eyebrow: {
      color: COLORS.muted,
      fontSize: scaleFont(10),
      fontWeight: "700",
      letterSpacing: scaleSize(1.3),
    },

    colorDot: {
      width: scaleSize(17),
      height: scaleSize(17),
      borderRadius: scaleSize(9),
      borderWidth: 2,
      borderColor: "#FFFFFF",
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

    summaryContainer: {
      flexDirection: "row",
      gap: scaleSize(9),
      marginBottom: scaleSize(16),
    },

    summaryCard: {
      flex: 1,
      minHeight: scaleSize(91),
      backgroundColor: COLORS.surface,
      borderRadius: scaleSize(15),
      borderWidth: 1,
      borderColor: COLORS.border,
      padding: scaleSize(11),
      justifyContent: "center",
    },

    summaryNumber: {
      color: COLORS.text,
      fontSize: scaleFont(25),
      fontWeight: "800",
    },

    summaryLabel: {
      color: COLORS.muted,
      fontSize: scaleFont(10),
      marginTop: scaleSize(5),
    },

    alertCard: {
      backgroundColor: isDark ? "#351D28" : "#FFF0F0",
      borderWidth: 1,
      borderColor: isDark ? "#713342" : "#F2B8B8",
      borderRadius: scaleSize(14),
      padding: scaleSize(15),
      marginBottom: scaleSize(12),
    },

    alertTitle: {
      color: isDark ? "#FF8585" : "#B42318",
      fontSize: scaleFont(14),
      fontWeight: "800",
    },

    alertText: {
      color: isDark ? "#F1C5C5" : "#7A271A",
      fontSize: scaleFont(12),
      lineHeight: scaleSize(19),
      marginTop: scaleSize(6),
    },

    upcomingCard: {
      backgroundColor: isDark ? "#30291A" : "#FFF7E6",
      borderWidth: 1,
      borderColor: isDark ? "#66502A" : "#F2D49B",
      borderRadius: scaleSize(14),
      padding: scaleSize(15),
      marginBottom: scaleSize(12),
    },

    upcomingTitle: {
      color: isDark ? "#FFD078" : "#9A6700",
      fontSize: scaleFont(14),
      fontWeight: "800",
      marginBottom: scaleSize(10),
    },

    upcomingItem: {
      flexDirection: "row",
      justifyContent: "space-between",
      alignItems: "center",
      paddingVertical: scaleSize(8),
      borderTopWidth: 1,
      borderTopColor: isDark ? "#574528" : "#EAD8B5",
    },

    upcomingItemTitle: {
      color: COLORS.text,
      fontSize: scaleFont(12),
      flex: 1,
    },

    upcomingItemDate: {
      color: isDark ? "#FFD078" : "#9A6700",
      fontSize: scaleFont(12),
      fontWeight: "700",
    },

    categoryArrow: {
      color: COLORS.muted,
      fontSize: scaleFont(25),
      marginLeft: scaleSize(8),
    },

    infoCard: {
      backgroundColor: COLORS.surface,
      borderRadius: scaleSize(15),
      borderWidth: 1,
      borderColor: COLORS.border,
      padding: scaleSize(15),
      marginTop: scaleSize(18),
    },

    infoTitle: {
      color: COLORS.text,
      fontSize: scaleFont(13),
      fontWeight: "800",
    },

    infoText: {
      color: COLORS.muted,
      fontSize: scaleFont(12),
      lineHeight: scaleSize(19),
      marginTop: scaleSize(7),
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

    addVehicleButton: {
      backgroundColor: COLORS.primary,
      paddingHorizontal: scaleSize(25),
      paddingVertical: scaleSize(13),
      borderRadius: scaleSize(12),
      marginTop: scaleSize(20),
    },

    addVehicleButtonText: {
      color: "#FFFFFF",
      fontSize: scaleFont(13),
      fontWeight: "800",
    },

    historyButton: {
      flexDirection: "row",
      alignItems: "center",
      backgroundColor: COLORS.surface,
      borderWidth: 1,
      borderColor: COLORS.border,
      borderRadius: scaleSize(15),
      padding: scaleSize(15),
      marginBottom: scaleSize(16),
    },

    addMaintenanceButton: {
      backgroundColor: COLORS.primary,
      borderRadius: scaleSize(15),
      padding: scaleSize(17),
      marginBottom: scaleSize(18),
      alignItems: "center",
    },

    addMaintenanceButtonText: {
      color: "#FFFFFF",
      fontSize: scaleFont(15),
      fontWeight: "800",
    },

    addMaintenanceDescription: {
      color: "#D5E9FF",
      fontSize: scaleFont(11),
      marginTop: scaleSize(6),
      textAlign: "center",
    },

    maintenanceStatusCard: {
      borderRadius: scaleSize(16),
      borderWidth: 1,
      padding: scaleSize(16),
      marginBottom: scaleSize(16),
    },

    maintenanceNormal: {
      backgroundColor: isDark ? "#102D2B" : "#EAF8F1",
      borderColor: STATUS_COLORS.success,
    },

    maintenanceUpcoming: {
      backgroundColor: isDark ? "#30291A" : "#FFF7E6",
      borderColor: STATUS_COLORS.warning,
    },

    maintenanceUrgent: {
      backgroundColor: isDark ? "#39251D" : "#FFF1E8",
      borderColor: "#FF8A45",
    },

    maintenanceOverdue: {
      backgroundColor: isDark ? "#351D28" : "#FFF0F0",
      borderColor: STATUS_COLORS.danger,
    },

    maintenanceStatusTitle: {
      color: COLORS.text,
      fontSize: scaleFont(13),
      fontWeight: "800",
      letterSpacing: scaleSize(0.5),
    },

    maintenanceRecordTitle: {
      color: COLORS.text,
      fontSize: scaleFont(16),
      fontWeight: "700",
      marginTop: scaleSize(8),
    },

    maintenanceKmRow: {
      flexDirection: "row",
      marginTop: scaleSize(18),
      gap: scaleSize(8),
    },

    maintenanceKmItem: {
      flex: 1,
    },

    maintenanceKmLabel: {
      color: COLORS.muted,
      fontSize: scaleFont(9),
      fontWeight: "700",
    },

    maintenanceKmValue: {
      color: COLORS.text,
      fontSize: scaleFont(13),
      fontWeight: "800",
      marginTop: scaleSize(6),
    },

    maintenanceRemaining: {
      borderTopWidth: 1,
      borderTopColor: COLORS.border,
      marginTop: scaleSize(16),
      paddingTop: scaleSize(13),
    },

    maintenanceRemainingLabel: {
      color: COLORS.muted,
      fontSize: scaleFont(10),
      fontWeight: "700",
    },

    maintenanceRemainingValue: {
      color: STATUS_COLORS.success,
      fontSize: scaleFont(23),
      fontWeight: "800",
      marginTop: scaleSize(5),
    },

    trackingKmCard: {
      backgroundColor: COLORS.surface,
      borderRadius: scaleSize(16),
      borderWidth: 1,
      borderColor: COLORS.border,
      padding: scaleSize(16),
      marginBottom: scaleSize(16),
    },

    trackingKmTitle: {
      color: COLORS.muted,
      fontSize: scaleFont(11),
      fontWeight: "800",
      letterSpacing: scaleSize(0.6),
      marginBottom: scaleSize(10),
    },

    trackingKmInput: {
      height: scaleSize(50),
      backgroundColor: COLORS.background,
      borderWidth: 1,
      borderColor: COLORS.border,
      borderRadius: scaleSize(11),
      paddingHorizontal: scaleSize(14),
      color: COLORS.text,
      fontSize: scaleFont(18),
      fontWeight: "800",
    },

    trackingKmButton: {
      backgroundColor: COLORS.primary,
      minHeight: scaleSize(45),
      borderRadius: scaleSize(11),
      alignItems: "center",
      justifyContent: "center",
      marginTop: scaleSize(12),
    },

    trackingKmButtonText: {
      color: "#FFFFFF",
      fontSize: scaleFont(13),
      fontWeight: "800",
    },

    historyButtonPressed: {
      opacity: 0.75,
      transform: [{ scale: 0.98 }],
      backgroundColor: COLORS.surfaceLight,
    },

    historyInfo: {
      flex: 1,
      paddingRight: scaleSize(10),
    },

    historyTitle: {
      color: COLORS.text,
      fontSize: scaleFont(14),
      fontWeight: "800",
    },

    historyDescription: {
      color: COLORS.muted,
      fontSize: scaleFont(11),
      lineHeight: scaleSize(17),
      marginTop: scaleSize(6),
    },

    historyArrowContainer: {
      width: scaleSize(38),
      height: scaleSize(38),
      borderRadius: scaleSize(12),
      backgroundColor: COLORS.surfaceLight,
      borderWidth: 1,
      borderColor: COLORS.border,
      alignItems: "center",
      justifyContent: "center",
    },

    historyArrow: {
      color: COLORS.primary,
      fontSize: scaleFont(29),
      fontWeight: "700",
      lineHeight: scaleSize(32),
      marginTop: scaleSize(-3),
    },
    recordActions: {
      flexDirection: "row",
      gap: scaleSize(10),
      marginTop: scaleSize(16),
    },

    editRecordButton: {
      flex: 1,
      minHeight: scaleSize(43),
      backgroundColor: COLORS.primary,
      borderRadius: scaleSize(11),
      alignItems: "center",
      justifyContent: "center",
    },

    editRecordButtonText: {
      color: "#FFFFFF",
      fontSize: scaleFont(13),
      fontWeight: "800",
    },

    deleteRecordButton: {
      minWidth: scaleSize(90),
      minHeight: scaleSize(43),
      backgroundColor: isDark ? "#351D28" : "#FFF0F0",
      borderWidth: 1,
      borderColor: STATUS_COLORS.danger,
      borderRadius: scaleSize(11),
      alignItems: "center",
      justifyContent: "center",
    },

    deleteRecordButtonText: {
      color: STATUS_COLORS.danger,
      fontSize: scaleFont(13),
      fontWeight: "800",
    },
  });
