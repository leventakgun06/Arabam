import { useAuth } from "@/context/AuthContext";
import { useTheme, type ThemeColors } from "@/context/ThemeContext";
import { useResponsiveLayout } from "@/hooks/useResponsiveLayout";
import { deleteFuelRecord, getFuelRecords } from "@/services/fuelStorage";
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
const RED = "#F06464";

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

export default function FuelHistoryScreen() {
  const router = useRouter();

  const { isAuthenticated, isLoading: authLoading } = useAuth();

  const { colors: COLORS, theme } = useTheme();
  const { scaleFont, scaleSize, horizontalPadding } = useResponsiveLayout();
  const styles = createStyles(COLORS, scaleFont, scaleSize);

  const [vehicle, setVehicle] = useState<VehicleProfile | null>(null);
  const [records, setRecords] = useState<FuelRecord[]>([]);
  const [loading, setLoading] = useState(true);
  const [deletingId, setDeletingId] = useState<string | null>(null);
  const [selectedFilter, setSelectedFilter] = useState<FuelType | "all">("all");

  const loadData = useCallback(async () => {
    if (authLoading) return;

    if (!isAuthenticated) {
      setVehicle(null);
      setRecords([]);
      setLoading(false);

      Alert.alert(
        "Ücretsiz Arabam Hesabı",
        "Yakıt geçmişini görüntülemek için ücretsiz Arabam hesabı oluşturmalı ve e-posta adresinizi doğrulamalısınız.",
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
      console.error("Yakıt geçmişi yüklenemedi:", error);
      Alert.alert("Hata", "Yakıt geçmişi yüklenirken bir sorun oluştu.");
    } finally {
      setLoading(false);
    }
  }, [authLoading, isAuthenticated, router]);

  useFocusEffect(
    useCallback(() => {
      loadData();
    }, [loadData]),
  );

  const filteredRecords =
    selectedFilter === "all"
      ? records
      : records.filter((record) => record.fuelType === selectedFilter);

  const totalExpense = filteredRecords.reduce(
    (total, record) => total + record.totalPrice,
    0,
  );

  const totalLiters = filteredRecords.reduce(
    (total, record) => total + record.liters,
    0,
  );

  const handleEdit = (record: FuelRecord) => {
    if (authLoading || !isAuthenticated) {
      Alert.alert(
        "Ücretsiz Arabam Hesabı",
        "Yakıt kaydını düzenlemek için doğrulanmış Arabam hesabı gereklidir.",
      );
      return;
    }

    router.push({
      pathname: "/yakit/ekle",
      params: { id: record.id },
    } as never);
  };

  const handleDelete = (record: FuelRecord) => {
    if (authLoading || !isAuthenticated) {
      Alert.alert(
        "Ücretsiz Arabam Hesabı",
        "Yakıt kaydını silmek için doğrulanmış Arabam hesabı gereklidir.",
      );
      return;
    }

    Alert.alert(
      "Yakıt Kaydını Sil",
      `${fuelLabel(record.fuelType)} kaydını silmek istediğinize emin misiniz?\n\n${formatDate(record.date)} · ${formatNumber(record.startKm ?? record.currentKm, 0)} KM`,
      [
        {
          text: "Vazgeç",
          style: "cancel",
        },
        {
          text: "Kaydı Sil",
          style: "destructive",
          onPress: async () => {
            setDeletingId(record.id);

            try {
              await deleteFuelRecord(record.id);

              const activeVehicle = await getActiveVehicle();

              if (activeVehicle) {
                const updatedRecords = await getFuelRecords(activeVehicle.id);
                setRecords(updatedRecords);
              } else {
                setRecords([]);
              }
            } catch (error) {
              console.error("Yakıt kaydı silinemedi:", error);
              Alert.alert("Hata", "Yakıt kaydı silinirken bir sorun oluştu.");
            } finally {
              setDeletingId(null);
            }
          },
        },
      ],
    );
  };

  const renderFilter = (label: string, value: FuelType | "all") => {
    const selected = selectedFilter === value;

    return (
      <Pressable
        key={value}
        style={[styles.filterButton, selected && styles.filterButtonSelected]}
        onPress={() => setSelectedFilter(value)}
      >
        <Text
          style={[styles.filterText, selected && styles.filterTextSelected]}
        >
          {label}
        </Text>
      </Pressable>
    );
  };

  const renderRecord = (record: FuelRecord) => {
    const isDeleting = deletingId === record.id;

    return (
      <View key={record.id} style={styles.recordCard}>
        <View style={styles.recordHeader}>
          <View style={styles.recordHeaderLeft}>
            <View style={styles.fuelIcon}>
              <Text style={styles.fuelIconText}>
                {record.fuelType === "lpg"
                  ? "LPG"
                  : record.fuelType === "benzin"
                    ? "B"
                    : "D"}
              </Text>
            </View>

            <View style={styles.recordTitleContainer}>
              <Text style={styles.recordFuelName}>
                {fuelLabel(record.fuelType)}
              </Text>
              <Text style={styles.recordDate}>{formatDate(record.date)}</Text>
            </View>
          </View>

          <Text style={styles.recordTotal}>
            {formatCurrency(record.totalPrice)}
          </Text>
        </View>

        <View style={styles.recordDivider} />

        <View style={styles.recordDetails}>
          <View style={styles.recordDetailsRow}>
            <View style={styles.detailItem}>
              <Text style={styles.detailLabel}>YAKIT MİKTARI</Text>
              <Text style={styles.detailValue}>
                {formatNumber(record.liters)} L
              </Text>
            </View>

            <View style={styles.detailItem}>
              <Text style={styles.detailLabel}>LİTRE FİYATI</Text>
              <Text style={styles.detailValue}>
                {formatCurrency(record.pricePerLiter)}
              </Text>
            </View>
          </View>

          <View style={styles.recordDetailsRow}>
            <View style={styles.detailItem}>
              <Text style={styles.detailLabel}>ALINDIĞINDA KM</Text>
              <Text style={styles.detailValue}>
                {formatNumber(record.startKm ?? record.currentKm, 0)} KM
              </Text>
            </View>

            <View style={styles.detailItem}>
              <Text style={styles.detailLabel}>BİTTİĞİNDE KM</Text>
              <Text style={styles.detailValue}>
                {record.endKm != null
                  ? `${formatNumber(record.endKm, 0)} KM`
                  : "Henüz girilmedi"}
              </Text>
            </View>
          </View>
        </View>

        <View style={styles.consumptionBox}>
          <View>
            <Text style={styles.consumptionLabel}>TÜKETİM</Text>

            <Text style={styles.consumptionValue}>
              {record.consumptionPer100Km !== null &&
              record.consumptionPer100Km > 0
                ? `${formatNumber(record.consumptionPer100Km)} L / 100 KM`
                : record.startKm !== undefined && record.endKm == null
                  ? "Yakıt henüz bitmedi"
                  : "Henüz hesaplanmadı"}
            </Text>
          </View>

          {record.distanceSinceLastFill !== null &&
          record.distanceSinceLastFill > 0 ? (
            <Text style={styles.distanceText}>
              {formatNumber(record.distanceSinceLastFill, 0)} KM
            </Text>
          ) : null}
        </View>

        {record.notes ? (
          <View style={styles.notesContainer}>
            <Text style={styles.notesLabel}>AÇIKLAMA</Text>
            <Text style={styles.notesText}>{record.notes}</Text>
          </View>
        ) : null}

        <View style={styles.actionRow}>
          <Pressable
            style={styles.editButton}
            onPress={() => handleEdit(record)}
            disabled={isDeleting}
          >
            <Text style={styles.editButtonText}>Düzenle</Text>
          </Pressable>

          <Pressable
            style={styles.deleteButton}
            onPress={() => handleDelete(record)}
            disabled={isDeleting}
          >
            {isDeleting ? (
              <ActivityIndicator size="small" color={RED} />
            ) : (
              <Text style={styles.deleteButtonText}>Sil</Text>
            )}
          </Pressable>
        </View>
      </View>
    );
  };

  if (loading) {
    return (
      <SafeAreaView style={styles.loadingContainer} edges={["top", "bottom"]}>
        <ActivityIndicator size="large" color={COLORS.primary} />
        <Text style={styles.loadingText}>Yakıt geçmişi yükleniyor...</Text>
      </SafeAreaView>
    );
  }

  return (
    <SafeAreaView style={styles.container} edges={["top", "bottom"]}>
      <View style={[styles.header, { paddingHorizontal: horizontalPadding }]}>
        <Pressable onPress={() => router.back()} style={styles.backButton}>
          <Text style={styles.backButtonText}>‹</Text>
        </Pressable>

        <Text style={styles.headerTitle}>YAKIT GEÇMİŞİ</Text>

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
              Yakıt geçmişini görüntülemek için bir araç seçin.
            </Text>
          </View>
        )}

        <Text style={styles.sectionTitle}>YAKIT KAYITLARI</Text>

        <ScrollView
          horizontal
          showsHorizontalScrollIndicator={false}
          contentContainerStyle={styles.filtersContainer}
        >
          {renderFilter("Tümü", "all")}
          {renderFilter("Benzin", "benzin")}
          {renderFilter("Dizel", "dizel")}
          {renderFilter("LPG", "lpg")}
        </ScrollView>

        <View style={styles.summaryCard}>
          <View style={styles.summaryItem}>
            <Text style={styles.summaryLabel}>TOPLAM HARCAMA</Text>
            <Text style={styles.summaryValue}>
              {formatCurrency(totalExpense)}
            </Text>
          </View>

          <View style={styles.summaryDivider} />

          <View style={styles.summaryItem}>
            <Text style={styles.summaryLabel}>TOPLAM YAKIT</Text>
            <Text style={styles.summaryValue}>
              {formatNumber(totalLiters)} L
            </Text>
          </View>

          <View style={styles.summaryDivider} />

          <View style={styles.summaryItem}>
            <Text style={styles.summaryLabel}>KAYIT SAYISI</Text>
            <Text style={styles.summaryValue}>{filteredRecords.length}</Text>
          </View>
        </View>

        <View style={styles.listHeader}>
          <Text style={styles.sectionTitle}>KAYIT LİSTESİ</Text>
          <Text style={styles.recordCount}>{filteredRecords.length} kayıt</Text>
        </View>

        {filteredRecords.length > 0 ? (
          filteredRecords.map(renderRecord)
        ) : (
          <View style={styles.emptyCard}>
            <Text style={styles.emptyIcon}>⛽</Text>
            <Text style={styles.emptyTitle}>Yakıt kaydı bulunamadı</Text>
            <Text style={styles.emptyDescription}>
              {selectedFilter === "all"
                ? "Henüz yakıt kaydı eklenmemiş. İlk dolumunuzu kaydederek başlayabilirsiniz."
                : `Henüz ${fuelLabel(selectedFilter).toLowerCase()} kaydı bulunmuyor.`}
            </Text>
          </View>
        )}

        <Pressable
          style={styles.addButton}
          onPress={() => router.push("/yakit/ekle" as never)}
        >
          <Text style={styles.addButtonText}>＋ Yeni Yakıt Kaydı Ekle</Text>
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
    filtersContainer: {
      gap: scaleSize(9),
      paddingBottom: scaleSize(16),
    },
    filterButton: {
      paddingHorizontal: scaleSize(18),
      minHeight: scaleSize(38),
      borderRadius: scaleSize(11),
      backgroundColor: COLORS.surface,
      borderWidth: 1,
      borderColor: COLORS.border,
      alignItems: "center",
      justifyContent: "center",
    },
    filterButtonSelected: {
      backgroundColor: COLORS.primary,
      borderColor: COLORS.primary,
    },
    filterText: {
      color: COLORS.muted,
      fontSize: scaleFont(12),
      fontWeight: "700",
    },
    filterTextSelected: {
      color: COLORS.text,
    },
    summaryCard: {
      flexDirection: "row",
      alignItems: "center",
      backgroundColor: COLORS.surface,
      borderRadius: scaleSize(15),
      borderWidth: 1,
      borderColor: COLORS.border,
      paddingVertical: scaleSize(15),
      paddingHorizontal: scaleSize(10),
      marginBottom: scaleSize(25),
    },
    summaryItem: {
      flex: 1,
      alignItems: "center",
      minWidth: 0,
    },
    summaryLabel: {
      color: COLORS.muted,
      fontSize: scaleFont(8),
      fontWeight: "800",
      letterSpacing: scaleSize(0.3),
      textAlign: "center",
    },
    summaryValue: {
      color: COLORS.text,
      fontSize: scaleFont(13),
      fontWeight: "900",
      marginTop: scaleSize(8),
      textAlign: "center",
    },
    summaryDivider: {
      width: 1,
      height: scaleSize(34),
      backgroundColor: COLORS.border,
    },
    listHeader: {
      flexDirection: "row",
      alignItems: "center",
      justifyContent: "space-between",
      marginBottom: scaleSize(12),
    },
    recordCount: {
      color: COLORS.muted,
      fontSize: scaleFont(11),
    },
    recordCard: {
      backgroundColor: COLORS.surface,
      borderRadius: scaleSize(16),
      borderWidth: 1,
      borderColor: COLORS.border,
      padding: scaleSize(15),
      marginBottom: scaleSize(12),
    },
    recordHeader: {
      flexDirection: "row",
      alignItems: "center",
      justifyContent: "space-between",
      gap: scaleSize(8),
    },
    recordHeaderLeft: {
      flex: 1,
      flexDirection: "row",
      alignItems: "center",
      minWidth: 0,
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
    recordTitleContainer: {
      marginLeft: scaleSize(11),
      flex: 1,
    },
    recordFuelName: {
      color: COLORS.text,
      fontSize: scaleFont(14),
      fontWeight: "800",
    },
    recordDate: {
      color: COLORS.muted,
      fontSize: scaleFont(11),
      marginTop: scaleSize(4),
    },
    recordTotal: {
      color: GREEN,
      fontSize: scaleFont(14),
      fontWeight: "900",
    },
    recordDivider: {
      height: 1,
      backgroundColor: COLORS.border,
      marginVertical: scaleSize(14),
    },
    recordDetails: {
      gap: scaleSize(13),
    },
    recordDetailsRow: {
      flexDirection: "row",
      justifyContent: "space-between",
      gap: scaleSize(12),
    },
    detailItem: {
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
    consumptionBox: {
      backgroundColor: COLORS.surfaceLight,
      borderRadius: scaleSize(11),
      padding: scaleSize(11),
      marginTop: scaleSize(14),
      flexDirection: "row",
      alignItems: "center",
      justifyContent: "space-between",
    },
    consumptionLabel: {
      color: COLORS.muted,
      fontSize: scaleFont(8),
      fontWeight: "800",
      marginBottom: scaleSize(5),
    },
    consumptionValue: {
      color: COLORS.text,
      fontSize: scaleFont(12),
      fontWeight: "800",
    },
    distanceText: {
      color: COLORS.primary,
      fontSize: scaleFont(11),
      fontWeight: "800",
    },
    notesContainer: {
      marginTop: scaleSize(12),
    },
    notesLabel: {
      color: COLORS.muted,
      fontSize: scaleFont(9),
      fontWeight: "800",
      marginBottom: scaleSize(5),
    },
    notesText: {
      color: COLORS.text,
      fontSize: scaleFont(12),
      lineHeight: scaleSize(18),
    },
    actionRow: {
      flexDirection: "row",
      gap: scaleSize(10),
      marginTop: scaleSize(14),
    },
    editButton: {
      flex: 1,
      minHeight: scaleSize(40),
      borderRadius: scaleSize(10),
      backgroundColor: COLORS.surfaceLight,
      alignItems: "center",
      justifyContent: "center",
    },
    editButtonText: {
      color: COLORS.primary,
      fontSize: scaleFont(12),
      fontWeight: "800",
    },
    deleteButton: {
      width: scaleSize(85),
      minHeight: scaleSize(40),
      borderRadius: scaleSize(10),
      backgroundColor: COLORS.surfaceLight,
      alignItems: "center",
      justifyContent: "center",
    },
    deleteButtonText: {
      color: RED,
      fontSize: scaleFont(12),
      fontWeight: "800",
    },
    emptyCard: {
      backgroundColor: COLORS.surface,
      borderRadius: scaleSize(15),
      padding: scaleSize(22),
      borderWidth: 1,
      borderColor: COLORS.border,
      alignItems: "center",
      marginBottom: scaleSize(20),
    },
    emptyIcon: {
      fontSize: scaleFont(35),
      marginBottom: scaleSize(12),
    },
    emptyTitle: {
      color: COLORS.text,
      fontSize: scaleFont(15),
      fontWeight: "800",
      textAlign: "center",
    },
    emptyDescription: {
      color: COLORS.muted,
      fontSize: scaleFont(12),
      lineHeight: scaleSize(19),
      textAlign: "center",
      marginTop: scaleSize(8),
    },
    addButton: {
      minHeight: scaleSize(52),
      borderRadius: scaleSize(14),
      backgroundColor: COLORS.primary,
      alignItems: "center",
      justifyContent: "center",
      marginTop: scaleSize(8),
    },
    addButtonText: {
      color: COLORS.text,
      fontSize: scaleFont(14),
      fontWeight: "800",
    },
  });
