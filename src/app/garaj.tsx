import { useResponsiveLayout } from "@/hooks/useResponsiveLayout";
import {
  deletePreviewVehicle,
  deleteVehicle,
  getPreviewVehicle,
  getVehicleStorage,
  setActiveVehicle,
} from "@/services/vehicleStorage";
import { useFocusEffect, useRouter } from "expo-router";
import { useCallback, useState } from "react";
import {
  ActivityIndicator,
  Alert,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  View,
} from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";

import {
  deleteMaintenanceRecord,
  getMaintenanceRecords,
} from "@/services/maintenanceStorage";

import { useAuth } from "@/context/AuthContext";
import { deleteExpenseRecordsByVehicle } from "@/services/expenseStorage";
import { deleteFuelRecordsByVehicle } from "@/services/fuelStorage";
import {
  cancelMaintenanceNotification,
  cancelVehicleReminderNotification,
} from "@/services/notificationService";
import {
  deleteVehicleRemindersByVehicle,
  getVehicleReminders,
} from "@/services/vehicleReminderStorage";
import type { PreviewVehicle, VehicleProfile } from "@/types/vehicle";
import { ThemeColors, useTheme } from "../context/ThemeContext";

export default function Garaj() {
  const router = useRouter();

  const [previewVehicle, setPreviewVehicle] = useState<PreviewVehicle | null>(
    null,
  );
  const { isAuthenticated, isLoading: authLoading } = useAuth();
  const { colors: COLORS } = useTheme();

  const { scaleFont, scaleSize, horizontalPadding } = useResponsiveLayout();

  const styles = createStyles(COLORS, scaleFont, scaleSize);

  const [vehicles, setVehicles] = useState<VehicleProfile[]>([]);
  const [activeVehicleId, setActiveVehicleId] = useState<string | null>(null);
  const [loading, setLoading] = useState(true);
  const [busyVehicleId, setBusyVehicleId] = useState<string | null>(null);

  const showAccountRequired = (feature: string) => {
    Alert.alert(
      "Ücretsiz Arabam Hesabı",
      `${feature} işlemini gerçekleştirmek için ücretsiz Arabam hesabı oluşturmalısınız.`,
      [
        { text: "Daha Sonra", style: "cancel" },
        {
          text: "Hesap Oluştur",
          onPress: () => router.push("/kayit" as never),
        },
        {
          text: "Giriş Yap",
          onPress: () => router.push("/giris" as never),
        },
      ],
    );
  };

  const loadVehicles = useCallback(async () => {
    if (authLoading) return;

    try {
      if (!isAuthenticated) {
        setVehicles([]);
        setActiveVehicleId(null);

        const preview = await getPreviewVehicle();
        setPreviewVehicle(preview);

        return;
      }

      setPreviewVehicle(null);

      const storage = await getVehicleStorage();

      setVehicles(storage.vehicles);
      setActiveVehicleId(storage.activeVehicleId);
    } catch (error) {
      console.error("Garaj bilgileri yüklenemedi:", error);
      Alert.alert("Hata", "Araç bilgileri yüklenemedi.");
    } finally {
      setLoading(false);
    }
  }, [authLoading, isAuthenticated]);

  useFocusEffect(
    useCallback(() => {
      setLoading(true);
      loadVehicles();
    }, [loadVehicles]),
  );

  const handleAddVehicle = () => {
    if (!isAuthenticated) {
      showAccountRequired("Yeni araç ekleme");
      return;
    }

    router.push({
      pathname: "/arac-ekle",
      params: { mode: "add" },
    });
  };

  const handleSelectVehicle = async (vehicle: VehicleProfile) => {
    if (!isAuthenticated) {
      showAccountRequired("Aktif araç değiştirme");
      return;
    }

    if (vehicle.id === activeVehicleId) return;

    try {
      setBusyVehicleId(vehicle.id);

      await setActiveVehicle(vehicle.id);

      setActiveVehicleId(vehicle.id);

      Alert.alert(
        "Araç değiştirildi",
        `${vehicle.brand} ${vehicle.model} artık aktif aracın.`,
      );
    } catch (error) {
      console.error("Aktif araç değiştirilemedi:", error);
      Alert.alert("Hata", "Araç seçimi yapılamadı.");
    } finally {
      setBusyVehicleId(null);
    }
  };

  const handleEditVehicle = (vehicle: VehicleProfile) => {
    if (!isAuthenticated) {
      showAccountRequired("Araç bilgilerini düzenleme");
      return;
    }

    router.push({
      pathname: "/arac-ekle",
      params: {
        vehicleId: vehicle.id,
        returnTo: "garage",
      },
    });
  };

  const handleEditPreviewVehicle = () => {
    router.push({
      pathname: "/arac-ekle",
      params: {
        mode: "preview-edit",
        returnTo: "garage",
      },
    });
  };

  const handleDeletePreviewVehicle = () => {
    Alert.alert(
      "Ön İzleme Aracını Sil",
      `${previewVehicle?.brand ?? ""} ${previewVehicle?.model ?? ""} aracını silmek istediğine emin misin? Bu işlem geri alınamaz.`,
      [
        {
          text: "Vazgeç",
          style: "cancel",
        },
        {
          text: "Aracı Sil",
          style: "destructive",
          onPress: () => {
            void confirmDeletePreviewVehicle();
          },
        },
      ],
    );
  };

  const confirmDeletePreviewVehicle = async () => {
    try {
      setBusyVehicleId("preview");

      await deletePreviewVehicle();
      setPreviewVehicle(null);

      Alert.alert("Araç silindi", "Ön izleme aracın başarıyla silindi.");
    } catch (error) {
      console.error("Ön izleme aracı silinemedi:", error);
      Alert.alert("Hata", "Araç silinemedi. Lütfen tekrar dene.");
    } finally {
      setBusyVehicleId(null);
    }
  };

  const handleDeleteVehicle = (vehicle: VehicleProfile) => {
    if (!isAuthenticated) {
      showAccountRequired("Araç silme");
      return;
    }
    Alert.alert(
      "Aracı Sil",
      `${vehicle.brand} ${vehicle.model} (${vehicle.plate}) ve bu araca ait bakım, yakıt, masraf, muayene ve sigorta kayıtları kalıcı olarak silinecek. Bu işlem geri alınamaz.`,
      [
        {
          text: "Vazgeç",
          style: "cancel",
        },
        {
          text: "Aracı Sil",
          style: "destructive",
          onPress: () => {
            void confirmDeleteVehicle(vehicle);
          },
        },
      ],
    );
  };

  const confirmDeleteVehicle = async (vehicle: VehicleProfile) => {
    try {
      setBusyVehicleId(vehicle.id);

      // 1. Bakım kayıtlarını ve bildirimlerini sil.
      const maintenanceRecords = await getMaintenanceRecords(vehicle.id);

      for (const record of maintenanceRecords) {
        if (record.dateNotificationId) {
          await cancelMaintenanceNotification(record.dateNotificationId);
        }

        await deleteMaintenanceRecord(record.id);
      }

      // 2. Muayene ve sigorta bildirimlerini iptal et.
      const reminders = await getVehicleReminders(vehicle.id);

      for (const reminder of reminders) {
        if (reminder.notificationId) {
          await cancelVehicleReminderNotification(reminder.notificationId);
        }
      }

      // 3. Araç hatırlatma kayıtlarını sil.
      await deleteVehicleRemindersByVehicle(vehicle.id);

      // 4. Yakıt kayıtlarını sil.
      await deleteFuelRecordsByVehicle(vehicle.id);

      // 5. Masraf kayıtlarını sil.
      await deleteExpenseRecordsByVehicle(vehicle.id);

      // 6. Son olarak araç kaydını sil.
      await deleteVehicle(vehicle.id);

      await loadVehicles();

      Alert.alert(
        "Araç silindi",
        `${vehicle.brand} ${vehicle.model} (${vehicle.plate}) ve bu araca ait tüm kayıtlar başarıyla silindi.`,
      );
    } catch (error) {
      console.error("Araç silinemedi:", error);

      Alert.alert(
        "Silme işlemi başarısız",
        "Araç veya ilişkili kayıtlar tamamen silinememiş olabilir. Lütfen tekrar kontrol et.",
      );
    } finally {
      setBusyVehicleId(null);
    }
  };

  const renderVehicle = (vehicle: VehicleProfile) => {
    const isActive = vehicle.id === activeVehicleId;
    const isBusy = busyVehicleId === vehicle.id;

    return (
      <View key={vehicle.id} style={styles.vehicleCard}>
        <View style={styles.vehicleHeader}>
          <View style={styles.vehicleIdentity}>
            <View
              style={[styles.colorCircle, { backgroundColor: vehicle.color }]}
            />

            <View style={styles.vehicleNameContainer}>
              <Text style={styles.vehicleName}>
                {vehicle.brand} {vehicle.model}
              </Text>
              <Text style={styles.vehicleYear}>
                Model yılı: {vehicle.modelYear}
              </Text>
            </View>
          </View>

          {isActive && (
            <View style={styles.activeBadge}>
              <View style={styles.activeDot} />
              <Text style={styles.activeBadgeText}>AKTİF</Text>
            </View>
          )}
        </View>

        <View style={styles.vehicleDetails}>
          <View style={styles.detailItem}>
            <Text style={styles.detailLabel}>PLAKA</Text>
            <Text style={styles.detailValue}>{vehicle.plate}</Text>
          </View>

          <View style={styles.detailItem}>
            <Text style={styles.detailLabel}>RENK</Text>
            <Text style={styles.detailValue}>{vehicle.colorName}</Text>
          </View>

          <View style={styles.detailItem}>
            <Text style={styles.detailLabel}>KİLOMETRE</Text>
            <Text style={styles.detailValue}>
              {vehicle.currentKm !== undefined
                ? `${vehicle.currentKm.toLocaleString("tr-TR")} KM`
                : "Belirtilmedi"}
            </Text>
          </View>
        </View>

        <View style={styles.cardActions}>
          {!isActive && (
            <Pressable
              onPress={() => handleSelectVehicle(vehicle)}
              disabled={isBusy || busyVehicleId !== null}
              style={({ pressed }) => [
                styles.actionButton,
                styles.selectButton,
                pressed && styles.pressed,
              ]}
            >
              {isBusy ? (
                <ActivityIndicator color="#FFFFFF" size="small" />
              ) : (
                <Text style={styles.actionText}>Aktif Yap</Text>
              )}
            </Pressable>
          )}

          <Pressable
            onPress={() => handleEditVehicle(vehicle)}
            disabled={busyVehicleId !== null}
            style={({ pressed }) => [
              styles.actionButton,
              styles.editButton,
              pressed && styles.pressed,
            ]}
          >
            <Text style={[styles.actionText, styles.editActionText]}>
              Düzenle
            </Text>
          </Pressable>

          <Pressable
            onPress={() => handleDeleteVehicle(vehicle)}
            disabled={busyVehicleId !== null}
            style={({ pressed }) => [
              styles.actionButton,
              styles.deleteButton,
              pressed && styles.pressed,
            ]}
          >
            <Text style={styles.actionText}>Sil</Text>
          </Pressable>
        </View>
      </View>
    );
  };

  return (
    <SafeAreaView style={styles.safeArea} edges={["top", "left", "right"]}>
      <View style={[styles.content, { paddingHorizontal: horizontalPadding }]}>
        <Pressable onPress={() => router.back()} style={styles.backButton}>
          <Text style={styles.backText}>‹ Geri</Text>
        </Pressable>

        <Text style={styles.eyebrow}>ARABAM • ARAÇ YÖNETİMİ</Text>

        <Text style={styles.title}>Araç Garajım</Text>

        <Text style={styles.subtitle}>
          Araçlarını tek bir yerden yönet, aktif aracını seç ve bilgilerini
          güncelle.
        </Text>

        <View style={styles.summaryCard}>
          <View>
            <Text style={styles.summaryLabel}>
              {isAuthenticated ? "KAYITLI ARAÇ SAYISI" : "ÖN İZLEME ARACI"}
            </Text>

            <Text style={styles.summaryNumber}>
              {isAuthenticated ? vehicles.length : previewVehicle ? "1" : "0"}
            </Text>
          </View>

          <View style={styles.summaryIcon}>
            <Text style={styles.summaryIconText}>🚘</Text>
          </View>
        </View>

        <Pressable
          onPress={handleAddVehicle}
          style={({ pressed }) => [styles.addButton, pressed && styles.pressed]}
        >
          <Text style={styles.addButtonText}>＋ Yeni Araç Ekle</Text>
        </Pressable>

        <View style={styles.sectionHeader}>
          <Text style={styles.sectionTitle}>Araçlarım</Text>
          <Text style={styles.sectionCount}>
            {isAuthenticated
              ? `${vehicles.length} ARAÇ`
              : previewVehicle
                ? "1 ÖN İZLEME"
                : "0 ARAÇ"}
          </Text>
        </View>

        <ScrollView
          style={styles.vehicleList}
          contentContainerStyle={styles.vehicleListContent}
          showsVerticalScrollIndicator={true}
          keyboardShouldPersistTaps="handled"
        >
          {loading ? (
            <View style={styles.loadingContainer}>
              <ActivityIndicator color={COLORS.primary} size="large" />
              <Text style={styles.loadingText}>Araçlar yükleniyor...</Text>
            </View>
          ) : !isAuthenticated && previewVehicle ? (
            <View style={styles.vehicleCard}>
              <View style={styles.vehicleHeader}>
                <View style={styles.vehicleIdentity}>
                  <View
                    style={[
                      styles.colorCircle,
                      { backgroundColor: previewVehicle.color },
                    ]}
                  />

                  <View style={styles.vehicleNameContainer}>
                    <Text style={styles.vehicleName}>
                      {previewVehicle.brand} {previewVehicle.model}
                    </Text>
                    <Text style={styles.vehicleYear}>
                      Model yılı: {previewVehicle.modelYear}
                    </Text>
                  </View>
                </View>

                <View style={styles.activeBadge}>
                  <Text style={styles.activeBadgeText}>ÖN İZLEME</Text>
                </View>
              </View>

              <View style={styles.vehicleDetails}>
                <View style={styles.detailItem}>
                  <Text style={styles.detailLabel}>PLAKA</Text>
                  <Text style={styles.detailValue}>{previewVehicle.plate}</Text>
                </View>

                <View style={styles.detailItem}>
                  <Text style={styles.detailLabel}>RENK</Text>
                  <Text style={styles.detailValue}>
                    {previewVehicle.colorName}
                  </Text>
                </View>
              </View>
              <View style={styles.cardActions}>
                <Pressable
                  onPress={handleEditPreviewVehicle}
                  disabled={busyVehicleId !== null}
                  style={({ pressed }) => [
                    styles.actionButton,
                    styles.editButton,
                    pressed && styles.pressed,
                  ]}
                >
                  <Text style={[styles.actionText, styles.editActionText]}>
                    Düzenle
                  </Text>
                </Pressable>

                <Pressable
                  onPress={handleDeletePreviewVehicle}
                  disabled={busyVehicleId !== null}
                  style={({ pressed }) => [
                    styles.actionButton,
                    styles.deleteButton,
                    pressed && styles.pressed,
                  ]}
                >
                  {busyVehicleId === "preview" ? (
                    <ActivityIndicator color="#FFFFFF" size="small" />
                  ) : (
                    <Text style={styles.actionText}>Sil</Text>
                  )}
                </Pressable>
              </View>
              <Text style={styles.emptyText}>
                Araç bilgilerin ön izleme amacıyla gösteriliyor. Araç yönetimi
                ve diğer özellikleri kullanmak için ücretsiz Arabam hesabı
                oluşturmalısın.
              </Text>
            </View>
          ) : vehicles.length === 0 ? (
            <View style={styles.emptyCard}>
              <Text style={styles.emptyIcon}>🚗</Text>
              <Text style={styles.emptyTitle}>Henüz aracın yok</Text>
              <Text style={styles.emptyText}>
                Garajına ilk aracını ekleyerek başlayabilirsin.
              </Text>
            </View>
          ) : (
            vehicles.map(renderVehicle)
          )}

          <Text style={styles.footer}>
            Araçlarına ait bakım kayıtları araç bazında ayrı tutulur.
          </Text>
        </ScrollView>
      </View>
    </SafeAreaView>
  );
}

const createStyles = (
  COLORS: ThemeColors,
  scaleFont: (value: number) => number = (value) => value,
  scaleSize: (value: number) => number = (value) => value,
) =>
  StyleSheet.create({
    safeArea: {
      flex: 1,
      backgroundColor: COLORS.background,
    },
    content: {
      flex: 1,
      paddingTop: scaleSize(12),
      paddingBottom: scaleSize(10),
    },
    backButton: {
      alignSelf: "flex-start",
      paddingVertical: scaleSize(9),
      paddingRight: scaleSize(16),
      marginBottom: scaleSize(24),
    },
    backText: {
      color: COLORS.primary,
      fontFamily: "Oswald-Medium",
      fontSize: scaleFont(17),
    },
    eyebrow: {
      color: COLORS.primary,
      fontFamily: "Oswald-Medium",
      fontSize: scaleFont(12),
      letterSpacing: scaleSize(1.5),
    },
    title: {
      color: COLORS.text,
      fontFamily: "Oswald-Bold",
      fontSize: scaleFont(30),
      marginTop: scaleSize(7),
    },
    subtitle: {
      color: COLORS.muted,
      fontFamily: "Oswald-Regular",
      fontSize: scaleFont(14),
      lineHeight: scaleSize(22),
      marginTop: scaleSize(5),
      marginBottom: scaleSize(22),
    },
    summaryCard: {
      backgroundColor: COLORS.surface,
      borderWidth: 1,
      borderColor: COLORS.border,
      borderRadius: scaleSize(17),
      padding: scaleSize(18),
      flexDirection: "row",
      alignItems: "center",
      justifyContent: "space-between",
      marginBottom: scaleSize(16),
    },
    summaryLabel: {
      color: COLORS.muted,
      fontFamily: "Oswald-Medium",
      fontSize: scaleFont(11),
      letterSpacing: scaleSize(1),
    },
    summaryNumber: {
      color: COLORS.text,
      fontFamily: "Oswald-Bold",
      fontSize: scaleFont(32),
      marginTop: scaleSize(3),
    },
    summaryIcon: {
      width: scaleSize(55),
      height: scaleSize(55),
      borderRadius: scaleSize(15),
      backgroundColor: COLORS.surfaceLight,
      alignItems: "center",
      justifyContent: "center",
    },
    summaryIconText: {
      fontSize: scaleFont(27),
    },
    addButton: {
      minHeight: scaleSize(53),
      backgroundColor: COLORS.primary,
      borderRadius: scaleSize(12),
      alignItems: "center",
      justifyContent: "center",
      marginBottom: scaleSize(29),
    },
    addButtonText: {
      color: COLORS.text,
      fontFamily: "Oswald-Bold",
      fontSize: scaleFont(17),
    },
    sectionHeader: {
      flexDirection: "row",
      alignItems: "center",
      justifyContent: "space-between",
      marginBottom: scaleSize(14),
    },
    sectionTitle: {
      color: COLORS.text,
      fontFamily: "Oswald-Bold",
      fontSize: scaleFont(21),
    },
    sectionCount: {
      color: COLORS.muted,
      fontFamily: "Oswald-Medium",
      fontSize: scaleFont(11),
    },
    vehicleCard: {
      backgroundColor: COLORS.surface,
      borderWidth: 1,
      borderColor: COLORS.border,
      borderRadius: scaleSize(17),
      padding: scaleSize(16),
      marginBottom: scaleSize(15),
    },
    vehicleHeader: {
      flexDirection: "row",
      alignItems: "center",
      justifyContent: "space-between",
      gap: scaleSize(8),
    },
    vehicleIdentity: {
      flex: 1,
      flexDirection: "row",
      alignItems: "center",
      gap: scaleSize(12),
    },
    colorCircle: {
      width: scaleSize(40),
      height: scaleSize(40),
      borderRadius: scaleSize(20),
      borderWidth: 2,
      borderColor: COLORS.border,
    },
    vehicleNameContainer: {
      flex: 1,
    },
    vehicleName: {
      color: COLORS.text,
      fontFamily: "Oswald-Bold",
      fontSize: scaleFont(19),
    },
    vehicleYear: {
      color: COLORS.muted,
      fontFamily: "Oswald-Regular",
      fontSize: scaleFont(12),
      marginTop: scaleSize(1),
    },
    activeBadge: {
      flexDirection: "row",
      alignItems: "center",
      gap: scaleSize(5),
      backgroundColor: "#123C35",
      paddingHorizontal: scaleSize(9),
      paddingVertical: scaleSize(6),
      borderRadius: scaleSize(20),
    },
    activeDot: {
      width: scaleSize(7),
      height: scaleSize(7),
      borderRadius: scaleSize(4),
      backgroundColor: "#28B879",
    },
    activeBadgeText: {
      color: "#28B879",
      fontFamily: "Oswald-Bold",
      fontSize: scaleFont(10),
    },
    vehicleDetails: {
      flexDirection: "row",
      flexWrap: "wrap",
      backgroundColor: COLORS.background,
      borderRadius: scaleSize(11),
      padding: scaleSize(12),
      marginTop: scaleSize(16),
      gap: scaleSize(12),
    },
    detailItem: {
      flex: 1,
      minWidth: "25%",
    },
    detailLabel: {
      color: COLORS.muted,
      fontFamily: "Oswald-Medium",
      fontSize: scaleFont(10),
      letterSpacing: scaleSize(0.5),
    },
    detailValue: {
      color: COLORS.text,
      fontFamily: "Oswald-Medium",
      fontSize: scaleFont(13),
      marginTop: scaleSize(4),
    },
    cardActions: {
      flexDirection: "row",
      flexWrap: "wrap",
      gap: scaleSize(8),
      marginTop: scaleSize(15),
    },
    actionButton: {
      flex: 1,
      minWidth: scaleSize(75),
      minHeight: scaleSize(40),
      borderRadius: scaleSize(9),
      alignItems: "center",
      justifyContent: "center",
      paddingHorizontal: scaleSize(8),
    },
    selectButton: {
      backgroundColor: COLORS.primary,
    },
    editButton: {
      backgroundColor: COLORS.surfaceLight,
      borderWidth: 1,
      borderColor: COLORS.border,
    },
    editActionText: {
      color: COLORS.text,
    },
    deleteButton: {
      backgroundColor: "#54252D",
    },
    actionText: {
      color: COLORS.text,
      fontFamily: "Oswald-Medium",
      fontSize: scaleFont(13),
    },
    pressed: {
      opacity: 0.7,
    },
    loadingContainer: {
      paddingVertical: scaleSize(45),
      alignItems: "center",
      gap: scaleSize(12),
    },
    loadingText: {
      color: COLORS.muted,
      fontFamily: "Oswald-Regular",
      fontSize: scaleFont(13),
    },
    emptyCard: {
      backgroundColor: COLORS.surface,
      borderWidth: 1,
      borderColor: COLORS.border,
      borderRadius: scaleSize(17),
      padding: scaleSize(28),
      alignItems: "center",
    },
    emptyIcon: {
      fontSize: scaleFont(42),
      marginBottom: scaleSize(12),
    },
    emptyTitle: {
      color: COLORS.text,
      fontFamily: "Oswald-Bold",
      fontSize: scaleFont(20),
    },
    emptyText: {
      color: COLORS.muted,
      fontFamily: "Oswald-Regular",
      fontSize: scaleFont(13),
      textAlign: "center",
      lineHeight: scaleSize(21),
      marginTop: scaleSize(6),
    },
    footer: {
      color: COLORS.muted,
      fontFamily: "Oswald-Regular",
      fontSize: scaleFont(12),
      textAlign: "center",
      lineHeight: scaleSize(19),
      marginTop: scaleSize(15),
    },
    vehicleList: {
      flex: 1,
      minHeight: 0,
    },
    vehicleListContent: {
      flexGrow: 1,
      paddingBottom: scaleSize(100),
    },
  });
