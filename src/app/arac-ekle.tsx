import { useAuth } from "@/context/AuthContext";
import { useTheme, type ThemeColors } from "@/context/ThemeContext";
import { useResponsiveLayout } from "@/hooks/useResponsiveLayout";
import {
  getActiveVehicle,
  getPreviewVehicle,
  getVehicleStorage,
  savePreviewVehicle,
  saveVehicle,
} from "@/services/vehicleStorage";
import type { PreviewVehicle, VehicleProfile } from "@/types/vehicle";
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

const VEHICLE_COLORS = [
  { name: "Beyaz", value: "#F5F5F5" },
  { name: "Siyah", value: "#171717" },
  { name: "Gri", value: "#858B94" },
  { name: "Gümüş", value: "#C0C6CE" },
  { name: "Kırmızı", value: "#D92D35" },
  { name: "Mavi", value: "#1769AA" },
  { name: "Lacivert", value: "#142B55" },
  { name: "Yeşil", value: "#26734D" },
  { name: "Turuncu", value: "#E87924" },
  { name: "Diğer", value: "#8A78A8" },
];

export default function AracEkle() {
  const router = useRouter();

  const { isAuthenticated, isLoading: authLoading } = useAuth();
  const { colors: COLORS, theme } = useTheme();

  const { scaleFont, scaleSize, horizontalPadding } = useResponsiveLayout();

  const styles = createStyles(COLORS, scaleFont, scaleSize);

  const { mode, vehicleId, returnTo } = useLocalSearchParams<{
    mode?: string;
    vehicleId?: string;
    returnTo?: string;
  }>();
  const isAddMode = mode === "add";
  const isPreviewMode = mode === "preview";

  const isPreviewEditMode = mode === "preview-edit";
  const isGuestPreview = isPreviewMode || isPreviewEditMode;

  const [brand, setBrand] = useState("");
  const [model, setModel] = useState("");
  const [modelYear, setModelYear] = useState("");
  const [plate, setPlate] = useState("");
  const [currentKm, setCurrentKm] = useState("");

  const [selectedColor, setSelectedColor] = useState(VEHICLE_COLORS[0]);

  const [existingVehicle, setExistingVehicle] = useState<VehicleProfile | null>(
    null,
  );

  const [loadingVehicle, setLoadingVehicle] = useState(true);
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    let isActive = true;

    const loadVehicle = async () => {
      if (authLoading) return;

      setLoadingVehicle(true);

      try {
        if (!isAuthenticated && !isGuestPreview) {
          Alert.alert(
            "Ücretsiz Arabam Hesabı",
            "Araç eklemek veya düzenlemek için ücretsiz Arabam hesabı oluşturmalısınız.",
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

        if (isAddMode || isPreviewMode) {
          return;
        }

        if (isPreviewEditMode) {
          const vehicle = await getPreviewVehicle();

          if (!isActive) return;

          if (!vehicle) {
            Alert.alert(
              "Araç bulunamadı",
              "Düzenlemek istediğin misafir aracı bulunamadı.",
              [
                {
                  text: "Tamam",
                  onPress: () => router.replace("/garaj"),
                },
              ],
            );
            return;
          }

          setBrand(vehicle.brand);
          setModel(vehicle.model);
          setModelYear(String(vehicle.modelYear));
          setPlate(vehicle.plate);

          const matchedColor = VEHICLE_COLORS.find(
            (color) =>
              color.value.toLowerCase() === vehicle.color.toLowerCase(),
          );

          setSelectedColor(
            matchedColor ?? {
              name: vehicle.colorName,
              value: vehicle.color,
            },
          );

          return;
        }

        let vehicle: VehicleProfile | null = null;

        if (vehicleId) {
          const storage = await getVehicleStorage();

          vehicle =
            storage.vehicles.find((item) => item.id === vehicleId) ?? null;

          if (!vehicle) {
            Alert.alert(
              "Araç bulunamadı",
              "Düzenlemek istediğin araç bulunamadı.",
              [
                {
                  text: "Tamam",
                  onPress: () => router.replace("/garaj"),
                },
              ],
            );
            return;
          }
        } else {
          vehicle = await getActiveVehicle();
        }

        if (!isActive || !vehicle) return;

        setExistingVehicle(vehicle);
        setBrand(vehicle.brand);
        setModel(vehicle.model);
        setModelYear(String(vehicle.modelYear));
        setPlate(vehicle.plate);

        setCurrentKm(
          vehicle.currentKm !== undefined ? String(vehicle.currentKm) : "",
        );

        const matchedColor = VEHICLE_COLORS.find(
          (color) => color.value.toLowerCase() === vehicle.color.toLowerCase(),
        );

        setSelectedColor(
          matchedColor ?? {
            name: vehicle.colorName,
            value: vehicle.color,
          },
        );
      } catch (error) {
        console.error("Mevcut araç bilgileri yüklenemedi:", error);
        Alert.alert(
          "Yükleme hatası",
          "Araç bilgileri yüklenemedi. Lütfen tekrar dene.",
        );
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
  }, [
    isAddMode,
    isPreviewMode,
    isPreviewEditMode,
    isGuestPreview,
    vehicleId,
    authLoading,
    isAuthenticated,
    router,
  ]);

  const handleSave = async () => {
    if (authLoading) return;

    if (!isAuthenticated && !isGuestPreview) {
      Alert.alert(
        "Ücretsiz Arabam Hesabı",
        "Araç kaydetmek için ücretsiz Arabam hesabı oluşturmalısınız.",
      );
      router.replace("/");
      return;
    }

    const cleanBrand = brand.trim();
    const cleanModel = model.trim();
    const cleanPlate = plate.trim().toLocaleUpperCase("tr-TR");
    const year = Number(modelYear);
    const km = Number(currentKm);

    if (
      !isGuestPreview &&
      currentKm.trim() !== "" &&
      (!Number.isSafeInteger(km) || km < 0)
    ) {
      Alert.alert(
        "Geçersiz kilometre",
        "Lütfen geçerli bir araç kilometresi gir.",
      );
      return;
    }

    if (!cleanBrand || !cleanModel || !modelYear || !cleanPlate) {
      Alert.alert("Eksik bilgi", "Lütfen bütün alanları doldur.");
      return;
    }

    const currentYear = new Date().getFullYear();

    if (!Number.isInteger(year) || year < 1886 || year > currentYear + 1) {
      Alert.alert("Geçersiz model yılı", "Lütfen geçerli bir model yılı gir.");
      return;
    }

    if (!/^[0-9]{2}\s?[A-ZÇĞİÖŞÜ]{1,3}\s?[0-9]{2,4}$/i.test(cleanPlate)) {
      Alert.alert("Plaka formatı hatalı", "Örnek plaka: 06 ABC 123");
      return;
    }

    try {
      setSaving(true);

      if (isGuestPreview) {
        const previewVehicle: PreviewVehicle = {
          brand: cleanBrand,
          model: cleanModel,
          modelYear: year,
          color: selectedColor.value,
          colorName: selectedColor.name,
          plate: cleanPlate,
        };

        await savePreviewVehicle(previewVehicle);

        if (isPreviewEditMode) {
          router.replace("/garaj");
        } else {
          router.replace("/");
        }

        return;
      }

      const now = new Date().toISOString();

      const vehicle: VehicleProfile = {
        id:
          existingVehicle?.id ??
          `vehicle_${Date.now()}_${Math.random().toString(36).slice(2, 9)}`,
        brand: cleanBrand,
        model: cleanModel,
        modelYear: year,
        color: selectedColor.value,
        colorName: selectedColor.name,
        plate: cleanPlate,
        currentKm: currentKm.trim() === "" ? undefined : km,
        createdAt: existingVehicle?.createdAt ?? now,
        updatedAt: now,
      };

      await saveVehicle(vehicle);
      router.back();
    } catch (error) {
      console.error("Araç kaydedilemedi:", error);
      Alert.alert(
        "Kayıt başarısız",
        "Araç bilgileri kaydedilemedi. Tekrar dene.",
      );
    } finally {
      setSaving(false);
    }
  };

  const selectedColorValue = selectedColor.value;

  return (
    <SafeAreaView style={styles.safeArea} edges={["top", "left", "right"]}>
      <KeyboardAvoidingView
        style={styles.flex}
        behavior={Platform.OS === "ios" ? "padding" : undefined}
      >
        <View
          style={[styles.content, { paddingHorizontal: horizontalPadding }]}
        >
          <View style={styles.topBar}>
            <Pressable
              onPress={() => router.back()}
              style={[
                styles.backButton,
                Platform.OS === "android" && styles.androidBackButton,
              ]}
            >
              <Text style={styles.backText}>‹ Geri</Text>
            </Pressable>

            {Platform.OS === "android" && (
              <Pressable
                onPress={handleSave}
                disabled={saving || loadingVehicle}
                style={[
                  styles.headerSaveButton,
                  (saving || loadingVehicle) && styles.disabled,
                ]}
              >
                {saving ? (
                  <ActivityIndicator color="#FFFFFF" size="small" />
                ) : (
                  <Text style={styles.headerSaveButtonText}>
                    {isPreviewMode ? "Başla" : "Kaydet"}
                  </Text>
                )}
              </Pressable>
            )}
          </View>

          <Text style={styles.eyebrow}>
            {isGuestPreview
              ? "ARABAM • MİSAFİR ÖN İZLEME"
              : "ARABAM • ARAÇ PROFİLİ"}
          </Text>

          <Text style={styles.title}>
            {isPreviewEditMode
              ? "Değişiklikleri Kaydet"
              : isPreviewMode
                ? "Ön İzlemeye Başla"
                : existingVehicle
                  ? "Değişiklikleri Kaydet"
                  : "Aracımı Kaydet"}
          </Text>

          <Text style={styles.subtitle}>
            {isPreviewEditMode
              ? "Misafir aracının bilgilerini güncelleyebilirsin."
              : isPreviewMode
                ? "Aracının bilgilerini girerek Arabam uygulamasını keşfetmeye başla."
                : "Araç bilgilerini girerek sana özel yönetim panelini oluştur."}
          </Text>

          <ScrollView
            style={styles.formScroll}
            contentContainerStyle={styles.formScrollContent}
            keyboardShouldPersistTaps="handled"
            showsVerticalScrollIndicator={true}
          >
            <View style={styles.formCard}>
              <Text style={styles.sectionTitle}>Araç Bilgileri</Text>

              <Field
                label="Marka"
                placeholder="Örn. Renault"
                value={brand}
                onChangeText={setBrand}
                colors={COLORS}
                styles={styles}
              />

              <Field
                label="Model"
                placeholder="Örn. Clio"
                value={model}
                onChangeText={setModel}
                colors={COLORS}
                styles={styles}
              />

              <Field
                label="Model Yılı"
                placeholder="Örn. 2022"
                value={modelYear}
                onChangeText={(value) =>
                  setModelYear(value.replace(/[^0-9]/g, "").slice(0, 4))
                }
                keyboardType="number-pad"
                maxLength={4}
                colors={COLORS}
                styles={styles}
              />

              <Field
                label="Plaka"
                placeholder="06 ABC 123"
                value={plate}
                onChangeText={setPlate}
                autoCapitalize="characters"
                maxLength={10}
                colors={COLORS}
                styles={styles}
              />

              {!isGuestPreview && (
                <Field
                  label="Araç Alındığındaki Kilometre"
                  placeholder="Örn. 125000"
                  value={currentKm}
                  onChangeText={(value) =>
                    setCurrentKm(value.replace(/[^0-9]/g, ""))
                  }
                  keyboardType="number-pad"
                  maxLength={7}
                  colors={COLORS}
                  styles={styles}
                />
              )}

              <Text style={styles.fieldLabel}>Araç Rengi</Text>
              <View style={styles.colorGrid}>
                {VEHICLE_COLORS.map((color) => {
                  const selected = selectedColor.name === color.name;
                  const colorValue = color.value;

                  return (
                    <Pressable
                      key={color.name}
                      onPress={() => setSelectedColor(color)}
                      style={styles.colorOption}
                    >
                      <View
                        style={[
                          styles.colorCircle,
                          { backgroundColor: colorValue },
                          selected && styles.selectedColor,
                        ]}
                      >
                        {selected && <Text style={styles.colorCheck}>✓</Text>}
                      </View>
                      <Text style={styles.colorName}>{color.name}</Text>
                    </Pressable>
                  );
                })}
              </View>

              <View style={styles.preview}>
                <Text style={styles.previewLabel}>ARAÇ RENGİ ÖNİZLEMESİ</Text>
                <View
                  style={[
                    styles.previewColor,
                    { backgroundColor: selectedColorValue },
                  ]}
                />
                <Text style={styles.previewText}>{selectedColor.name}</Text>
              </View>
            </View>

            <Text style={styles.footer}>
              Araç bilgilerini daha sonra güncelleyebilirsin.
            </Text>
          </ScrollView>

          {Platform.OS === "ios" && (
            <View style={styles.bottomActions}>
              <Pressable
                onPress={handleSave}
                disabled={saving || loadingVehicle}
                style={({ pressed }) => [
                  styles.saveButton,
                  pressed && styles.pressed,
                  saving && styles.disabled,
                ]}
              >
                {saving ? (
                  <ActivityIndicator color="#FFFFFF" />
                ) : (
                  <Text style={styles.saveButtonText}>
                    {isPreviewMode
                      ? "Ön İzlemeye Başla"
                      : existingVehicle
                        ? "Değişiklikleri Kaydet"
                        : "Aracımı Kaydet"}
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

type FieldProps = {
  label: string;
  placeholder: string;
  value: string;
  onChangeText: (value: string) => void;
  keyboardType?: "default" | "number-pad";
  autoCapitalize?: "none" | "sentences" | "words" | "characters";
  maxLength?: number;
  colors: ThemeColors;
  styles: ReturnType<typeof createStyles>;
};

function Field({
  label,
  placeholder,
  value,
  onChangeText,
  keyboardType = "default",
  autoCapitalize = "words",
  maxLength,
  colors,
  styles,
}: FieldProps) {
  return (
    <View style={styles.field}>
      <Text style={styles.fieldLabel}>{label}</Text>
      <TextInput
        style={styles.input}
        placeholder={placeholder}
        placeholderTextColor={colors.muted}
        value={value}
        onChangeText={onChangeText}
        keyboardType={keyboardType}
        autoCapitalize={autoCapitalize}
        maxLength={maxLength}
        selectionColor={colors.primary}
      />
    </View>
  );
}

const createStyles = (
  COLORS: ThemeColors,
  scaleFont: (value: number) => number = (value) => value,
  scaleSize: (value: number) => number = (value) => value,
) =>
  StyleSheet.create({
    flex: { flex: 1 },
    safeArea: {
      flex: 1,
      backgroundColor: COLORS.background,
    },
    content: {
      flex: 1,
      paddingTop: scaleSize(12),
      paddingBottom: scaleSize(8),
    },
    backButton: {
      alignSelf: "flex-start",
      paddingVertical: scaleSize(9),
      paddingRight: scaleSize(16),
      marginBottom: scaleSize(24),
    },
    topBar: {
      flexDirection: "row",
      alignItems: "center",
      justifyContent: "space-between",
    },

    androidBackButton: {
      marginBottom: 0,
    },

    headerSaveButton: {
      minWidth: scaleSize(82),
      height: scaleSize(42),
      paddingHorizontal: scaleSize(14),
      borderRadius: scaleSize(12),
      backgroundColor: COLORS.primary,
      alignItems: "center",
      justifyContent: "center",
    },

    headerSaveButtonText: {
      color: "#FFFFFF",
      fontFamily: "Oswald-Bold",
      fontSize: scaleFont(14),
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
      fontSize: scaleFont(29),
      marginTop: scaleSize(7),
    },
    subtitle: {
      color: COLORS.muted,
      fontFamily: "Oswald-Regular",
      fontSize: scaleFont(14),
      lineHeight: scaleSize(22),
      marginTop: scaleSize(5),
      marginBottom: scaleSize(23),
    },
    formCard: {
      backgroundColor: COLORS.surface,
      borderWidth: 1,
      borderColor: COLORS.border,
      borderRadius: scaleSize(20),
      padding: scaleSize(18),
    },
    sectionTitle: {
      color: COLORS.text,
      fontFamily: "Oswald-Bold",
      fontSize: scaleFont(21),
      marginBottom: scaleSize(17),
    },
    field: {
      marginBottom: scaleSize(17),
    },
    fieldLabel: {
      color: COLORS.text,
      fontFamily: "Oswald-Medium",
      fontSize: scaleFont(14),
      marginBottom: scaleSize(8),
    },
    input: {
      height: scaleSize(52),
      borderRadius: scaleSize(11),
      borderWidth: 1,
      borderColor: COLORS.border,
      backgroundColor: COLORS.background,
      color: COLORS.text,
      paddingHorizontal: scaleSize(14),
      fontFamily: "Oswald-Regular",
      fontSize: scaleFont(16),
    },
    colorGrid: {
      flexDirection: "row",
      flexWrap: "wrap",
      justifyContent: "space-between",
      rowGap: scaleSize(17),
      marginTop: scaleSize(7),
    },
    colorOption: {
      width: "20%",
      alignItems: "center",
      gap: scaleSize(7),
    },
    colorCircle: {
      width: scaleSize(35),
      height: scaleSize(35),
      borderRadius: scaleSize(18),
      alignItems: "center",
      justifyContent: "center",
      borderWidth: 2,
      borderColor: COLORS.border,
    },
    selectedColor: {
      borderColor: COLORS.primary,
      borderWidth: scaleSize(3),
    },
    colorCheck: {
      color: "#FFFFFF",
      fontFamily: "Oswald-Bold",
      fontSize: scaleFont(17),
      textShadowColor: "#000000",
      textShadowRadius: scaleSize(3),
    },
    colorName: {
      color: COLORS.muted,
      fontFamily: "Oswald-Regular",
      fontSize: scaleFont(11),
      textAlign: "center",
    },
    preview: {
      marginTop: scaleSize(24),
      padding: scaleSize(14),
      borderRadius: scaleSize(12),
      backgroundColor: COLORS.background,
      flexDirection: "row",
      alignItems: "center",
      gap: scaleSize(10),
      flexWrap: "wrap",
    },
    previewLabel: {
      width: "100%",
      color: COLORS.muted,
      fontFamily: "Oswald-Medium",
      fontSize: scaleFont(11),
      letterSpacing: scaleSize(0.7),
    },
    previewColor: {
      width: scaleSize(25),
      height: scaleSize(25),
      borderRadius: scaleSize(13),
      borderWidth: 1,
      borderColor: COLORS.border,
    },
    previewText: {
      color: COLORS.text,
      fontFamily: "Oswald-Medium",
      fontSize: scaleFont(14),
    },
    saveButton: {
      minHeight: scaleSize(53),
      borderRadius: scaleSize(12),
      backgroundColor: COLORS.primary,
      alignItems: "center",
      justifyContent: "center",
      marginTop: scaleSize(10),
    },
    saveButtonText: {
      color: "#FFFFFF",
      fontFamily: "Oswald-Bold",
      fontSize: scaleFont(17),
    },
    pressed: {
      opacity: 0.75,
    },
    disabled: {
      opacity: 0.6,
    },
    footer: {
      color: COLORS.muted,
      fontFamily: "Oswald-Regular",
      fontSize: scaleFont(12),
      textAlign: "center",
      marginTop: scaleSize(19),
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
      paddingBottom: Platform.OS === "android" ? scaleSize(65) : scaleSize(30),
    },
  });
