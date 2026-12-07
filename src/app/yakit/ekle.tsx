import { useAuth } from "@/context/AuthContext";
import { useTheme, type ThemeColors } from "@/context/ThemeContext";
import { useResponsiveLayout } from "@/hooks/useResponsiveLayout";
import { getFuelRecords, saveFuelRecord } from "@/services/fuelStorage";
import { getActiveVehicle } from "@/services/vehicleStorage";
import type { FuelRecord, FuelType } from "@/types/fuel";
import type { VehicleProfile } from "@/types/vehicle";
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

const GREEN = "#35C98A";

const FUEL_OPTIONS: { label: string; value: FuelType }[] = [
  { label: "Benzin", value: "benzin" },
  { label: "Dizel", value: "dizel" },
  { label: "LPG", value: "lpg" },
];

const getToday = () => {
  const date = new Date();
  const day = String(date.getDate()).padStart(2, "0");
  const month = String(date.getMonth() + 1).padStart(2, "0");
  const year = date.getFullYear();

  return `${day}.${month}.${year}`;
};

const formatDateForInput = (value: string) => {
  const date = new Date(value);

  if (Number.isNaN(date.getTime())) return getToday();

  const day = String(date.getDate()).padStart(2, "0");
  const month = String(date.getMonth() + 1).padStart(2, "0");
  const year = date.getFullYear();

  return `${day}.${month}.${year}`;
};

const parseDate = (value: string): string | null => {
  const match = value.match(/^(\d{2})\.(\d{2})\.(\d{4})$/);

  if (!match) return null;

  const day = Number(match[1]);
  const month = Number(match[2]);
  const year = Number(match[3]);

  const date = new Date(year, month - 1, day);

  if (
    date.getFullYear() !== year ||
    date.getMonth() !== month - 1 ||
    date.getDate() !== day
  ) {
    return null;
  }

  return date.toISOString();
};

const parseNumber = (value: string) => {
  const normalized = value.trim().replace(",", ".");
  return normalized === "" ? NaN : Number(normalized);
};

const formatCurrency = (value: number) =>
  value.toLocaleString("tr-TR", {
    style: "currency",
    currency: "TRY",
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  });

export default function FuelAddScreen() {
  const router = useRouter();

  const { isAuthenticated, isLoading: authLoading } = useAuth();

  const { colors: COLORS, theme } = useTheme();
  const { scaleFont, scaleSize, horizontalPadding } = useResponsiveLayout();
  const styles = createStyles(COLORS, scaleFont, scaleSize);

  const { id } = useLocalSearchParams<{ id?: string }>();
  const isEditing = Boolean(id);

  const [vehicle, setVehicle] = useState<VehicleProfile | null>(null);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);

  const [fuelType, setFuelType] = useState<FuelType>("benzin");
  const [date, setDate] = useState(getToday());
  const [currentKm, setCurrentKm] = useState("");
  const [endKm, setEndKm] = useState("");
  const [liters, setLiters] = useState("");
  const [pricePerLiter, setPricePerLiter] = useState("");
  const [stationName, setStationName] = useState("");

  useEffect(() => {
    let mounted = true;

    const loadData = async () => {
      if (authLoading) return;

      if (!isAuthenticated) {
        setLoading(false);

        Alert.alert(
          "Ücretsiz Arabam Hesabı",
          "Yakıt kaydı eklemek veya düzenlemek için ücretsiz Arabam hesabı oluşturmalı ve e-posta adresinizi doğrulamalısınız.",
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
        const activeVehicle = await getActiveVehicle();

        if (!mounted) return;

        setVehicle(activeVehicle);

        if (!activeVehicle) return;

        if (id) {
          const records = await getFuelRecords(activeVehicle.id);
          const record = records.find((item) => item.id === id);

          if (!mounted) return;

          if (!record) {
            Alert.alert(
              "Kayıt bulunamadı",
              "Düzenlemek istediğiniz yakıt kaydı bulunamadı.",
              [{ text: "Tamam", onPress: () => router.back() }],
            );
            return;
          }

          setFuelType(record.fuelType);
          setDate(formatDateForInput(record.date));
          setCurrentKm(String(record.currentKm));
          setEndKm(
            record.endKm !== null && record.endKm !== undefined
              ? String(record.endKm)
              : "",
          );
          setLiters(String(record.liters));
          setPricePerLiter(String(record.pricePerLiter));
          setStationName(record.stationName ?? "");
        }
      } catch (error) {
        console.error("Yakıt kaydı yüklenemedi:", error);
        Alert.alert("Hata", "Yakıt bilgileri yüklenirken bir sorun oluştu.");
      } finally {
        if (mounted) setLoading(false);
      }
    };

    loadData();

    return () => {
      mounted = false;
    };
  }, [id, router, authLoading, isAuthenticated]);

  const litersValue = parseNumber(liters);
  const priceValue = parseNumber(pricePerLiter);

  const totalPrice =
    Number.isFinite(litersValue) &&
    Number.isFinite(priceValue) &&
    litersValue > 0 &&
    priceValue > 0
      ? litersValue * priceValue
      : 0;

  const handleSave = async () => {
    if (authLoading || !isAuthenticated) {
      Alert.alert(
        "Ücretsiz Arabam Hesabı",
        "Yakıt kaydetmek için doğrulanmış Arabam hesabı gereklidir.",
      );
      return;
    }

    if (!vehicle) {
      Alert.alert("Araç bulunamadı", "Önce aktif bir araç seçmelisiniz.");
      return;
    }

    const parsedDate = parseDate(date);
    const kmValue = parseNumber(currentKm);
    const endKmValue = endKm.trim() === "" ? null : parseNumber(endKm);

    if (!parsedDate) {
      Alert.alert("Geçersiz tarih", "Tarihi GG.AA.YYYY biçiminde girin.");
      return;
    }

    if (new Date(parsedDate).getTime() > Date.now()) {
      Alert.alert(
        "Geçersiz tarih",
        "Gelecek bir tarih için yakıt kaydı oluşturamazsınız.",
      );
      return;
    }

    if (!Number.isFinite(kmValue) || kmValue <= 0) {
      Alert.alert("Kilometre gerekli", "Geçerli bir kilometre değeri girin.");
      return;
    }

    if (
      endKmValue !== null &&
      (!Number.isFinite(endKmValue) || endKmValue <= kmValue)
    ) {
      Alert.alert(
        "Geçersiz kilometre",
        "Bittiğinde KM, alındığında KM değerinden büyük olmalıdır.",
      );
      return;
    }

    if (!Number.isFinite(litersValue) || litersValue <= 0) {
      Alert.alert(
        "Yakıt miktarı gerekli",
        "Alınan litre miktarını doğru girin.",
      );
      return;
    }

    if (!Number.isFinite(priceValue) || priceValue <= 0) {
      Alert.alert("Litre fiyatı gerekli", "Litre fiyatını doğru girin.");
      return;
    }

    setSaving(true);

    try {
      const existingRecords = await getFuelRecords(vehicle.id);

      const existingRecord = id
        ? existingRecords.find((item) => item.id === id)
        : undefined;

      const record: FuelRecord = {
        id: existingRecord?.id ?? `${Date.now()}`,
        vehicleId: vehicle.id,
        fuelType,
        date: parsedDate,
        startKm: kmValue,
        endKm: endKmValue,
        currentKm: kmValue,
        liters: litersValue,
        pricePerLiter: priceValue,
        totalPrice: Number((litersValue * priceValue).toFixed(2)),
        distanceSinceLastFill: existingRecord?.distanceSinceLastFill ?? null,
        consumptionPer100Km: existingRecord?.consumptionPer100Km ?? null,
        stationName: stationName.trim(),
        notes: "",
        createdAt: existingRecord?.createdAt ?? new Date().toISOString(),
        updatedAt: new Date().toISOString(),
      };

      await saveFuelRecord(record);

      Alert.alert(
        "Başarılı",
        isEditing
          ? "Yakıt kaydı güncellendi."
          : "Yakıt kaydı başarıyla eklendi.",
        [{ text: "Tamam", onPress: () => router.back() }],
      );
    } catch (error) {
      console.error("Yakıt kaydı kaydedilemedi:", error);
      Alert.alert("Hata", "Yakıt kaydı kaydedilirken bir sorun oluştu.");
    } finally {
      setSaving(false);
    }
  };

  const renderInput = (
    label: string,
    value: string,
    onChangeText: (value: string) => void,
    placeholder: string,
    options?: {
      keyboardType?: "default" | "numeric" | "decimal-pad";
      suffix?: string;
      maxLength?: number;
    },
  ) => (
    <View style={styles.inputGroup}>
      <Text style={styles.inputLabel}>{label}</Text>

      <View style={styles.inputWrapper}>
        <TextInput
          style={styles.input}
          value={value}
          onChangeText={onChangeText}
          placeholder={placeholder}
          placeholderTextColor={COLORS.muted}
          keyboardType={options?.keyboardType ?? "default"}
          maxLength={options?.maxLength}
          selectionColor={COLORS.primary}
        />

        {options?.suffix ? (
          <Text style={styles.inputSuffix}>{options.suffix}</Text>
        ) : null}
      </View>
    </View>
  );

  if (loading) {
    return (
      <SafeAreaView style={styles.loadingContainer} edges={["top", "bottom"]}>
        <ActivityIndicator size="large" color={COLORS.primary} />
        <Text style={styles.loadingText}>Bilgiler yükleniyor...</Text>
      </SafeAreaView>
    );
  }

  if (!vehicle) {
    return (
      <SafeAreaView style={styles.container} edges={["top", "bottom"]}>
        <View style={styles.emptyContainer}>
          <Text style={styles.emptyTitle}>Aktif araç bulunamadı</Text>
          <Text style={styles.emptyDescription}>
            Yakıt kaydı oluşturmak için önce bir araç ekleyin.
          </Text>
          <Pressable style={styles.primaryButton} onPress={() => router.back()}>
            <Text style={styles.primaryButtonText}>Geri Dön</Text>
          </Pressable>
        </View>
      </SafeAreaView>
    );
  }

  return (
    <SafeAreaView style={styles.container} edges={["top", "bottom"]}>
      <View style={[styles.header, { paddingHorizontal: horizontalPadding }]}>
        <Pressable onPress={() => router.back()} style={styles.backButton}>
          <Text style={styles.backButtonText}>‹</Text>
        </Pressable>

        <Text style={styles.headerTitle}>
          {isEditing ? "YAKIT KAYDINI DÜZENLE" : "YAKIT EKLE"}
        </Text>

        {Platform.OS === "android" ? (
          <Pressable
            style={[
              styles.headerSaveButton,
              saving && styles.saveButtonDisabled,
            ]}
            onPress={handleSave}
            disabled={saving || loading}
          >
            {saving ? (
              <ActivityIndicator color="#FFFFFF" size="small" />
            ) : (
              <Text style={styles.headerSaveButtonText}>Kaydet</Text>
            )}
          </Pressable>
        ) : (
          <View style={styles.headerRight} />
        )}
      </View>

      <KeyboardAvoidingView
        style={styles.flex}
        behavior={Platform.OS === "ios" ? "padding" : undefined}
      >
        <ScrollView
          showsVerticalScrollIndicator={false}
          keyboardShouldPersistTaps="handled"
          contentContainerStyle={[
            styles.scrollContent,
            { paddingHorizontal: horizontalPadding },
          ]}
        >
          <View style={styles.vehicleCard}>
            <Text style={styles.vehicleEyebrow}>AKTİF ARAÇ</Text>
            <Text style={styles.vehicleName}>
              {vehicle.brand} {vehicle.model}
            </Text>
            <Text style={styles.vehiclePlate}>
              {vehicle.plate || "Plaka belirtilmedi"}
            </Text>
          </View>

          <Text style={styles.sectionTitle}>YAKIT BİLGİLERİ</Text>

          <View style={styles.inputGroup}>
            <Text style={styles.inputLabel}>Yakıt Türü</Text>

            <View style={styles.fuelOptions}>
              {FUEL_OPTIONS.map((option) => {
                const selected = fuelType === option.value;

                return (
                  <Pressable
                    key={option.value}
                    style={[
                      styles.fuelOption,
                      selected && styles.fuelOptionSelected,
                    ]}
                    onPress={() => setFuelType(option.value)}
                  >
                    <Text
                      style={[
                        styles.fuelOptionText,
                        selected && styles.fuelOptionTextSelected,
                      ]}
                    >
                      {option.label}
                    </Text>
                  </Pressable>
                );
              })}
            </View>
          </View>

          {renderInput("Dolum Tarihi", date, setDate, "GG.AA.YYYY", {
            maxLength: 10,
          })}

          {renderInput(
            "Alındığında KM",
            currentKm,
            setCurrentKm,
            "Örn. 371128",
            { keyboardType: "numeric", suffix: "KM" },
          )}

          {renderInput(
            "Bittiğinde KM",
            endKm,
            setEndKm,
            "Yakıt bitince kilometreyi girin",
            { keyboardType: "numeric", suffix: "KM" },
          )}

          <View style={styles.inputRow}>
            <View style={styles.inputColumn}>
              {renderInput("Yakıt Litresi", liters, setLiters, "Örn. 40", {
                keyboardType: "decimal-pad",
                suffix: "L",
              })}
            </View>

            <View style={styles.inputColumn}>
              {renderInput(
                "Litre Fiyatı",
                pricePerLiter,
                setPricePerLiter,
                "Örn. 45,50",
                { keyboardType: "decimal-pad", suffix: "₺" },
              )}
            </View>
          </View>

          <View style={styles.totalCard}>
            <View>
              <Text style={styles.totalLabel}>TOPLAM TUTAR</Text>
              <Text style={styles.totalDescription}>Litre × litre fiyatı</Text>
            </View>

            <Text style={styles.totalValue}>{formatCurrency(totalPrice)}</Text>
          </View>

          <View style={styles.stationCard}>
            <Text style={styles.stationTitle}>Akaryakıt İstasyonu</Text>

            <View style={styles.inputWrapper}>
              <TextInput
                style={styles.input}
                value={stationName}
                onChangeText={setStationName}
                placeholder="Örn. Petrol Ofisi"
                placeholderTextColor={COLORS.muted}
                maxLength={60}
                selectionColor={COLORS.primary}
              />
            </View>
          </View>

          <View style={styles.infoCard}>
            <Text style={styles.infoTitle}>⛽ Tüketim Hesabı Hakkında</Text>
            <Text style={styles.infoText}>
              Daha doğru tüketim sonucu için her kayıtta depoyu tam doldurmanız
              önerilir. Tüketim, aynı yakıt türündeki önceki dolumla kilometre
              farkı karşılaştırılarak hesaplanır.
            </Text>
          </View>
        </ScrollView>

        {Platform.OS === "ios" && (
          <View
            style={[
              styles.bottomContainer,
              { paddingHorizontal: horizontalPadding },
            ]}
          >
            <Pressable
              style={[styles.saveButton, saving && styles.saveButtonDisabled]}
              onPress={handleSave}
              disabled={saving}
            >
              {saving ? (
                <ActivityIndicator color={COLORS.text} />
              ) : (
                <Text style={styles.saveButtonText}>
                  {isEditing ? "Değişiklikleri Kaydet" : "Yakıt Kaydını Kaydet"}
                </Text>
              )}
            </Pressable>
          </View>
        )}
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
    headerSaveButton: {
      minWidth: scaleSize(78),
      height: scaleSize(40),
      paddingHorizontal: scaleSize(12),
      borderRadius: scaleSize(12),
      backgroundColor: COLORS.primary,
      alignItems: "center",
      justifyContent: "center",
    },

    headerSaveButtonText: {
      color: "#FFFFFF",
      fontSize: scaleFont(13),
      fontWeight: "800",
    },
    scrollContent: {
      paddingTop: scaleSize(16),
      paddingBottom: scaleSize(25),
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
      marginBottom: scaleSize(14),
    },
    inputGroup: {
      marginBottom: scaleSize(17),
    },
    inputLabel: {
      color: COLORS.muted,
      fontSize: scaleFont(12),
      fontWeight: "700",
      marginBottom: scaleSize(8),
    },
    inputWrapper: {
      minHeight: scaleSize(51),
      flexDirection: "row",
      alignItems: "center",
      backgroundColor: COLORS.surface,
      borderWidth: 1,
      borderColor: COLORS.border,
      borderRadius: scaleSize(12),
      paddingHorizontal: scaleSize(14),
    },
    input: {
      flex: 1,
      color: COLORS.text,
      fontSize: scaleFont(14),
      paddingVertical: scaleSize(13),
    },
    inputSuffix: {
      color: COLORS.muted,
      fontSize: scaleFont(12),
      fontWeight: "700",
      marginLeft: scaleSize(8),
    },
    fuelOptions: {
      flexDirection: "row",
      gap: scaleSize(9),
    },
    fuelOption: {
      flex: 1,
      minHeight: scaleSize(46),
      borderRadius: scaleSize(12),
      borderWidth: 1,
      borderColor: COLORS.border,
      backgroundColor: COLORS.surface,
      alignItems: "center",
      justifyContent: "center",
    },
    fuelOptionSelected: {
      backgroundColor: COLORS.primary,
      borderColor: COLORS.primary,
    },
    fuelOptionText: {
      color: COLORS.muted,
      fontSize: scaleFont(13),
      fontWeight: "700",
    },
    fuelOptionTextSelected: {
      color: COLORS.text,
    },
    inputRow: {
      flexDirection: "row",
      gap: scaleSize(12),
    },
    inputColumn: {
      flex: 1,
      minWidth: 0,
    },
    totalCard: {
      backgroundColor: COLORS.surfaceLight,
      borderRadius: scaleSize(15),
      borderWidth: 1,
      borderColor: COLORS.border,
      padding: scaleSize(16),
      marginBottom: scaleSize(25),
      flexDirection: "row",
      alignItems: "center",
      justifyContent: "space-between",
    },
    totalLabel: {
      color: COLORS.muted,
      fontSize: scaleFont(10),
      fontWeight: "800",
      letterSpacing: scaleSize(0.8),
    },
    totalDescription: {
      color: COLORS.muted,
      fontSize: scaleFont(10),
      marginTop: scaleSize(5),
    },
    totalValue: {
      color: GREEN,
      fontSize: scaleFont(20),
      fontWeight: "900",
    },
    notesInput: {
      minHeight: scaleSize(100),
      backgroundColor: COLORS.surface,
      borderWidth: 1,
      borderColor: COLORS.border,
      borderRadius: scaleSize(12),
      padding: scaleSize(14),
      color: COLORS.text,
      fontSize: scaleFont(13),
    },
    infoCard: {
      backgroundColor: COLORS.surface,
      borderWidth: 1,
      borderColor: COLORS.border,
      borderRadius: scaleSize(14),
      padding: scaleSize(15),
      marginTop: scaleSize(3),
    },
    infoTitle: {
      color: COLORS.primary,
      fontSize: scaleFont(12),
      fontWeight: "800",
      marginBottom: scaleSize(8),
    },
    infoText: {
      color: COLORS.muted,
      fontSize: scaleFont(11),
      lineHeight: scaleSize(18),
    },
    bottomContainer: {
      paddingTop: scaleSize(12),
      paddingBottom: scaleSize(10),
      backgroundColor: COLORS.background,
      borderTopWidth: 1,
      borderTopColor: COLORS.border,
    },
    saveButton: {
      minHeight: scaleSize(52),
      borderRadius: scaleSize(14),
      backgroundColor: COLORS.primary,
      alignItems: "center",
      justifyContent: "center",
    },
    saveButtonDisabled: {
      opacity: 0.65,
    },
    saveButtonText: {
      color: COLORS.text,
      fontSize: scaleFont(14),
      fontWeight: "800",
    },
    emptyContainer: {
      flex: 1,
      alignItems: "center",
      justifyContent: "center",
      paddingHorizontal: scaleSize(28),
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
      textAlign: "center",
      lineHeight: scaleSize(20),
      marginTop: scaleSize(9),
      marginBottom: scaleSize(20),
    },
    primaryButton: {
      backgroundColor: COLORS.primary,
      paddingHorizontal: scaleSize(28),
      paddingVertical: scaleSize(14),
      borderRadius: scaleSize(12),
    },
    primaryButtonText: {
      color: COLORS.text,
      fontSize: scaleFont(13),
      fontWeight: "800",
    },
    stationCard: {
      backgroundColor: COLORS.surfaceLight,
      borderWidth: 1,
      borderColor: COLORS.primary,
      borderRadius: scaleSize(14),
      padding: scaleSize(14),
      marginBottom: scaleSize(17),
    },

    stationTitle: {
      color: COLORS.primary,
      fontSize: scaleFont(13),
      fontWeight: "800",
      marginBottom: scaleSize(10),
    },
  });
