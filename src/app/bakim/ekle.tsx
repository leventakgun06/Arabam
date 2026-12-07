import { DEFAULT_MAINTENANCE_ALERT_SETTINGS } from "@/constants/maintenance";
import { useAuth } from "@/context/AuthContext";
import { useTheme, type ThemeColors } from "@/context/ThemeContext";
import { useResponsiveLayout } from "@/hooks/useResponsiveLayout";
import {
  getMaintenanceRecords,
  saveMaintenanceRecord,
} from "@/services/maintenanceStorage";
import { cancelMaintenanceNotification } from "@/services/notificationService";
import { getActiveVehicle } from "@/services/vehicleStorage";
import type { MaintenanceRecord } from "@/types/maintenance";
import { useLocalSearchParams, useRouter } from "expo-router";
import { useEffect, useState } from "react";
import {
  ActivityIndicator,
  Alert,
  KeyboardAvoidingView,
  Platform,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  View,
} from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";

const SUCCESS = "#35C98A";
const DANGER = "#EF5350";

function todayText() {
  return new Date().toLocaleDateString("tr-TR");
}

function parseDate(value: string): Date | null {
  const parts = value.trim().split(".");

  if (parts.length !== 3) return null;

  const day = Number(parts[0]);
  const month = Number(parts[1]);
  const year = Number(parts[2]);

  if (!day || !month || !year || year < 1900 || year > 2200) {
    return null;
  }

  const date = new Date(year, month - 1, day);

  if (
    date.getFullYear() !== year ||
    date.getMonth() !== month - 1 ||
    date.getDate() !== day
  ) {
    return null;
  }

  return date;
}

function dateToStorage(date: Date): string {
  return date.toISOString();
}

function dateToInput(value: string | null): string {
  if (!value) return "";

  const date = new Date(value);

  if (Number.isNaN(date.getTime())) return "";

  const day = String(date.getDate()).padStart(2, "0");
  const month = String(date.getMonth() + 1).padStart(2, "0");
  const year = date.getFullYear();

  return `${day}.${month}.${year}`;
}

function optionalNumber(value: string): number | null {
  if (!value.trim()) return null;

  const parsed = Number(value.replace(",", "."));

  return Number.isFinite(parsed) && parsed >= 0 ? parsed : null;
}

function formatCurrency(value: number): string {
  return value.toLocaleString("tr-TR", {
    style: "currency",
    currency: "TRY",
  });
}

export default function MaintenanceAdd() {
  const router = useRouter();

  const { isAuthenticated, isLoading: authLoading } = useAuth();

  const { colors: COLORS } = useTheme();
  const { scaleFont, scaleSize, horizontalPadding } = useResponsiveLayout();
  const styles = createStyles(COLORS, scaleFont, scaleSize);

  const params = useLocalSearchParams<{
    category?: string;
    recordId?: string;
  }>();

  const categoryId = Array.isArray(params.category)
    ? params.category[0]
    : params.category;

  const recordId = Array.isArray(params.recordId)
    ? params.recordId[0]
    : params.recordId;

  const [originalRecord, setOriginalRecord] =
    useState<MaintenanceRecord | null>(null);

  const [loadingRecord, setLoadingRecord] = useState(Boolean(recordId));

  const [serviceName, setServiceName] = useState("");
  const [performedAt, setPerformedAt] = useState(todayText());
  const [performedAtKm, setPerformedAtKm] = useState("");
  const [partPrice, setPartPrice] = useState("");
  const [laborPrice, setLaborPrice] = useState("");
  const [intervalKm, setIntervalKm] = useState("");
  const [notes, setNotes] = useState("");

  const [saving, setSaving] = useState(false);
  const [errorMessage, setErrorMessage] = useState("");

  const isEditing = Boolean(recordId);

  useEffect(() => {
    let isActive = true;

    const loadRecord = async () => {
      if (authLoading) return;

      if (!isAuthenticated) {
        setLoadingRecord(false);

        Alert.alert(
          "Ücretsiz Arabam Hesabı",
          "Bakım kaydı eklemek veya düzenlemek için ücretsiz Arabam hesabı oluşturmalı ve e-posta adresinizi doğrulamalısınız.",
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

      if (!recordId) {
        setLoadingRecord(false);
        return;
      }

      setLoadingRecord(true);

      try {
        const vehicle = await getActiveVehicle();

        if (!vehicle) {
          throw new Error("Aktif araç bulunamadı.");
        }

        const records = await getMaintenanceRecords(vehicle.id);

        const foundRecord = records.find(
          (item) =>
            item.id === recordId &&
            item.vehicleId === vehicle.id &&
            (!categoryId || item.category === categoryId),
        );

        if (!foundRecord) {
          throw new Error("Düzenlenecek bakım kaydı bulunamadı.");
        }

        if (!isActive) return;

        setOriginalRecord(foundRecord);
        setServiceName(foundRecord.serviceName ?? "");
        setPerformedAt(dateToInput(foundRecord.performedAt));
        setPerformedAtKm(String(foundRecord.performedAtKm));

        setPartPrice(
          foundRecord.partPrice != null ? String(foundRecord.partPrice) : "",
        );

        setLaborPrice(
          foundRecord.laborPrice != null ? String(foundRecord.laborPrice) : "",
        );

        setIntervalKm(
          foundRecord.intervalKm != null ? String(foundRecord.intervalKm) : "",
        );

        setNotes(foundRecord.notes ?? "");
      } catch (error) {
        console.error("Bakım kaydı yüklenemedi:", error);

        if (isActive) {
          setErrorMessage(
            error instanceof Error ? error.message : "Bakım kaydı yüklenemedi.",
          );
        }
      } finally {
        if (isActive) {
          setLoadingRecord(false);
        }
      }
    };

    loadRecord();

    return () => {
      isActive = false;
    };
  }, [recordId, categoryId, authLoading, isAuthenticated, router]);

  const handleSave = async () => {
    if (authLoading || !isAuthenticated) {
      Alert.alert(
        "Ücretsiz Arabam Hesabı",
        "Bakım kaydetmek için doğrulanmış Arabam hesabı gereklidir.",
      );
      return;
    }

    if (isEditing && !originalRecord) {
      setErrorMessage("Düzenlenecek bakım kaydı yüklenemedi.");
      return;
    }

    if (!serviceName.trim()) {
      setErrorMessage("Servis veya işletme adını gir.");
      return;
    }

    const date = parseDate(performedAt);

    if (!date) {
      setErrorMessage("Bakım tarihini GG.AA.YYYY formatında gir.");
      return;
    }

    const km = performedAtKm.trim() ? Number(performedAtKm) : null;

    if (km !== null && (!Number.isFinite(km) || km < 0)) {
      setErrorMessage("Geçerli bir bakım kilometresi gir.");
      return;
    }

    const partPriceValue = optionalNumber(partPrice);
    const laborPriceValue = optionalNumber(laborPrice);
    const intervalKmValue = optionalNumber(intervalKm);

    if (
      intervalKm.trim() &&
      (intervalKmValue === null || intervalKmValue <= 0)
    ) {
      setErrorMessage("Geçerli ve sıfırdan büyük bir bakım periyodu gir.");
      return;
    }

    const nextKmValue =
      intervalKmValue !== null && km !== null
        ? km + intervalKmValue
        : (originalRecord?.nextDueKm ?? null);

    if (partPrice.trim() && partPriceValue === null) {
      setErrorMessage("Geçerli bir parça fiyatı gir.");
      return;
    }

    if (laborPrice.trim() && laborPriceValue === null) {
      setErrorMessage("Geçerli bir işçilik fiyatı gir.");
      return;
    }

    setErrorMessage("");
    setSaving(true);

    try {
      const vehicle = await getActiveVehicle();

      if (!vehicle) {
        throw new Error("Önce aktif aracını kaydetmelisin.");
      }

      const now = new Date().toISOString();

      const record: MaintenanceRecord = {
        id: originalRecord?.id ?? `maintenance-${Date.now()}`,
        vehicleId: vehicle.id,

        // Eski kayıtların kategori bilgisi korunur.
        ...(originalRecord?.category
          ? { category: originalRecord.category }
          : {}),

        title: serviceName.trim(),
        serviceName: serviceName.trim(),

        performedAt: dateToStorage(date),
        performedAtKm: km,

        partPrice: partPriceValue,
        laborPrice: laborPriceValue,

        // Eski kayıtların bakım aralıkları korunur.
        intervalKm: intervalKmValue,
        intervalMonths: originalRecord?.intervalMonths ?? null,

        // Bakım takibi artık yalnızca kilometre üzerinden yapılır.
        nextDueAt: null,
        nextDueKm: nextKmValue,

        // Eski kayıt yapısıyla uyumluluk için alanlar korunur.
        alertSettings: {
          ...DEFAULT_MAINTENANCE_ALERT_SETTINGS,
          notificationsEnabled: false,
        },

        dateNotificationId: null,

        ...(originalRecord?.timingSystem
          ? { timingSystem: originalRecord.timingSystem }
          : {}),

        notes: notes.trim(),
        createdAt: originalRecord?.createdAt ?? now,
        updatedAt: now,
      };

      await saveMaintenanceRecord(record);

      // Önceki kayda bağlı tarih bildirimi varsa iptal edilir.
      if (originalRecord?.dateNotificationId) {
        try {
          await cancelMaintenanceNotification(
            originalRecord.dateNotificationId,
          );
        } catch (notificationError) {
          console.error(
            "Eski bakım bildirimi iptal edilemedi:",
            notificationError,
          );
        }
      }

      Alert.alert(
        isEditing ? "Bakım kaydı güncellendi" : "Bakım kaydedildi",
        isEditing
          ? "Servis kaydı başarıyla güncellendi."
          : "Servis kaydı başarıyla eklendi.",
        [
          {
            text: "Tamam",
            onPress: () => router.back(),
          },
        ],
      );
    } catch (error) {
      console.error("Bakım kaydedilemedi:", error);

      setErrorMessage(
        error instanceof Error
          ? error.message
          : "Bakım kaydedilirken bir hata oluştu.",
      );
    } finally {
      setSaving(false);
    }
  };

  if (loadingRecord) {
    return (
      <SafeAreaView style={styles.container}>
        <View style={styles.center}>
          <ActivityIndicator size="large" color={COLORS.primary} />
          <Text style={styles.loadingText}>Bakım kaydı yükleniyor...</Text>
        </View>
      </SafeAreaView>
    );
  }

  if (isEditing && !originalRecord) {
    return (
      <SafeAreaView style={styles.container}>
        <View style={styles.center}>
          <Text style={styles.errorText}>
            {errorMessage || "Bakım kaydı bulunamadı."}
          </Text>
          <Pressable style={styles.primaryButton} onPress={() => router.back()}>
            <Text style={styles.primaryButtonText}>Geri Dön</Text>
          </Pressable>
        </View>
      </SafeAreaView>
    );
  }

  const totalPrice =
    (optionalNumber(partPrice) ?? 0) + (optionalNumber(laborPrice) ?? 0);

  return (
    <SafeAreaView style={styles.container} edges={["top", "left", "right"]}>
      <KeyboardAvoidingView
        style={styles.flex}
        behavior={Platform.OS === "ios" ? "padding" : undefined}
      >
        <View
          style={[styles.content, { paddingHorizontal: horizontalPadding }]}
        >
          <View style={styles.header}>
            <Pressable style={styles.backButton} onPress={() => router.back()}>
              <Text style={styles.backButtonText}>‹</Text>
            </Pressable>

            <View style={styles.headerInfo}>
              <Text style={styles.headerTitle}>
                {isEditing ? "SERVİS KAYDINI DÜZENLE" : "BAKIM KAYDI EKLE"}
              </Text>
              <Text style={styles.headerSubtitle}>
                {isEditing
                  ? "Servis fişi bilgilerini güncelle"
                  : "Yapılan bakım işlemini kaydet"}
              </Text>
            </View>

            {Platform.OS === "android" && (
              <Pressable
                style={[
                  styles.headerSaveButton,
                  saving && styles.saveButtonDisabled,
                ]}
                onPress={handleSave}
                disabled={saving}
              >
                {saving ? (
                  <ActivityIndicator color="#FFFFFF" size="small" />
                ) : (
                  <Text style={styles.headerSaveButtonText}>Kaydet</Text>
                )}
              </Pressable>
            )}
          </View>

          <ScrollView
            style={styles.formScroll}
            contentContainerStyle={styles.formScrollContent}
            keyboardShouldPersistTaps="handled"
            showsVerticalScrollIndicator
          >
            <Text style={styles.sectionTitle}>Servis bilgileri</Text>

            <Text style={styles.label}>Servis / işletme adı</Text>
            <TextInput
              style={styles.input}
              value={serviceName}
              onChangeText={setServiceName}
              placeholder="Örn. Garage 50"
              placeholderTextColor={COLORS.muted}
              maxLength={100}
            />

            <Text style={styles.sectionTitle}>Bakım bilgileri</Text>

            <Text style={styles.label}>Bakım tarihi</Text>
            <TextInput
              style={styles.input}
              value={performedAt}
              onChangeText={setPerformedAt}
              placeholder="GG.AA.YYYY"
              placeholderTextColor={COLORS.muted}
              keyboardType="numbers-and-punctuation"
            />

            <Text style={styles.label}>Bakım kilometresi (İsteğe bağlı)</Text>
            <TextInput
              style={styles.input}
              value={performedAtKm}
              onChangeText={setPerformedAtKm}
              placeholder="Örn. 123488 (Boş bırakılabilir)"
              placeholderTextColor={COLORS.muted}
              keyboardType="numeric"
            />

            <Text style={styles.sectionTitle}>Bakım maliyeti</Text>

            <Text style={styles.label}>Parça ücreti (TL)</Text>
            <TextInput
              style={styles.input}
              value={partPrice}
              onChangeText={setPartPrice}
              placeholder="Örn. 1200"
              placeholderTextColor={COLORS.muted}
              keyboardType="decimal-pad"
            />

            <Text style={styles.label}>İşçilik ücreti (TL)</Text>
            <TextInput
              style={styles.input}
              value={laborPrice}
              onChangeText={setLaborPrice}
              placeholder="Örn. 700"
              placeholderTextColor={COLORS.muted}
              keyboardType="decimal-pad"
            />

            <View style={styles.totalCard}>
              <Text style={styles.totalLabel}>GENEL TOPLAM</Text>
              <Text style={styles.totalValue}>
                {formatCurrency(totalPrice)}
              </Text>
            </View>

            <Text style={styles.sectionTitle}>Bakım açıklaması</Text>
            <TextInput
              style={[styles.input, styles.notesInput]}
              value={notes}
              onChangeText={setNotes}
              placeholder="Örn. Motor yağı, yağ filtresi, hava filtresi ve antifriz değişimi."
              placeholderTextColor={COLORS.muted}
              multiline
              textAlignVertical="top"
            />

            <Text style={styles.sectionTitle}>Bakım periyodu</Text>

            <Text style={styles.optionalInfo}>
              Bir sonraki bakımın kaç kilometre sonra yapılacağını gir. Örneğin
              6000 veya 10000 KM. Bu alan isteğe bağlıdır.
            </Text>

            <Text style={styles.label}>Bakım periyodu (KM)</Text>
            <TextInput
              style={styles.input}
              value={intervalKm}
              onChangeText={setIntervalKm}
              placeholder="Örn. 6000"
              placeholderTextColor={COLORS.muted}
              keyboardType="numeric"
            />

            {intervalKm.trim() &&
              Number.isFinite(Number(intervalKm)) &&
              Number(intervalKm) > 0 &&
              performedAtKm.trim() &&
              Number.isFinite(Number(performedAtKm)) && (
                <View style={styles.nextMaintenanceCard}>
                  <Text style={styles.nextMaintenanceLabel}>
                    HESAPLANAN GELECEK BAKIM KM
                  </Text>
                  <Text style={styles.nextMaintenanceValue}>
                    {(
                      Number(performedAtKm) + Number(intervalKm)
                    ).toLocaleString("tr-TR")}{" "}
                    KM
                  </Text>
                  <Text style={styles.optionalInfo}>
                    Bakım kilometresi + bakım periyodu
                  </Text>
                </View>
              )}

            {errorMessage ? (
              <Text style={styles.errorMessage}>{errorMessage}</Text>
            ) : null}
          </ScrollView>

          {Platform.OS === "ios" && (
            <View style={styles.bottomActions}>
              <Pressable
                style={[styles.saveButton, saving && styles.saveButtonDisabled]}
                onPress={handleSave}
                disabled={saving}
              >
                {saving ? (
                  <ActivityIndicator color="#FFFFFF" />
                ) : (
                  <Text style={styles.saveButtonText}>
                    {isEditing
                      ? "Değişiklikleri Kaydet"
                      : "Bakım Kaydını Kaydet"}
                  </Text>
                )}
              </Pressable>
            </View>
          )}
        </View>
      </KeyboardAvoidingView>
    </SafeAreaView>
  );
}

const createStyles = (
  COLORS: ThemeColors,
  scaleFont: (value: number) => number = (value) => value,
  scaleSize: (value: number) => number = (value) => value,
) =>
  StyleSheet.create({
    flex: {
      flex: 1,
    },
    container: {
      flex: 1,
      backgroundColor: COLORS.background,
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
    headerSaveButton: {
      minWidth: scaleSize(78),
      height: scaleSize(42),
      paddingHorizontal: scaleSize(12),
      borderRadius: scaleSize(12),
      backgroundColor: COLORS.primary,
      alignItems: "center",
      justifyContent: "center",
      marginLeft: scaleSize(8),
    },

    headerSaveButtonText: {
      color: "#FFFFFF",
      fontSize: scaleFont(14),
      fontWeight: "800",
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
      fontSize: scaleFont(22),
      fontWeight: "800",
      letterSpacing: scaleSize(1),
    },
    headerSubtitle: {
      color: COLORS.muted,
      fontSize: scaleFont(12),
      marginTop: scaleSize(3),
    },
    sectionTitle: {
      color: COLORS.text,
      fontSize: scaleFont(17),
      fontWeight: "800",
      marginTop: scaleSize(18),
      marginBottom: scaleSize(13),
    },
    label: {
      color: COLORS.muted,
      fontSize: scaleFont(12),
      fontWeight: "600",
      marginBottom: scaleSize(7),
      marginTop: scaleSize(11),
    },
    input: {
      minHeight: scaleSize(49),
      backgroundColor: COLORS.surface,
      borderWidth: 1,
      borderColor: COLORS.border,
      borderRadius: scaleSize(12),
      paddingHorizontal: scaleSize(14),
      paddingVertical: scaleSize(12),
      color: COLORS.text,
      fontSize: scaleFont(14),
    },
    notesInput: {
      minHeight: scaleSize(110),
    },
    totalCard: {
      backgroundColor: COLORS.surfaceLight,
      borderRadius: scaleSize(14),
      borderWidth: 1,
      borderColor: COLORS.primary,
      padding: scaleSize(17),
      marginTop: scaleSize(17),
    },
    totalLabel: {
      color: COLORS.muted,
      fontSize: scaleFont(11),
      fontWeight: "700",
      letterSpacing: scaleSize(1),
    },
    totalValue: {
      color: SUCCESS,
      fontSize: scaleFont(25),
      fontWeight: "800",
      marginTop: scaleSize(6),
    },
    optionalInfo: {
      color: COLORS.muted,
      fontSize: scaleFont(12),
      lineHeight: scaleSize(19),
      marginBottom: scaleSize(8),
    },
    errorMessage: {
      color: DANGER,
      fontSize: scaleFont(12),
      lineHeight: scaleSize(18),
      marginTop: scaleSize(14),
    },
    loadingText: {
      color: COLORS.muted,
      fontSize: scaleFont(13),
      marginTop: scaleSize(12),
    },
    saveButton: {
      minHeight: scaleSize(52),
      backgroundColor: COLORS.primary,
      borderRadius: scaleSize(14),
      alignItems: "center",
      justifyContent: "center",
      marginTop: scaleSize(24),
    },
    saveButtonDisabled: {
      opacity: 0.65,
    },
    saveButtonText: {
      color: COLORS.text,
      fontSize: scaleFont(15),
      fontWeight: "800",
    },
    center: {
      flex: 1,
      alignItems: "center",
      justifyContent: "center",
      padding: scaleSize(24),
    },
    errorText: {
      color: COLORS.text,
      fontSize: scaleFont(16),
      textAlign: "center",
    },
    primaryButton: {
      backgroundColor: COLORS.primary,
      paddingHorizontal: scaleSize(20),
      paddingVertical: scaleSize(12),
      borderRadius: scaleSize(12),
      marginTop: scaleSize(18),
    },
    primaryButtonText: {
      color: COLORS.text,
      fontWeight: "800",
      fontSize: scaleFont(14),
    },
    nextMaintenanceCard: {
      backgroundColor: COLORS.surfaceLight,
      borderRadius: scaleSize(14),
      borderWidth: 1,
      borderColor: SUCCESS,
      padding: scaleSize(16),
      marginTop: scaleSize(14),
    },
    nextMaintenanceLabel: {
      color: COLORS.muted,
      fontSize: scaleFont(11),
      fontWeight: "700",
      letterSpacing: scaleSize(1),
    },
    nextMaintenanceValue: {
      color: SUCCESS,
      fontSize: scaleFont(24),
      fontWeight: "800",
      marginTop: scaleSize(7),
      marginBottom: scaleSize(5),
    },
    content: {
      flex: 1,
      paddingTop: scaleSize(12),
      paddingBottom: scaleSize(8),
    },
    formScroll: {
      flex: 1,
      minHeight: 0,
    },
    formScrollContent: {
      paddingBottom: scaleSize(20),
    },
    bottomActions: {
      paddingTop: scaleSize(4),
      paddingBottom: Platform.OS === "android" ? scaleSize(65) : scaleSize(35),
    },
  });
