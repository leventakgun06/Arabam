import { useAuth } from "@/context/AuthContext";
import { ThemeColors, useTheme } from "@/context/ThemeContext";
import { useResponsiveLayout } from "@/hooks/useResponsiveLayout";
import { getFuelRecords } from "@/services/fuelStorage";
import { getActiveVehicle } from "@/services/vehicleStorage";
import type { FuelRecord, FuelType } from "@/types/fuel";
import type { VehicleProfile } from "@/types/vehicle";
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

const GREEN = "#35C98A";

const FUEL_TYPES: FuelType[] = ["benzin", "dizel", "lpg"];

const fuelLabel = (type: FuelType) => {
  switch (type) {
    case "benzin":
      return "Benzin";
    case "dizel":
      return "Dizel";
    case "lpg":
      return "LPG";
  }
};

const formatNumber = (value: number, digits = 1) =>
  value.toLocaleString("tr-TR", {
    minimumFractionDigits: 0,
    maximumFractionDigits: digits,
  });

const formatCurrency = (value: number) =>
  value.toLocaleString("tr-TR", {
    style: "currency",
    currency: "TRY",
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  });

const formatDate = (value: string) => {
  const date = new Date(value);

  if (Number.isNaN(date.getTime())) return "Tarih belirtilmedi";

  return date.toLocaleDateString("tr-TR", {
    day: "2-digit",
    month: "long",
    year: "numeric",
  });
};

export default function FuelIndexScreen() {
  const router = useRouter();

  const { isAuthenticated, isLoading: authLoading } = useAuth();

  const { colors: COLORS, theme } = useTheme();
  const { scaleFont, scaleSize, horizontalPadding } = useResponsiveLayout();
  const styles = createStyles(COLORS, scaleFont, scaleSize);

  const [vehicle, setVehicle] = useState<VehicleProfile | null>(null);
  const [records, setRecords] = useState<FuelRecord[]>([]);
  const [loading, setLoading] = useState(true);

  const loadData = useCallback(async () => {
    if (authLoading) return;

    if (!isAuthenticated) {
      setVehicle(null);
      setRecords([]);
      setLoading(false);

      Alert.alert(
        "Ücretsiz Arabam Hesabı",
        "Yakıt takibini kullanmak için ücretsiz Arabam hesabı oluşturmalı ve e-posta adresinizi doğrulamalısınız.",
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

    setLoading(true);

    try {
      const activeVehicle = await getActiveVehicle();

      setVehicle(activeVehicle);

      if (!activeVehicle) {
        setRecords([]);
        return;
      }

      const fuelRecords = await getFuelRecords(activeVehicle.id);
      setRecords(fuelRecords);
    } catch (error) {
      console.error("Yakıt bilgileri yüklenemedi:", error);
      setRecords([]);
    } finally {
      setLoading(false);
    }
  }, [authLoading, isAuthenticated, router]);

  useFocusEffect(
    useCallback(() => {
      loadData();
    }, [loadData]),
  );

  const latestRecord = records[0] ?? null;

  const latestConsumptionRecord =
    records.find(
      (record) =>
        record.startKm !== undefined &&
        record.endKm !== null &&
        record.endKm !== undefined &&
        record.consumptionPer100Km !== null &&
        record.consumptionPer100Km > 0,
    ) ?? null;

  const totalExpense = records.reduce(
    (total, record) => total + record.totalPrice,
    0,
  );

  const totalLiters = records.reduce(
    (total, record) => total + record.liters,
    0,
  );

  const getFuelConsumption = (fuelType: FuelType) => {
    const validRecords = records.filter(
      (record) =>
        record.fuelType === fuelType &&
        record.startKm !== undefined &&
        record.endKm !== null &&
        record.endKm !== undefined &&
        record.distanceSinceLastFill !== null &&
        record.distanceSinceLastFill > 0 &&
        record.consumptionPer100Km !== null &&
        record.consumptionPer100Km > 0,
    );

    if (validRecords.length === 0) return null;

    const liters = validRecords.reduce(
      (total, record) => total + record.liters,
      0,
    );

    const distance = validRecords.reduce(
      (total, record) => total + (record.distanceSinceLastFill ?? 0),
      0,
    );

    if (distance <= 0) return null;

    return (liters / distance) * 100;
  };

  const renderStatCard = (
    label: string,
    value: string,
    description: string,
  ) => (
    <View style={styles.statCard}>
      <Text style={styles.statLabel}>{label}</Text>
      <Text style={styles.statValue}>{value}</Text>
      <Text style={styles.statDescription}>{description}</Text>
    </View>
  );

  const renderFuelCard = (fuelType: FuelType) => {
    const consumption = getFuelConsumption(fuelType);

    return (
      <View key={fuelType} style={styles.fuelTypeCard}>
        <View style={styles.fuelTypeIcon}>
          <Text style={styles.fuelTypeIconText}>
            {fuelType === "lpg" ? "LPG" : fuelType === "benzin" ? "B" : "D"}
          </Text>
        </View>

        <View style={styles.fuelTypeInfo}>
          <Text style={styles.fuelTypeName}>{fuelLabel(fuelType)}</Text>
          <Text style={styles.fuelTypeDescription}>Ortalama tüketim</Text>
        </View>

        <View style={styles.fuelTypeValueContainer}>
          <Text style={styles.fuelTypeValue}>
            {consumption !== null ? `${formatNumber(consumption)}` : "—"}
          </Text>
          <Text style={styles.fuelTypeUnit}>L / 100 KM</Text>
        </View>
      </View>
    );
  };

  if (loading) {
    return (
      <SafeAreaView style={styles.loadingContainer} edges={["top", "bottom"]}>
        <ActivityIndicator size="large" color={COLORS.primary} />
        <Text style={styles.loadingText}>Yakıt bilgileri yükleniyor...</Text>
      </SafeAreaView>
    );
  }

  if (!vehicle) {
    return (
      <SafeAreaView style={styles.container} edges={["top", "bottom"]}>
        <View style={styles.header}>
          <Pressable onPress={() => router.back()} style={styles.backButton}>
            <Text style={styles.backButtonText}>‹</Text>
          </Pressable>
          <Text style={styles.headerTitle}>YAKIT TAKİBİ</Text>
          <View style={styles.headerRight} />
        </View>

        <View style={styles.emptyVehicleContainer}>
          <Text style={styles.emptyIcon}>🚗</Text>
          <Text style={styles.emptyTitle}>Henüz aracınız yok</Text>
          <Text style={styles.emptyDescription}>
            Yakıt takibini kullanabilmek için önce garajınıza bir araç ekleyin.
          </Text>

          <Pressable
            style={styles.primaryButton}
            onPress={() => router.push("/arac-ekle" as never)}
          >
            <Text style={styles.primaryButtonText}>Araç Ekle</Text>
          </Pressable>
        </View>
      </SafeAreaView>
    );
  }

  return (
    <SafeAreaView style={styles.container} edges={["top", "bottom"]}>
      <View style={styles.header}>
        <Pressable onPress={() => router.back()} style={styles.backButton}>
          <Text style={styles.backButtonText}>‹</Text>
        </Pressable>

        <Text style={styles.headerTitle}>YAKIT TAKİBİ</Text>

        <View style={styles.headerRight} />
      </View>

      <ScrollView
        showsVerticalScrollIndicator={false}
        contentContainerStyle={[
          styles.scrollContent,
          { paddingHorizontal: horizontalPadding },
        ]}
      >
        {/* Aktif araç */}
        <View style={styles.vehicleCard}>
          <View style={styles.vehicleTopRow}>
            <View>
              <Text style={styles.sectionEyebrow}>AKTİF ARAÇ</Text>
              <Text style={styles.vehicleName}>
                {vehicle.brand} {vehicle.model}
              </Text>
              <Text style={styles.vehicleYear}>{vehicle.modelYear}</Text>
            </View>

            <View style={styles.vehicleIcon}>
              <Text style={styles.vehicleIconText}>🚗</Text>
            </View>
          </View>

          <View style={styles.vehicleDivider} />

          <View style={styles.vehicleBottomRow}>
            <Text style={styles.plateText}>
              {vehicle.plate || "Plaka belirtilmedi"}
            </Text>
            <Text style={styles.vehicleKm}>
              {formatNumber(
                vehicle.trackingCurrentKm ?? vehicle.currentKm ?? 0,
                0,
              )}{" "}
              KM
            </Text>
          </View>
        </View>

        {/* Son tüketim */}
        <View style={styles.consumptionCard}>
          <View style={styles.consumptionTopRow}>
            <View>
              <Text style={styles.sectionEyebrow}>SON HESAPLANAN TÜKETİM</Text>
              <Text style={styles.consumptionValue}>
                {latestConsumptionRecord
                  ? formatNumber(
                      latestConsumptionRecord.consumptionPer100Km ?? 0,
                    )
                  : "—"}
                <Text style={styles.consumptionUnit}> L / 100 KM</Text>
              </Text>
            </View>

            <View style={styles.consumptionIcon}>
              <Text style={styles.consumptionIconText}>⛽</Text>
            </View>
          </View>

          {latestConsumptionRecord ? (
            <Text style={styles.consumptionDescription}>
              {fuelLabel(latestConsumptionRecord.fuelType)} ·{" "}
              {formatDate(latestConsumptionRecord.date)}
            </Text>
          ) : (
            <Text style={styles.consumptionDescription}>
              Yakıt tüketimini hesaplamak için yakıtın bittiği kilometreyi
              girmelisiniz.
            </Text>
          )}
        </View>

        {/* Özet */}
        <Text style={styles.sectionTitle}>GENEL DURUM</Text>

        <View style={styles.statsGrid}>
          {renderStatCard(
            "TOPLAM HARCAMA",
            formatCurrency(totalExpense),
            `${records.length} yakıt kaydı`,
          )}

          {renderStatCard(
            "TOPLAM YAKIT",
            `${formatNumber(totalLiters)} L`,
            "Alınan toplam yakıt",
          )}
        </View>

        {/* Yakıt türüne göre tüketim */}
        <View style={styles.sectionHeader}>
          <Text style={styles.sectionTitle}>YAKIT TÜRLERİ</Text>
          <Text style={styles.sectionHint}>L / 100 KM</Text>
        </View>

        <View style={styles.fuelTypesContainer}>
          {FUEL_TYPES.map(renderFuelCard)}
        </View>

        {/* Son dolum */}
        <View style={styles.sectionHeader}>
          <Text style={styles.sectionTitle}>SON DOLUM</Text>

          <Pressable onPress={() => router.push("/yakit/gecmis" as never)}>
            <Text style={styles.seeAllText}>Tümünü Gör ›</Text>
          </Pressable>
        </View>

        {latestRecord ? (
          <View style={styles.lastFillCard}>
            <View style={styles.lastFillTopRow}>
              <View>
                <Text style={styles.lastFillFuel}>
                  {fuelLabel(latestRecord.fuelType)}
                </Text>
                <Text style={styles.lastFillDate}>
                  {formatDate(latestRecord.date)}
                </Text>
              </View>

              <Text style={styles.lastFillPrice}>
                {formatCurrency(latestRecord.totalPrice)}
              </Text>
            </View>

            <View style={styles.lastFillDivider} />

            <View style={styles.lastFillDetails}>
              <View>
                <Text style={styles.detailLabel}>MİKTAR</Text>
                <Text style={styles.detailValue}>
                  {formatNumber(latestRecord.liters)} L
                </Text>
              </View>

              <View>
                <Text style={styles.detailLabel}>LİTRE FİYATI</Text>
                <Text style={styles.detailValue}>
                  {formatCurrency(latestRecord.pricePerLiter)}
                </Text>
              </View>

              <View>
                <Text style={styles.detailLabel}>ALINDIĞINDA KM</Text>
                <Text style={styles.detailValue}>
                  {formatNumber(
                    latestRecord.startKm ?? latestRecord.currentKm,
                    0,
                  )}{" "}
                  KM
                </Text>
              </View>

              <View>
                <Text style={styles.detailLabel}>BİTTİĞİNDE KM</Text>
                <Text style={styles.detailValue}>
                  {latestRecord.endKm != null
                    ? `${formatNumber(latestRecord.endKm, 0)} KM`
                    : "Bekleniyor"}
                </Text>
              </View>
            </View>
          </View>
        ) : (
          <View style={styles.emptyCard}>
            <Text style={styles.emptyCardText}>
              Henüz yakıt kaydı bulunmuyor.
            </Text>
            <Text style={styles.emptyCardSubtext}>
              İlk dolumunuzu kaydederek yakıt takibine başlayabilirsiniz.
            </Text>
          </View>
        )}

        {/* İşlemler */}
        <Text style={styles.sectionTitle}>YAKIT İŞLEMLERİ</Text>

        <Pressable
          style={styles.primaryButton}
          onPress={() => router.push("/yakit/ekle" as never)}
        >
          <Text style={styles.primaryButtonText}>＋ Yakıt Ekle</Text>
        </Pressable>

        <View style={styles.actionRow}>
          <Pressable
            style={styles.secondaryButton}
            onPress={() => router.push("/yakit/gecmis" as never)}
          >
            <Text style={styles.secondaryButtonText}>Yakıt Geçmişi</Text>
          </Pressable>

          <Pressable
            style={styles.secondaryButton}
            onPress={() => router.push("/yakit/analiz" as never)}
          >
            <Text style={styles.secondaryButtonText}>Yakıt Analizi</Text>
          </Pressable>
        </View>

        <Text style={styles.infoText}>
          Her yakıt kaydı kendi içinde hesaplanır. Yakıt bittiğinde Yakıt
          Geçmişi ekranından ilgili kaydı düzenleyerek bitiş kilometresini
          girebilirsiniz. Benzin, dizel ve LPG tüketimleri ayrı ayrı gösterilir.
        </Text>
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
    header: {
      height: scaleSize(58),
      flexDirection: "row",
      alignItems: "center",
      justifyContent: "space-between",
      paddingHorizontal: scaleSize(26),
      borderBottomWidth: 1,
      borderBottomColor: COLORS.border,
    },
    backButton: {
      width: scaleSize(38),
      height: scaleSize(38),
      borderRadius: scaleSize(12),
      backgroundColor: COLORS.surface,
      alignItems: "center",
      justifyContent: "center",
    },
    backButtonText: {
      color: COLORS.text,
      fontSize: scaleFont(32),
      lineHeight: scaleSize(35),
      marginTop: scaleSize(-4),
    },
    headerTitle: {
      color: COLORS.text,
      fontSize: scaleFont(16),
      fontWeight: "800",
      letterSpacing: scaleSize(1.2),
    },
    headerRight: {
      width: scaleSize(38),
    },
    scrollContent: {
      paddingTop: scaleSize(16),
      paddingBottom: scaleSize(35),
    },
    vehicleCard: {
      backgroundColor: COLORS.surface,
      borderRadius: scaleSize(18),
      padding: scaleSize(17),
      borderWidth: 1,
      borderColor: COLORS.border,
      marginBottom: scaleSize(14),
    },
    vehicleTopRow: {
      flexDirection: "row",
      alignItems: "center",
      justifyContent: "space-between",
    },
    sectionEyebrow: {
      color: COLORS.muted,
      fontSize: scaleFont(10),
      fontWeight: "800",
      letterSpacing: scaleSize(1.1),
      marginBottom: scaleSize(7),
    },
    vehicleName: {
      color: COLORS.text,
      fontSize: scaleFont(19),
      fontWeight: "800",
    },
    vehicleYear: {
      color: COLORS.muted,
      fontSize: scaleFont(13),
      marginTop: scaleSize(3),
    },
    vehicleIcon: {
      width: scaleSize(50),
      height: scaleSize(50),
      borderRadius: scaleSize(15),
      backgroundColor: COLORS.surfaceLight,
      alignItems: "center",
      justifyContent: "center",
    },
    vehicleIconText: {
      fontSize: scaleFont(25),
    },
    vehicleDivider: {
      height: 1,
      backgroundColor: COLORS.border,
      marginVertical: scaleSize(14),
    },
    vehicleBottomRow: {
      flexDirection: "row",
      alignItems: "center",
      justifyContent: "space-between",
    },
    plateText: {
      color: COLORS.text,
      fontSize: scaleFont(13),
      fontWeight: "700",
    },
    vehicleKm: {
      color: COLORS.primary,
      fontSize: scaleFont(13),
      fontWeight: "800",
    },
    consumptionCard: {
      backgroundColor: COLORS.surfaceLight,
      borderRadius: scaleSize(18),
      padding: scaleSize(18),
      borderWidth: 1,
      borderColor: COLORS.border,
      marginBottom: scaleSize(24),
    },
    consumptionTopRow: {
      flexDirection: "row",
      alignItems: "center",
      justifyContent: "space-between",
    },
    consumptionValue: {
      color: COLORS.text,
      fontSize: scaleFont(29),
      fontWeight: "900",
      marginTop: scaleSize(3),
    },
    consumptionUnit: {
      color: COLORS.muted,
      fontSize: scaleFont(12),
      fontWeight: "600",
    },
    consumptionIcon: {
      width: scaleSize(48),
      height: scaleSize(48),
      borderRadius: scaleSize(15),
      backgroundColor: COLORS.surface,
      alignItems: "center",
      justifyContent: "center",
    },
    consumptionIconText: {
      fontSize: scaleFont(25),
    },
    consumptionDescription: {
      color: COLORS.muted,
      fontSize: scaleFont(12),
      marginTop: scaleSize(12),
      lineHeight: scaleSize(18),
    },
    sectionTitle: {
      color: COLORS.text,
      fontSize: scaleFont(13),
      fontWeight: "800",
      letterSpacing: scaleSize(0.8),
      marginBottom: scaleSize(12),
    },
    statsGrid: {
      flexDirection: "row",
      gap: scaleSize(12),
      marginBottom: scaleSize(24),
    },
    statCard: {
      flex: 1,
      minWidth: 0,
      backgroundColor: COLORS.surface,
      borderRadius: scaleSize(15),
      padding: scaleSize(14),
      borderWidth: 1,
      borderColor: COLORS.border,
    },
    statLabel: {
      color: COLORS.muted,
      fontSize: scaleFont(9),
      fontWeight: "800",
      letterSpacing: scaleSize(0.5),
    },
    statValue: {
      color: COLORS.text,
      fontSize: scaleFont(18),
      fontWeight: "900",
      marginTop: scaleSize(9),
    },
    statDescription: {
      color: COLORS.muted,
      fontSize: scaleFont(10),
      marginTop: scaleSize(5),
    },
    sectionHeader: {
      flexDirection: "row",
      alignItems: "center",
      justifyContent: "space-between",
      marginBottom: scaleSize(12),
    },
    sectionHint: {
      color: COLORS.muted,
      fontSize: scaleFont(11),
    },
    fuelTypesContainer: {
      gap: scaleSize(9),
      marginBottom: scaleSize(24),
    },
    fuelTypeCard: {
      flexDirection: "row",
      alignItems: "center",
      backgroundColor: COLORS.surface,
      borderRadius: scaleSize(14),
      padding: scaleSize(13),
      borderWidth: 1,
      borderColor: COLORS.border,
    },
    fuelTypeIcon: {
      width: scaleSize(40),
      height: scaleSize(40),
      borderRadius: scaleSize(12),
      backgroundColor: COLORS.surfaceLight,
      alignItems: "center",
      justifyContent: "center",
    },
    fuelTypeIconText: {
      color: COLORS.primary,
      fontSize: scaleFont(13),
      fontWeight: "900",
    },
    fuelTypeInfo: {
      flex: 1,
      marginLeft: scaleSize(12),
    },
    fuelTypeName: {
      color: COLORS.text,
      fontSize: scaleFont(14),
      fontWeight: "800",
    },
    fuelTypeDescription: {
      color: COLORS.muted,
      fontSize: scaleFont(11),
      marginTop: scaleSize(3),
    },
    fuelTypeValueContainer: {
      alignItems: "flex-end",
    },
    fuelTypeValue: {
      color: COLORS.text,
      fontSize: scaleFont(17),
      fontWeight: "900",
    },
    fuelTypeUnit: {
      color: COLORS.muted,
      fontSize: scaleFont(9),
      marginTop: scaleSize(3),
    },
    seeAllText: {
      color: COLORS.primary,
      fontSize: scaleFont(12),
      fontWeight: "700",
    },
    lastFillCard: {
      backgroundColor: COLORS.surface,
      borderRadius: scaleSize(16),
      padding: scaleSize(16),
      borderWidth: 1,
      borderColor: COLORS.border,
      marginBottom: scaleSize(24),
    },
    lastFillTopRow: {
      flexDirection: "row",
      alignItems: "center",
      justifyContent: "space-between",
    },
    lastFillFuel: {
      color: COLORS.text,
      fontSize: scaleFont(15),
      fontWeight: "800",
    },
    lastFillDate: {
      color: COLORS.muted,
      fontSize: scaleFont(11),
      marginTop: scaleSize(4),
    },
    lastFillPrice: {
      color: GREEN,
      fontSize: scaleFont(16),
      fontWeight: "900",
    },
    lastFillDivider: {
      height: 1,
      backgroundColor: COLORS.border,
      marginVertical: scaleSize(14),
    },
    lastFillDetails: {
      flexDirection: "row",
      justifyContent: "space-between",
      gap: scaleSize(8),
    },
    detailLabel: {
      color: COLORS.muted,
      fontSize: scaleFont(9),
      fontWeight: "800",
      marginBottom: scaleSize(6),
    },
    detailValue: {
      color: COLORS.text,
      fontSize: scaleFont(12),
      fontWeight: "700",
    },
    emptyCard: {
      backgroundColor: COLORS.surface,
      borderRadius: scaleSize(15),
      padding: scaleSize(18),
      borderWidth: 1,
      borderColor: COLORS.border,
      marginBottom: scaleSize(24),
    },
    emptyCardText: {
      color: COLORS.text,
      fontSize: scaleFont(14),
      fontWeight: "700",
    },
    emptyCardSubtext: {
      color: COLORS.muted,
      fontSize: scaleFont(12),
      marginTop: scaleSize(6),
      lineHeight: scaleSize(18),
    },
    primaryButton: {
      backgroundColor: COLORS.primary,
      minHeight: scaleSize(52),
      borderRadius: scaleSize(14),
      alignItems: "center",
      justifyContent: "center",
      marginBottom: scaleSize(12),
    },
    primaryButtonText: {
      color: COLORS.text,
      fontSize: scaleFont(15),
      fontWeight: "800",
    },
    actionRow: {
      flexDirection: "row",
      gap: scaleSize(12),
    },
    secondaryButton: {
      flex: 1,
      minHeight: scaleSize(48),
      backgroundColor: COLORS.surface,
      borderRadius: scaleSize(13),
      borderWidth: 1,
      borderColor: COLORS.border,
      alignItems: "center",
      justifyContent: "center",
    },
    secondaryButtonText: {
      color: COLORS.text,
      fontSize: scaleFont(12),
      fontWeight: "700",
    },
    infoText: {
      color: COLORS.muted,
      fontSize: scaleFont(11),
      lineHeight: scaleSize(17),
      marginTop: scaleSize(18),
      textAlign: "center",
    },
    emptyVehicleContainer: {
      flex: 1,
      alignItems: "center",
      justifyContent: "center",
      paddingHorizontal: scaleSize(30),
    },
    emptyIcon: {
      fontSize: scaleFont(48),
      marginBottom: scaleSize(16),
    },
    emptyTitle: {
      color: COLORS.text,
      fontSize: scaleFont(19),
      fontWeight: "800",
      textAlign: "center",
    },
    emptyDescription: {
      color: COLORS.muted,
      fontSize: scaleFont(13),
      lineHeight: scaleSize(20),
      textAlign: "center",
      marginTop: scaleSize(9),
      marginBottom: scaleSize(22),
    },
  });
