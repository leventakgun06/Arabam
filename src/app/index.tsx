import { images } from "@/constants/images";
import { useAuth } from "@/context/AuthContext";
import { useResponsiveLayout } from "@/hooks/useResponsiveLayout";
import { getExpenseRecords } from "@/services/expenseStorage";
import { getFuelRecords } from "@/services/fuelStorage";
import { getMaintenanceRecords } from "@/services/maintenanceStorage";
import { getVehicleReminders } from "@/services/vehicleReminderStorage";
import { getActiveVehicle, getPreviewVehicle } from "@/services/vehicleStorage";
import type { ExpenseRecord } from "@/types/expense";
import type { FuelRecord } from "@/types/fuel";
import type { MaintenanceRecord } from "@/types/maintenance";
import type { PreviewVehicle, VehicleProfile } from "@/types/vehicle";
import type { VehicleReminderRecord } from "@/types/vehicleReminder";
import { useFocusEffect, useRouter } from "expo-router";
import { useCallback, useState } from "react";
import {
  Alert,
  Image,
  Platform,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  View,
} from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";
import { ThemeColors, useTheme } from "../context/ThemeContext";

export default function Index() {
  const router = useRouter();
  const { colors: COLORS } = useTheme();
  const { isAuthenticated, isLoading: authLoading } = useAuth();

  const { isCompactAndroid, horizontalPadding, scaleFont, scaleSize } =
    useResponsiveLayout();

  const styles = createStyles(COLORS, isCompactAndroid, scaleFont, scaleSize);

  const [vehicle, setVehicle] = useState<
    VehicleProfile | PreviewVehicle | null
  >(null);

  const [loadingVehicle, setLoadingVehicle] = useState(true);
  const [maintenanceRecords, setMaintenanceRecords] = useState<
    MaintenanceRecord[]
  >([]);
  const [fuelRecords, setFuelRecords] = useState<FuelRecord[]>([]);
  const [vehicleReminders, setVehicleReminders] = useState<
    VehicleReminderRecord[]
  >([]);
  const [expenseRecords, setExpenseRecords] = useState<ExpenseRecord[]>([]);

  useFocusEffect(
    useCallback(() => {
      let isActive = true;

      const loadVehicle = async () => {
        if (authLoading) return;

        setLoadingVehicle(true);

        try {
          setMaintenanceRecords([]);
          setFuelRecords([]);
          setVehicleReminders([]);
          setExpenseRecords([]);

          if (!isAuthenticated) {
            const previewVehicle = await getPreviewVehicle();

            if (isActive) {
              setVehicle(previewVehicle);
            }

            return;
          }

          const savedVehicle = await getActiveVehicle();

          if (!isActive) return;

          setVehicle(savedVehicle);

          if (savedVehicle) {
            const [records, fuels, reminders, expenses] = await Promise.all([
              getMaintenanceRecords(savedVehicle.id),
              getFuelRecords(savedVehicle.id),
              getVehicleReminders(savedVehicle.id),
              getExpenseRecords(savedVehicle.id),
            ]);

            if (isActive) {
              setMaintenanceRecords(records);
              setFuelRecords(fuels);
              setVehicleReminders(reminders);
              setExpenseRecords(expenses);
            }
          }
        } catch (error) {
          console.error("Araç veya bakım bilgileri yüklenemedi:", error);

          if (isActive) {
            setVehicle(null);
            setMaintenanceRecords([]);
            setFuelRecords([]);
            setVehicleReminders([]);
            setExpenseRecords([]);
          }
        } finally {
          if (isActive) {
            setLoadingVehicle(false);
          }
        }
      };

      loadVehicle();

      return () => {
        isActive = false;
      };
    }, [isAuthenticated, authLoading]),
  );

  const displayedVehicle = vehicle;
  const isSavedVehicle = vehicle !== null && "createdAt" in vehicle;

  const trackingRecord = [...maintenanceRecords]
    .filter((record) => record.nextDueKm != null)
    .sort(
      (a, b) =>
        new Date(b.performedAt).getTime() - new Date(a.performedAt).getTime(),
    )[0];

  const trackingCurrentKm = isSavedVehicle
    ? (vehicle.trackingCurrentKm ?? vehicle.currentKm)
    : undefined;

  const remainingKm =
    trackingRecord && trackingCurrentKm !== undefined
      ? trackingRecord.nextDueKm! - trackingCurrentKm
      : null;

  const maintenanceExpenseTotal = maintenanceRecords.reduce(
    (total, record) =>
      total + (record.partPrice ?? 0) + (record.laborPrice ?? 0),
    0,
  );

  const additionalExpenseTotal = expenseRecords.reduce(
    (total, record) => total + record.price + (record.laborPrice ?? 0),
    0,
  );

  const totalExpense = maintenanceExpenseTotal + additionalExpenseTotal;

  const expenseValue = loadingVehicle
    ? "..."
    : !isAuthenticated
      ? "Kilitli"
      : !vehicle
        ? "--"
        : totalExpense.toLocaleString("tr-TR", {
            maximumFractionDigits: 2,
          }) + " TL";

  const maintenanceValue = loadingVehicle
    ? "..."
    : !isAuthenticated
      ? "Kilitli"
      : !vehicle
        ? "--"
        : !trackingRecord
          ? "--"
          : remainingKm === null
            ? "--"
            : remainingKm <= 0
              ? "Gecikti"
              : `${remainingKm.toLocaleString("tr-TR")} KM`;

  const maintenanceDescription = loadingVehicle
    ? "Yükleniyor..."
    : !isAuthenticated
      ? "Ücretsiz hesap gerekli"
      : !vehicle
        ? "Araç eklenmedi"
        : !trackingRecord
          ? maintenanceRecords.length > 0
            ? "Bakım periyodu girilmedi"
            : "Henüz bakım kaydı yok"
          : remainingKm === null
            ? `${trackingRecord.title} • Sonraki bakım: ${trackingRecord.nextDueKm!.toLocaleString("tr-TR")} KM • Güncel KM girilmeli`
            : remainingKm <= 0
              ? `${trackingRecord.title} • ${Math.abs(remainingKm).toLocaleString("tr-TR")} KM gecikti`
              : `${trackingRecord.title} • Sonraki bakım: ${trackingRecord.nextDueKm!.toLocaleString("tr-TR")} KM${remainingKm <= 500 ? " • Bakım çok yaklaştı" : remainingKm <= 1000 ? " • Bakım yaklaşıyor" : ""}`;

  const latestFuelRecord = fuelRecords.find(
    (record) =>
      record.startKm !== undefined &&
      record.endKm !== null &&
      record.endKm !== undefined &&
      record.consumptionPer100Km !== null &&
      record.consumptionPer100Km > 0,
  );

  const fuelValue = loadingVehicle
    ? "..."
    : !isAuthenticated
      ? "Kilitli"
      : !vehicle
        ? "--"
        : latestFuelRecord
          ? `${latestFuelRecord.consumptionPer100Km!.toLocaleString("tr-TR", {
              maximumFractionDigits: 1,
            })}`
          : "--";

  const fuelDescription = loadingVehicle
    ? "Yükleniyor..."
    : !isAuthenticated
      ? "Ücretsiz hesap gerekli"
      : !vehicle
        ? "Araç eklenmedi"
        : latestFuelRecord
          ? `L / 100 KM • ${
              latestFuelRecord.fuelType === "benzin"
                ? "Benzin"
                : latestFuelRecord.fuelType === "dizel"
                  ? "Dizel"
                  : "LPG"
            }`
          : fuelRecords.length > 0
            ? "Yakıt bittiğinde bitiş KM girilmeli"
            : "Henüz yakıt kaydı yok";

  const reminderCandidates = vehicleReminders
    .filter((item) => item.type === "inspection" || item.type === "insurance")
    .map((item) => {
      const dueDate = new Date(`${item.dueDate.slice(0, 10)}T00:00:00`);
      const today = new Date();
      today.setHours(0, 0, 0, 0);

      const remainingDays = Math.ceil(
        (dueDate.getTime() - today.getTime()) / 86400000,
      );

      return { ...item, remainingDays, dueDate };
    })
    .sort((a, b) => a.dueDate.getTime() - b.dueDate.getTime());

  const nearestReminder = reminderCandidates[0];

  const reminderValue = loadingVehicle
    ? "..."
    : !isAuthenticated
      ? "Kilitli"
      : !vehicle
        ? "--"
        : !nearestReminder
          ? "--"
          : nearestReminder.remainingDays < 0
            ? "Gecikti"
            : nearestReminder.remainingDays === 0
              ? "Bugün"
              : `${nearestReminder.remainingDays} gün`;

  const reminderDescription = loadingVehicle
    ? "Yükleniyor..."
    : !isAuthenticated
      ? "Ücretsiz hesap gerekli"
      : !vehicle
        ? "Araç eklenmedi"
        : !nearestReminder
          ? "Henüz tarih girilmedi"
          : `${nearestReminder.type === "inspection" ? "Muayene" : "Sigorta"} • ${nearestReminder.dueDate.toLocaleDateString("tr-TR")}`;

  const reminderValueColor = !nearestReminder
    ? COLORS.text
    : nearestReminder.remainingDays < 0
      ? "#FF5B5B"
      : nearestReminder.remainingDays <= 30
        ? "#FFB547"
        : "#45D483";

  const showAccountRequired = (feature: string) => {
    Alert.alert(
      "Ücretsiz Arabam Hesabı",
      `${feature} özelliğini kullanabilmek için ücretsiz Arabam hesabı oluşturmalısınız.`,
      [
        {
          text: "Daha Sonra",
          style: "cancel",
        },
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

  return (
    <SafeAreaView style={styles.safeArea} edges={["top", "left", "right"]}>
      {/* SABİT ÜST BÖLÜM */}
      <View
        style={{
          paddingHorizontal: horizontalPadding,
          paddingTop: scaleSize(12),
        }}
      >
        {/* HEADER */}
        <View style={styles.header}>
          <View>
            <Text style={styles.brand}>ARABAM</Text>
            <Text style={styles.headerSubtitle}>Aracının kontrolü sende.</Text>
          </View>

          <View style={styles.headerActions}>
            <Pressable
              style={({ pressed }) => [
                styles.settingsIcon,
                pressed && styles.buttonPressed,
              ]}
              onPress={() => router.push("/ayarlar" as never)}
            >
              <Text style={styles.settingsIconText}>⚙</Text>
            </Pressable>

            <Pressable
              style={({ pressed }) => [
                styles.profileIcon,
                pressed && styles.buttonPressed,
              ]}
              onPress={() => router.push("/garaj")}
            >
              <Text style={styles.profileLetter}>GARAJ</Text>
            </Pressable>
          </View>
        </View>

        {/* WELCOME */}
        <View style={styles.welcome}>
          <Text style={styles.welcomeTitle}>Hoş geldin!</Text>
          <Text style={styles.welcomeText}>
            Aracını tanımlayarak yolculuğuna başla.
          </Text>
        </View>
      </View>

      {/* KAYDIRILABİLİR ALT BÖLÜM */}
      <ScrollView
        style={styles.container}
        contentContainerStyle={{
          paddingHorizontal: horizontalPadding,
          paddingTop: 0,
          paddingBottom: scaleSize(35),
        }}
        showsVerticalScrollIndicator={false}
      >
        {/* VEHICLE CARD */}
        <View style={styles.vehicleCard}>
          <View style={styles.vehicleTop}>
            <View style={styles.vehicleTag}>
              <Text style={styles.vehicleTagText}>
                {displayedVehicle
                  ? isSavedVehicle
                    ? "AKTİF ARAÇ"
                    : "ÖN İZLEME"
                  : "ARAÇ PROFİLİ"}
              </Text>
            </View>

            <View style={styles.vehicleImageContainer}>
              <Image
                source={images.car}
                style={[
                  styles.vehicleImage,
                  {
                    tintColor: displayedVehicle?.color ?? COLORS.primary,
                  },
                ]}
                resizeMode="contain"
              />
            </View>
          </View>

          {loadingVehicle ? (
            <Text style={styles.vehicleTitle}>
              Araç bilgileri yükleniyor...
            </Text>
          ) : displayedVehicle ? (
            <>
              <View
                style={{ flexDirection: "row", alignItems: "center", gap: 12 }}
              >
                <View
                  style={{
                    width: 32,
                    height: 32,
                    borderRadius: 16,
                    backgroundColor: displayedVehicle.color,
                    borderWidth: 2,
                    borderColor: COLORS.border,
                  }}
                />
                <View style={{ flex: 1 }}>
                  <Text style={styles.vehicleTitle}>
                    {displayedVehicle.brand} {displayedVehicle.model}
                  </Text>
                  <Text style={styles.vehicleDescription}>
                    {displayedVehicle.modelYear} • {displayedVehicle.colorName}
                  </Text>
                </View>
              </View>

              <View style={{ marginTop: 18 }}>
                <Text style={styles.vehicleDescription}>PLAKA</Text>
                <Text style={styles.vehicleTitle}>
                  {displayedVehicle.plate}
                </Text>
              </View>

              <Pressable
                style={styles.addVehicleButton}
                onPress={() => {
                  if (!isAuthenticated) {
                    showAccountRequired("Araç bilgilerini düzenleme");
                    return;
                  }

                  router.push("/arac-ekle");
                }}
              >
                <Text style={styles.addVehicleButtonText}>
                  Araç Bilgilerini Düzenle
                </Text>
              </Pressable>
            </>
          ) : (
            <>
              <Text style={styles.vehicleTitle}>Henüz aracın eklenmedi</Text>

              <Text style={styles.vehicleDescription}>
                Marka, model, model yılı, renk ve plaka bilgilerini girerek
                aracına özel kontrol panelini oluştur.
              </Text>

              <Pressable
                style={styles.addVehicleButton}
                onPress={() =>
                  router.push(
                    isAuthenticated
                      ? "/arac-ekle?mode=add"
                      : "/arac-ekle?mode=preview",
                  )
                }
              >
                <Text style={styles.addVehicleButtonText}>
                  + Aracımı Tanımla
                </Text>
              </Pressable>

              <Text style={styles.vehicleFooter}>
                Aracına özel bir deneyim seni bekliyor.
              </Text>
            </>
          )}
        </View>

        {/* SUMMARY */}
        <View style={[styles.sectionHeader, { marginTop: scaleSize(20) }]}>
          <Text style={styles.sectionTitle}>Araç Özeti</Text>
          <Text style={styles.sectionCaption}>GENEL DURUM</Text>
        </View>

        <View style={styles.summaryGrid}>
          <SummaryCard
            icon="🔧"
            title="Bakım"
            value={maintenanceValue}
            description={maintenanceDescription}
            compactAndroid={isCompactAndroid}
            onPress={() => {
              if (!isAuthenticated) {
                showAccountRequired("Bakım Takibi");
                return;
              }
              router.push("/bakim");
            }}
          />

          <SummaryCard
            icon="⛽"
            title="Yakıt"
            value={fuelValue}
            description={fuelDescription}
            onPress={() => {
              if (!isAuthenticated) {
                showAccountRequired("Yakıt Takibi");
                return;
              }
              router.push("/yakit" as never);
            }}
          />

          <SummaryCard
            icon="💳"
            title="Masraflar"
            value={expenseValue}
            description={
              isAuthenticated
                ? "Toplam Bakım ve Araç Alımları"
                : "Ücretsiz hesap gerekli"
            }
            onPress={() => {
              if (!isAuthenticated) {
                showAccountRequired("Masraf Takibi");
                return;
              }
              router.push("/masraflar/gecmis");
            }}
          />

          <SummaryCard
            icon="📅"
            title="Hatırlatıcı"
            value={reminderValue}
            description={reminderDescription}
            valueColor={reminderValueColor}
            onPress={() => {
              if (!isAuthenticated) {
                showAccountRequired("Hatırlatıcılar");
                return;
              }
              router.push("/hatirlaticilar");
            }}
          />
        </View>

        {/* QUICK ACTIONS */}
        <View style={styles.sectionHeader}>
          <Text style={styles.sectionTitle}>Hızlı İşlemler</Text>
        </View>

        <View style={styles.quickActions}>
          <QuickAction
            icon="🛠️"
            title="Bakım Ekle"
            compactAndroid={isCompactAndroid}
            onPress={() => {
              if (!isAuthenticated) {
                showAccountRequired("Bakım Takibi");
                return;
              }
              router.push("/bakim/ekle");
            }}
          />
          <QuickAction
            icon="⛽"
            title="Yakıt Ekle"
            compactAndroid={isCompactAndroid}
            onPress={() => {
              if (!isAuthenticated) {
                showAccountRequired("Yakıt Takibi");
                return;
              }
              router.push("/yakit/ekle" as never);
            }}
          />
          <QuickAction
            icon="🧾"
            title="Masraf Ekle"
            compactAndroid={isCompactAndroid}
            onPress={() => {
              if (!isAuthenticated) {
                showAccountRequired("Masraf Takibi");
                return;
              }
              router.push("/masraflar/ekle");
            }}
          />
        </View>

        {/* FOOTER */}
        <View style={styles.footer}>
          <View style={styles.footerLine} />
          <Text style={styles.footerText}>ARABAM • Akıllı Araç Yönetimi</Text>
        </View>
      </ScrollView>
    </SafeAreaView>
  );
}

type CardProps = {
  icon: string;
  title: string;
  value: string;
  description: string;
  onPress: () => void;
  valueColor?: string;
  compactAndroid?: boolean;
};

function SummaryCard({
  icon,
  title,
  value,
  description,
  onPress,
  valueColor,
  compactAndroid = false,
}: CardProps) {
  const { colors: COLORS } = useTheme();
  const styles = createStyles(COLORS, compactAndroid);

  return (
    <Pressable
      style={({ pressed }) => [
        styles.summaryCard,
        pressed && styles.buttonPressed,
      ]}
      onPress={onPress}
    >
      <Text style={styles.cardIcon}>{icon}</Text>
      <Text style={styles.cardTitle}>{title}</Text>
      <Text
        style={[
          styles.cardValue,
          valueColor ? { color: valueColor } : undefined,
        ]}
      >
        {value}
      </Text>
      <Text style={styles.cardDescription}>{description}</Text>
    </Pressable>
  );
}

type ActionProps = {
  icon: string;
  title: string;
  compactAndroid?: boolean;
  onPress: () => void;
};

function QuickAction({
  icon,
  title,
  onPress,
  compactAndroid = false,
}: ActionProps) {
  const { colors: COLORS } = useTheme();
  const styles = createStyles(COLORS, compactAndroid);

  return (
    <Pressable
      style={({ pressed }) => [
        styles.quickAction,
        pressed && styles.buttonPressed,
      ]}
      onPress={onPress}
    >
      <Text style={styles.quickActionIcon}>{icon}</Text>
      <Text style={styles.quickActionText}>{title}</Text>
    </Pressable>
  );
}

const createStyles = (
  COLORS: ThemeColors,
  compactAndroid = false,
  scaleFont: (value: number) => number = (value) => value,
  scaleSize: (value: number) => number = (value) => value,
) =>
  StyleSheet.create({
    safeArea: {
      flex: 1,
      backgroundColor: COLORS.background,
    },
    container: {
      flex: 1,
      backgroundColor: COLORS.background,
      marginBottom: scaleSize(50),
    },
    header: {
      flexDirection: "row",
      alignItems: "center",
      justifyContent: "space-between",
    },
    brand: {
      color: COLORS.text,
      fontFamily: "Oswald-Bold",
      fontSize: scaleFont(30),
      letterSpacing: 2,
    },
    headerSubtitle: {
      color: COLORS.muted,
      fontFamily: "Oswald-Regular",
      fontSize: scaleFont(15),
      marginTop: -2,
    },
    profileIcon: {
      width: Platform.OS === "ios" ? 72 : scaleSize(68),
      height: Platform.OS === "ios" ? 50 : scaleSize(46),
      borderRadius: Platform.OS === "ios" ? 15 : scaleSize(15),
      backgroundColor: COLORS.surfaceLight,
      borderWidth: 1,
      borderColor: COLORS.border,
      alignItems: "center",
      justifyContent: "center",
    },
    profileLetter: {
      color: COLORS.primary,
      fontFamily: "Oswald-Bold",
      fontSize: scaleFont(21),
    },
    welcome: {
      marginTop: Platform.OS === "ios" ? 30 : scaleSize(30),
      marginBottom: Platform.OS === "ios" ? 19 : scaleSize(19),
    },
    welcomeTitle: {
      color: COLORS.text,
      fontFamily: "Oswald-Bold",
      fontSize: scaleFont(25),
    },
    welcomeText: {
      color: COLORS.muted,
      fontFamily: "Oswald-Regular",
      fontSize: scaleFont(14),
      marginTop: scaleSize(3),
    },
    vehicleCard: {
      backgroundColor: COLORS.surface,
      borderRadius: scaleSize(22),
      padding: scaleSize(20),
      borderWidth: 1,
      borderColor: COLORS.border,
      overflow: "hidden",
    },
    vehicleTop: {
      flexDirection: "row",
      alignItems: "center",
      justifyContent: "space-between",
      marginBottom: scaleSize(16),
    },
    vehicleTag: {
      backgroundColor: COLORS.surfaceLight,
      paddingHorizontal: scaleSize(11),
      paddingVertical: scaleSize(6),
      borderRadius: scaleSize(7),
    },
    vehicleTagText: {
      color: COLORS.primary,
      fontFamily: "Oswald-Medium",
      fontSize: scaleFont(11),
      letterSpacing: scaleSize(1),
    },
    vehicleTitle: {
      color: COLORS.text,
      fontFamily: "Oswald-Bold",
      fontSize: scaleFont(21),
    },
    vehicleDescription: {
      color: COLORS.muted,
      fontFamily: "Oswald-Regular",
      fontSize: scaleFont(14),
      lineHeight: scaleSize(22),
      marginTop: scaleSize(7),
    },
    addVehicleButton: {
      minHeight: scaleSize(49),
      backgroundColor: COLORS.primary,
      borderRadius: scaleSize(12),
      alignItems: "center",
      justifyContent: "center",
      marginTop: scaleSize(20),
      paddingHorizontal: scaleSize(12),
    },
    addVehicleButtonText: {
      color: COLORS.text,
      fontFamily: "Oswald-Bold",
      fontSize: scaleFont(16),
    },
    vehicleFooter: {
      color: COLORS.muted,
      fontFamily: "Oswald-Regular",
      fontSize: scaleFont(12),
      textAlign: "center",
      marginTop: scaleSize(13),
    },
    sectionHeader: {
      flexDirection: "row",
      alignItems: "center",
      justifyContent: "space-between",
      marginTop: scaleSize(29),
      marginBottom: scaleSize(14),
    },
    sectionTitle: {
      color: COLORS.text,
      fontFamily: "Oswald-Bold",
      fontSize: scaleFont(20),
    },
    sectionCaption: {
      color: COLORS.primary,
      fontFamily: "Oswald-Medium",
      fontSize: scaleFont(10),
      letterSpacing: scaleSize(1),
    },
    summaryGrid: {
      flexDirection: "row",
      flexWrap: "wrap",
      gap: scaleSize(12),
    },
    summaryCard: {
      width: "48%",
      flexGrow: 1,
      flexBasis: "40%",
      minHeight: scaleSize(145),
      backgroundColor: COLORS.surface,
      borderRadius: scaleSize(17),
      padding: scaleSize(15),
      borderWidth: 1,
      borderColor: COLORS.border,
    },
    cardIcon: {
      fontSize: scaleFont(22),
      marginBottom: scaleSize(9),
    },
    cardTitle: {
      color: COLORS.muted,
      fontFamily: "Oswald-Medium",
      fontSize: scaleFont(13),
    },
    cardValue: {
      color: COLORS.text,
      fontFamily: "Oswald-Bold",
      fontSize: scaleFont(24),
      marginTop: scaleSize(2),
    },
    cardDescription: {
      color: COLORS.muted,
      fontFamily: "Oswald-Regular",
      fontSize: scaleFont(11),
      marginTop: scaleSize(1),
    },
    quickActions: {
      flexDirection: "row",
      flexWrap: "wrap",
      gap: scaleSize(10),
    },
    quickAction: {
      flexGrow: 1,
      flexBasis: "28%",
      minWidth: scaleSize(90),
      minHeight: scaleSize(91),
      backgroundColor: COLORS.surface,
      borderRadius: scaleSize(15),
      borderWidth: 1,
      borderColor: COLORS.border,
      alignItems: "center",
      justifyContent: "center",
      padding: scaleSize(9),
    },
    quickActionIcon: {
      fontSize: scaleFont(23),
      marginBottom: scaleSize(7),
    },
    quickActionText: {
      color: COLORS.text,
      fontFamily: "Oswald-Medium",
      fontSize: scaleFont(12),
      textAlign: "center",
    },
    buttonPressed: {
      opacity: 0.72,
      transform: [{ scale: 0.98 }],
    },
    footer: {
      alignItems: "center",
      marginTop: scaleSize(32),
    },
    footerLine: {
      height: 1,
      width: "100%",
      backgroundColor: COLORS.border,
      marginBottom: scaleSize(14),
    },
    footerText: {
      color: COLORS.muted,
      fontFamily: "Oswald-Regular",
      fontSize: scaleFont(11),
      letterSpacing: scaleSize(0.5),
    },
    vehicleImageContainer: {
      width: scaleSize(110),
      height: scaleSize(75),
      alignItems: "center",
      justifyContent: "center",
    },

    vehicleImage: {
      width: "100%",
      height: "100%",
    },
    headerActions: {
      flexDirection: "row",
      alignItems: "center",
      gap: scaleSize(10),
    },
    settingsIcon: {
      width: Platform.OS === "ios" ? 48 : scaleSize(44),
      height: Platform.OS === "ios" ? 50 : scaleSize(46),
      borderRadius: scaleSize(14),
      backgroundColor: COLORS.surfaceLight,
      borderWidth: 1,
      borderColor: COLORS.border,
      alignItems: "center",
      justifyContent: "center",
    },
    settingsIconText: {
      color: COLORS.primary,
      fontSize: scaleFont(25),
    },
  });
