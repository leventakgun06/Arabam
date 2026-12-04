import { useTheme, type ThemeColors } from "@/context/ThemeContext";
import { useResponsiveLayout } from "@/hooks/useResponsiveLayout";
import { getFuelRecords } from "@/services/fuelStorage";
import { getActiveVehicle } from "@/services/vehicleStorage";
import type { FuelRecord, FuelType } from "@/types/fuel";
import type { VehicleProfile } from "@/types/vehicle";
import { useFocusEffect, useRouter } from "expo-router";
import { useCallback, useState } from "react";
import {
  ActivityIndicator,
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

type MonthlyData = {
  key: string;
  label: string;
  expense: number;
  liters: number;
  count: number;
};

const getMonthKey = (date: Date) =>
  `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, "0")}`;

const getLastSixMonths = (): MonthlyData[] => {
  const months: MonthlyData[] = [];
  const now = new Date();

  for (let i = 5; i >= 0; i--) {
    const date = new Date(now.getFullYear(), now.getMonth() - i, 1);

    months.push({
      key: getMonthKey(date),
      label: date.toLocaleDateString("tr-TR", { month: "short" }),
      expense: 0,
      liters: 0,
      count: 0,
    });
  }

  return months;
};

export default function FuelAnalysisScreen() {
  const router = useRouter();

  const { colors: COLORS, theme } = useTheme();
  const { scaleFont, scaleSize, horizontalPadding } = useResponsiveLayout();
  const styles = createStyles(COLORS, scaleFont, scaleSize);

  const [vehicle, setVehicle] = useState<VehicleProfile | null>(null);
  const [records, setRecords] = useState<FuelRecord[]>([]);
  const [monthlyData, setMonthlyData] = useState<MonthlyData[]>([]);
  const [loading, setLoading] = useState(true);

  const loadData = useCallback(async () => {
    setLoading(true);

    try {
      const activeVehicle = await getActiveVehicle();
      setVehicle(activeVehicle);

      if (!activeVehicle) {
        setRecords([]);
        setMonthlyData(getLastSixMonths());
        return;
      }

      const fuelRecords = await getFuelRecords(activeVehicle.id);

      setRecords(fuelRecords);

      const months = getLastSixMonths();

      fuelRecords.forEach((record) => {
        const date = new Date(record.date);

        if (Number.isNaN(date.getTime())) return;

        const month = months.find((item) => item.key === getMonthKey(date));

        if (month) {
          month.expense += record.totalPrice;
          month.liters += record.liters;
          month.count += 1;
        }
      });

      setMonthlyData(months);
    } catch (error) {
      console.error("Yakıt analizi yüklenemedi:", error);
      setRecords([]);
      setMonthlyData(getLastSixMonths());
    } finally {
      setLoading(false);
    }
  }, []);

  useFocusEffect(
    useCallback(() => {
      loadData();
    }, [loadData]),
  );

  const totalExpense = records.reduce(
    (total, record) => total + record.totalPrice,
    0,
  );

  const totalLiters = records.reduce(
    (total, record) => total + record.liters,
    0,
  );

  const validConsumptionRecords = records.filter(
    (record) =>
      record.startKm !== undefined &&
      record.endKm !== null &&
      record.endKm !== undefined &&
      record.distanceSinceLastFill !== null &&
      record.distanceSinceLastFill > 0 &&
      record.consumptionPer100Km !== null &&
      record.consumptionPer100Km > 0,
  );

  const totalDistance = validConsumptionRecords.reduce(
    (total, record) => total + (record.distanceSinceLastFill ?? 0),
    0,
  );

  const getFuelStats = (fuelType: FuelType) => {
    const fuelRecords = records.filter(
      (record) => record.fuelType === fuelType,
    );

    const consumptionRecords = fuelRecords.filter(
      (record) =>
        record.startKm !== undefined &&
        record.endKm !== null &&
        record.endKm !== undefined &&
        record.distanceSinceLastFill !== null &&
        record.distanceSinceLastFill > 0 &&
        record.consumptionPer100Km !== null &&
        record.consumptionPer100Km > 0,
    );

    const liters = fuelRecords.reduce(
      (total, record) => total + record.liters,
      0,
    );

    const expense = fuelRecords.reduce(
      (total, record) => total + record.totalPrice,
      0,
    );

    const distance = consumptionRecords.reduce(
      (total, record) => total + (record.distanceSinceLastFill ?? 0),
      0,
    );

    const consumptionLiters = consumptionRecords.reduce(
      (total, record) => total + record.liters,
      0,
    );

    const consumption =
      distance > 0 ? (consumptionLiters / distance) * 100 : null;

    return {
      count: fuelRecords.length,
      liters,
      expense,
      distance,
      consumption,
    };
  };

  const maxMonthlyExpense = Math.max(
    ...monthlyData.map((item) => item.expense),
    1,
  );

  const hasMonthlyRecords = monthlyData.some((item) => item.count > 0);

  const renderSummaryCard = (
    label: string,
    value: string,
    description: string,
  ) => (
    <View style={styles.summaryCard}>
      <Text style={styles.summaryLabel}>{label}</Text>
      <Text style={styles.summaryValue}>{value}</Text>
      <Text style={styles.summaryDescription}>{description}</Text>
    </View>
  );

  const renderFuelStats = (fuelType: FuelType) => {
    const stats = getFuelStats(fuelType);

    return (
      <View key={fuelType} style={styles.fuelCard}>
        <View style={styles.fuelCardHeader}>
          <View style={styles.fuelIcon}>
            <Text style={styles.fuelIconText}>
              {fuelType === "lpg" ? "LPG" : fuelType === "benzin" ? "B" : "D"}
            </Text>
          </View>

          <View style={styles.fuelTitleContainer}>
            <Text style={styles.fuelName}>{fuelLabel(fuelType)}</Text>
            <Text style={styles.fuelSubtitle}>{stats.count} dolum kaydı</Text>
          </View>

          <View style={styles.fuelConsumptionContainer}>
            <Text style={styles.fuelConsumption}>
              {stats.consumption !== null
                ? formatNumber(stats.consumption)
                : "—"}
            </Text>
            <Text style={styles.fuelConsumptionUnit}>L / 100 KM</Text>
          </View>
        </View>

        <View style={styles.fuelDivider} />

        <View style={styles.fuelDetails}>
          <View style={styles.fuelDetailItem}>
            <Text style={styles.detailLabel}>TOPLAM YAKIT</Text>
            <Text style={styles.detailValue}>
              {formatNumber(stats.liters)} L
            </Text>
          </View>

          <View style={styles.fuelDetailItem}>
            <Text style={styles.detailLabel}>TOPLAM HARCAMA</Text>
            <Text style={styles.detailValue}>
              {formatCurrency(stats.expense)}
            </Text>
          </View>

          <View style={styles.fuelDetailItem}>
            <Text style={styles.detailLabel}>HESAPLANAN MESAFE</Text>
            <Text style={styles.detailValue}>
              {formatNumber(stats.distance, 0)} KM
            </Text>
          </View>
        </View>

        {stats.count === 0 ? (
          <Text style={styles.noFuelText}>
            Bu yakıt türü için henüz kayıt bulunmuyor.
          </Text>
        ) : stats.consumption === null ? (
          <Text style={styles.noFuelText}>
            Tüketim hesabı için yakıtın bittiği kilometreyi de girmelisiniz.
          </Text>
        ) : null}
      </View>
    );
  };

  if (loading) {
    return (
      <SafeAreaView style={styles.loadingContainer} edges={["top", "bottom"]}>
        <ActivityIndicator size="large" color={COLORS.primary} />
        <Text style={styles.loadingText}>Yakıt analizi hazırlanıyor...</Text>
      </SafeAreaView>
    );
  }

  return (
    <SafeAreaView style={styles.container} edges={["top", "bottom"]}>
      <View style={[styles.header, { paddingHorizontal: horizontalPadding }]}>
        <Pressable onPress={() => router.back()} style={styles.backButton}>
          <Text style={styles.backButtonText}>‹</Text>
        </Pressable>

        <Text style={styles.headerTitle}>YAKIT ANALİZİ</Text>

        <View style={styles.headerRight} />
      </View>

      <ScrollView
        showsVerticalScrollIndicator={false}
        contentContainerStyle={[
          styles.scrollContent,
          { paddingHorizontal: horizontalPadding },
        ]}
      >
        {vehicle ? (
          <View style={styles.vehicleCard}>
            <Text style={styles.vehicleEyebrow}>AKTİF ARAÇ</Text>
            <Text style={styles.vehicleName}>
              {vehicle.brand} {vehicle.model}
            </Text>
            <Text style={styles.vehiclePlate}>
              {vehicle.plate || "Plaka belirtilmedi"}
            </Text>
          </View>
        ) : (
          <View style={styles.emptyCard}>
            <Text style={styles.emptyTitle}>Aktif araç bulunamadı</Text>
            <Text style={styles.emptyDescription}>
              Analiz görüntülemek için önce bir araç seçin.
            </Text>
          </View>
        )}

        <Text style={styles.sectionTitle}>GENEL YAKIT ÖZETİ</Text>

        <View style={styles.summaryGrid}>
          {renderSummaryCard(
            "TOPLAM HARCAMA",
            formatCurrency(totalExpense),
            `${records.length} yakıt kaydı`,
          )}

          {renderSummaryCard(
            "TOPLAM YAKIT",
            `${formatNumber(totalLiters)} L`,
            "Alınan toplam miktar",
          )}

          {renderSummaryCard(
            "HESAPLANAN MESAFE",
            `${formatNumber(totalDistance, 0)} KM`,
            "Geçerli dolum aralıkları",
          )}

          {renderSummaryCard(
            "HESAPLANAN DOLUM",
            `${validConsumptionRecords.length}`,
            "Tüketim hesabı yapılan kayıt",
          )}
        </View>

        <View style={styles.sectionHeader}>
          <Text style={styles.sectionTitle}>YAKIT TÜRÜNE GÖRE ANALİZ</Text>
          <Text style={styles.sectionHint}>L / 100 KM</Text>
        </View>

        <View style={styles.fuelStatsContainer}>
          {FUEL_TYPES.map(renderFuelStats)}
        </View>

        <View style={styles.sectionHeader}>
          <Text style={styles.sectionTitle}>AYLIK HARCAMA</Text>
          <Text style={styles.sectionHint}>Son 6 ay</Text>
        </View>

        <View style={styles.chartCard}>
          {hasMonthlyRecords ? (
            <>
              <View style={styles.chartHeader}>
                <Text style={styles.chartTitle}>Aylık yakıt giderleri</Text>
                <Text style={styles.chartUnit}>TL</Text>
              </View>

              <View style={styles.chart}>
                {monthlyData.map((month) => {
                  const barHeight =
                    month.expense > 0
                      ? Math.max(
                          (month.expense / maxMonthlyExpense) * scaleSize(125),
                          scaleSize(5),
                        )
                      : 0;

                  return (
                    <View key={month.key} style={styles.chartColumn}>
                      <Text style={styles.chartValue}>
                        {month.expense > 0
                          ? formatNumber(month.expense, 0)
                          : ""}
                      </Text>

                      <View style={styles.barArea}>
                        <View
                          style={[
                            styles.bar,
                            { height: barHeight },
                            month.expense === 0 && styles.emptyBar,
                          ]}
                        />
                      </View>

                      <Text style={styles.chartMonth}>{month.label}</Text>
                    </View>
                  );
                })}
              </View>
            </>
          ) : (
            <View style={styles.chartEmpty}>
              <Text style={styles.chartEmptyTitle}>Henüz aylık veri yok</Text>
              <Text style={styles.chartEmptyText}>
                Son altı ay içinde yakıt kaydı oluşturduğunuzda harcama
                grafiğiniz burada görünecek.
              </Text>
            </View>
          )}
        </View>

        <View style={styles.sectionHeader}>
          <Text style={styles.sectionTitle}>AYLIK DETAYLAR</Text>
        </View>

        {monthlyData
          .filter((month) => month.count > 0)
          .slice()
          .reverse()
          .map((month) => (
            <View key={month.key} style={styles.monthRow}>
              <View style={styles.monthInfo}>
                <Text style={styles.monthName}>{month.label}</Text>
                <Text style={styles.monthDescription}>
                  {month.count} dolum · {formatNumber(month.liters)} L
                </Text>
              </View>

              <Text style={styles.monthExpense}>
                {formatCurrency(month.expense)}
              </Text>
            </View>
          ))}

        {!hasMonthlyRecords ? (
          <View style={styles.emptyCard}>
            <Text style={styles.emptyDescription}>
              Aylık detayları görüntülemek için henüz yeterli kayıt yok.
            </Text>
          </View>
        ) : null}

        <View style={styles.infoCard}>
          <Text style={styles.infoTitle}>TÜKETİM HESABI NASIL YAPILIR?</Text>
          <Text style={styles.infoText}>
            Her yakıt kaydı kendi içinde değerlendirilir. Yakıt alındığındaki
            kilometre ile yakıt bittiğindeki kilometre arasındaki fark
            kullanılarak 100 kilometredeki tüketim hesaplanır.
          </Text>

          <Text style={styles.infoText}>
            Yakıt henüz bitmediyse Bittiğinde KM alanını boş bırakabilirsiniz.
            Yakıt bittiğinde Yakıt Geçmişi ekranından ilgili kaydı düzenleyerek
            bitiş kilometresini girmeniz yeterlidir.
          </Text>
        </View>

        <Pressable
          style={styles.historyButton}
          onPress={() => router.push("/yakit/gecmis" as never)}
        >
          <Text style={styles.historyButtonText}>
            Yakıt Geçmişini Görüntüle
          </Text>
        </Pressable>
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
      fontSize: scaleFont(15),
      fontWeight: "800",
      letterSpacing: scaleSize(1),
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
      borderRadius: scaleSize(16),
      padding: scaleSize(16),
      borderWidth: 1,
      borderColor: COLORS.border,
      marginBottom: scaleSize(24),
    },
    vehicleEyebrow: {
      color: COLORS.muted,
      fontSize: scaleFont(10),
      fontWeight: "800",
      letterSpacing: scaleSize(1),
      marginBottom: scaleSize(6),
    },
    vehicleName: {
      color: COLORS.text,
      fontSize: scaleFont(18),
      fontWeight: "800",
    },
    vehiclePlate: {
      color: COLORS.muted,
      fontSize: scaleFont(12),
      marginTop: scaleSize(5),
    },
    sectionTitle: {
      color: COLORS.text,
      fontSize: scaleFont(13),
      fontWeight: "800",
      letterSpacing: scaleSize(0.8),
      marginBottom: scaleSize(12),
    },
    sectionHeader: {
      flexDirection: "row",
      alignItems: "center",
      justifyContent: "space-between",
      marginBottom: scaleSize(12),
    },
    sectionHint: {
      color: COLORS.muted,
      fontSize: scaleFont(10),
    },
    summaryGrid: {
      flexDirection: "row",
      flexWrap: "wrap",
      gap: scaleSize(10),
      marginBottom: scaleSize(25),
    },
    summaryCard: {
      width: "48%",
      flexGrow: 1,
      backgroundColor: COLORS.surface,
      borderRadius: scaleSize(14),
      padding: scaleSize(14),
      borderWidth: 1,
      borderColor: COLORS.border,
      minHeight: scaleSize(105),
    },
    summaryLabel: {
      color: COLORS.muted,
      fontSize: scaleFont(9),
      fontWeight: "800",
      letterSpacing: scaleSize(0.4),
    },
    summaryValue: {
      color: COLORS.text,
      fontSize: scaleFont(17),
      fontWeight: "900",
      marginTop: scaleSize(10),
    },
    summaryDescription: {
      color: COLORS.muted,
      fontSize: scaleFont(10),
      marginTop: scaleSize(5),
    },
    fuelStatsContainer: {
      gap: scaleSize(11),
      marginBottom: scaleSize(25),
    },
    fuelCard: {
      backgroundColor: COLORS.surface,
      borderRadius: scaleSize(15),
      padding: scaleSize(14),
      borderWidth: 1,
      borderColor: COLORS.border,
    },
    fuelCardHeader: {
      flexDirection: "row",
      alignItems: "center",
    },
    fuelIcon: {
      width: scaleSize(42),
      height: scaleSize(42),
      borderRadius: scaleSize(12),
      backgroundColor: COLORS.surfaceLight,
      alignItems: "center",
      justifyContent: "center",
    },
    fuelIconText: {
      color: COLORS.primary,
      fontSize: scaleFont(13),
      fontWeight: "900",
    },
    fuelTitleContainer: {
      flex: 1,
      marginLeft: scaleSize(11),
    },
    fuelName: {
      color: COLORS.text,
      fontSize: scaleFont(14),
      fontWeight: "800",
    },
    fuelSubtitle: {
      color: COLORS.muted,
      fontSize: scaleFont(10),
      marginTop: scaleSize(4),
    },
    fuelConsumptionContainer: {
      alignItems: "flex-end",
    },
    fuelConsumption: {
      color: GREEN,
      fontSize: scaleFont(19),
      fontWeight: "900",
    },
    fuelConsumptionUnit: {
      color: COLORS.muted,
      fontSize: scaleFont(9),
      marginTop: scaleSize(3),
    },
    fuelDivider: {
      height: 1,
      backgroundColor: COLORS.border,
      marginVertical: scaleSize(13),
    },
    fuelDetails: {
      flexDirection: "row",
      justifyContent: "space-between",
      gap: scaleSize(7),
    },
    fuelDetailItem: {
      flex: 1,
      minWidth: 0,
    },
    detailLabel: {
      color: COLORS.muted,
      fontSize: scaleFont(8),
      fontWeight: "800",
      marginBottom: scaleSize(6),
    },
    detailValue: {
      color: COLORS.text,
      fontSize: scaleFont(11),
      fontWeight: "700",
    },
    noFuelText: {
      color: COLORS.muted,
      fontSize: scaleFont(10),
      lineHeight: scaleSize(16),
      marginTop: scaleSize(12),
    },
    chartCard: {
      backgroundColor: COLORS.surface,
      borderRadius: scaleSize(16),
      borderWidth: 1,
      borderColor: COLORS.border,
      padding: scaleSize(15),
      marginBottom: scaleSize(25),
    },
    chartHeader: {
      flexDirection: "row",
      alignItems: "center",
      justifyContent: "space-between",
      marginBottom: scaleSize(16),
    },
    chartTitle: {
      color: COLORS.text,
      fontSize: scaleFont(12),
      fontWeight: "800",
    },
    chartUnit: {
      color: COLORS.muted,
      fontSize: scaleFont(10),
    },
    chart: {
      height: scaleSize(180),
      flexDirection: "row",
      alignItems: "flex-end",
      justifyContent: "space-around",
      gap: scaleSize(5),
    },
    chartColumn: {
      flex: 1,
      alignItems: "center",
      height: "100%",
      justifyContent: "flex-end",
    },
    chartValue: {
      color: COLORS.muted,
      fontSize: scaleFont(8),
      height: scaleSize(20),
      textAlign: "center",
    },
    barArea: {
      height: scaleSize(130),
      width: "70%",
      justifyContent: "flex-end",
      alignItems: "center",
    },
    bar: {
      width: "100%",
      backgroundColor: COLORS.primary,
      borderTopLeftRadius: scaleSize(6),
      borderTopRightRadius: scaleSize(6),
      minHeight: scaleSize(3),
    },
    emptyBar: {
      backgroundColor: COLORS.surfaceLight,
    },
    chartMonth: {
      color: COLORS.muted,
      fontSize: scaleFont(9),
      marginTop: scaleSize(8),
      height: scaleSize(18),
    },
    chartEmpty: {
      alignItems: "center",
      paddingVertical: scaleSize(24),
    },
    chartEmptyTitle: {
      color: COLORS.text,
      fontSize: scaleFont(13),
      fontWeight: "800",
    },
    chartEmptyText: {
      color: COLORS.muted,
      fontSize: scaleFont(11),
      lineHeight: scaleSize(18),
      textAlign: "center",
      marginTop: scaleSize(8),
    },
    monthRow: {
      flexDirection: "row",
      alignItems: "center",
      justifyContent: "space-between",
      backgroundColor: COLORS.surface,
      borderRadius: scaleSize(12),
      padding: scaleSize(14),
      marginBottom: scaleSize(8),
      borderWidth: 1,
      borderColor: COLORS.border,
    },
    monthInfo: {
      flex: 1,
    },
    monthName: {
      color: COLORS.text,
      fontSize: scaleFont(13),
      fontWeight: "800",
      textTransform: "capitalize",
    },
    monthDescription: {
      color: COLORS.muted,
      fontSize: scaleFont(10),
      marginTop: scaleSize(4),
    },
    monthExpense: {
      color: GREEN,
      fontSize: scaleFont(13),
      fontWeight: "800",
    },
    infoCard: {
      backgroundColor: COLORS.surface,
      borderWidth: 1,
      borderColor: COLORS.border,
      borderRadius: scaleSize(14),
      padding: scaleSize(15),
      marginTop: scaleSize(15),
    },
    infoTitle: {
      color: COLORS.primary,
      fontSize: scaleFont(11),
      fontWeight: "900",
      marginBottom: scaleSize(9),
    },
    infoText: {
      color: COLORS.muted,
      fontSize: scaleFont(11),
      lineHeight: scaleSize(18),
      marginBottom: scaleSize(8),
    },
    historyButton: {
      minHeight: scaleSize(50),
      borderRadius: scaleSize(13),
      backgroundColor: COLORS.surfaceLight,
      borderWidth: 1,
      borderColor: COLORS.border,
      alignItems: "center",
      justifyContent: "center",
      marginTop: scaleSize(18),
    },
    historyButtonText: {
      color: COLORS.primary,
      fontSize: scaleFont(13),
      fontWeight: "800",
    },
    emptyCard: {
      backgroundColor: COLORS.surface,
      borderRadius: scaleSize(15),
      padding: scaleSize(20),
      borderWidth: 1,
      borderColor: COLORS.border,
      marginBottom: scaleSize(20),
    },
    emptyTitle: {
      color: COLORS.text,
      fontSize: scaleFont(15),
      fontWeight: "800",
    },
    emptyDescription: {
      color: COLORS.muted,
      fontSize: scaleFont(12),
      lineHeight: scaleSize(18),
      marginTop: scaleSize(7),
    },
  });
