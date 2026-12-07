import { EXPENSE_CATEGORIES } from "@/constants/expense";
import { useAuth } from "@/context/AuthContext";
import { useTheme, type ThemeColors } from "@/context/ThemeContext";
import { useResponsiveLayout } from "@/hooks/useResponsiveLayout";
import {
  getExpenseRecords,
  saveExpenseRecord,
} from "@/services/expenseStorage";
import { getActiveVehicle } from "@/services/vehicleStorage";
import { ExpenseCategory, ExpenseRecord } from "@/types/expense";
import DateTimePicker, {
  DateTimePickerAndroid,
} from "@react-native-community/datetimepicker";
import { useLocalSearchParams, useRouter } from "expo-router";
import { useEffect, useState } from "react";
import {
  Alert,
  KeyboardAvoidingView,
  Platform,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  TouchableOpacity,
  View,
} from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";

const SUCCESS = "#45D483";

const formatDate = (date: Date) => {
  const day = String(date.getDate()).padStart(2, "0");
  const month = String(date.getMonth() + 1).padStart(2, "0");
  const year = date.getFullYear();
  return `${day}.${month}.${year}`;
};

const parsePrice = (value: string) => {
  const normalized = value.trim().replace(/\./g, "").replace(",", ".");
  const parsed = Number(normalized);
  return Number.isFinite(parsed) ? parsed : 0;
};

const formatCurrency = (value: number) =>
  `${value.toLocaleString("tr-TR", {
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  })} ₺`;

export default function ExpenseAddScreen() {
  const router = useRouter();

  const { isAuthenticated, isLoading: authLoading } = useAuth();

  const { colors: COLORS, theme } = useTheme();
  const { scaleFont, scaleSize, horizontalPadding } = useResponsiveLayout();
  const styles = createStyles(COLORS, scaleFont, scaleSize);

  const { id } = useLocalSearchParams<{ id?: string }>();

  const isEditMode = Boolean(id);

  const [existingRecord, setExistingRecord] = useState<ExpenseRecord | null>(
    null,
  );
  const [loadingRecord, setLoadingRecord] = useState(isEditMode);

  const [title, setTitle] = useState("");
  const [category, setCategory] = useState<ExpenseCategory>("other");
  const [purchaseDate, setPurchaseDate] = useState(new Date());
  const [purchaseKm, setPurchaseKm] = useState("");
  const [price, setPrice] = useState("");
  const [laborPrice, setLaborPrice] = useState("");
  const [notes, setNotes] = useState("");
  const [showDatePicker, setShowDatePicker] = useState(false);
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    if (authLoading) return;

    if (!isAuthenticated) {
      setLoadingRecord(false);

      Alert.alert(
        "Ücretsiz Arabam Hesabı",
        "Masraf kaydı eklemek veya düzenlemek için ücretsiz Arabam hesabı oluşturmalı ve e-posta adresinizi doğrulamalısınız.",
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

    if (!id) return;

    let active = true;

    const loadRecord = async () => {
      try {
        const vehicle = await getActiveVehicle();

        if (!vehicle) {
          Alert.alert("Araç bulunamadı", "Aktif araç bilgisi alınamadı.");
          router.back();
          return;
        }

        const records = await getExpenseRecords(vehicle.id);
        const record = records.find((item) => item.id === id);

        if (!record) {
          Alert.alert(
            "Kayıt bulunamadı",
            "Düzenlenecek masraf kaydı bulunamadı.",
            [
              {
                text: "Tamam",
                onPress: () => router.back(),
              },
            ],
          );
          return;
        }

        if (!active) return;

        setExistingRecord(record);
        setTitle(record.sellerName || record.title);
        setCategory(record.category);
        setPurchaseDate(new Date(record.purchaseDate));
        setPurchaseKm(
          record.purchaseKm !== null ? String(record.purchaseKm) : "",
        );
        setPrice(String(record.price).replace(".", ","));
        setLaborPrice(
          record.laborPrice !== null
            ? String(record.laborPrice).replace(".", ",")
            : "",
        );
        setNotes(record.notes || (record.sellerName ? record.title : ""));
      } catch {
        Alert.alert("Hata", "Masraf kaydı yüklenemedi.");
        router.back();
      } finally {
        if (active) setLoadingRecord(false);
      }
    };

    loadRecord();

    return () => {
      active = false;
    };
  }, [id, router, authLoading, isAuthenticated]);

  const totalPrice = parsePrice(price) + parsePrice(laborPrice);

  const handleSave = async () => {
    if (authLoading || !isAuthenticated) {
      Alert.alert(
        "Ücretsiz Arabam Hesabı",
        "Masraf kaydetmek için doğrulanmış Arabam hesabı gereklidir.",
      );
      return;
    }

    if (loadingRecord) return;

    if (isEditMode && !existingRecord) {
      Alert.alert("Hata", "Düzenlenecek kayıt yüklenemedi.");
      return;
    }

    if (!title.trim()) {
      Alert.alert("Eksik bilgi", "Lütfen satıcı / firma adını gir.");
      return;
    }

    const parsedPrice = price.trim() ? parsePrice(price) : 0;
    const parsedLaborPrice = laborPrice.trim() ? parsePrice(laborPrice) : 0;

    if (parsedPrice < 0 || parsedLaborPrice < 0) {
      Alert.alert("Hatalı tutar", "Fiyatlar negatif olamaz.");
      return;
    }

    if (parsedPrice === 0 && parsedLaborPrice === 0) {
      Alert.alert(
        "Eksik bilgi",
        "Ürün / parça fiyatı veya montaj / işçilik ücretinden en az birini gir.",
      );
      return;
    }

    const km = purchaseKm.trim() ? Number(purchaseKm) : null;

    if (km !== null && (!Number.isFinite(km) || km < 0)) {
      Alert.alert("Hatalı kilometre", "Lütfen geçerli bir kilometre gir.");
      return;
    }

    try {
      setSaving(true);

      const vehicle = await getActiveVehicle();

      if (!vehicle) {
        Alert.alert("Araç bulunamadı", "Önce garajına bir araç eklemelisin.");
        return;
      }

      const now = new Date().toISOString();

      const record: ExpenseRecord = {
        id: existingRecord?.id ?? `${Date.now()}`,
        vehicleId: existingRecord?.vehicleId ?? vehicle.id,
        title: title.trim(),
        category,
        sellerName: "",
        purchaseDate: purchaseDate.toISOString(),
        purchaseKm: km,
        price: parsedPrice,
        laborPrice: laborPrice.trim() ? parsedLaborPrice : null,
        notes: notes.trim(),
        createdAt: existingRecord?.createdAt ?? now,
        updatedAt: now,
      };

      await saveExpenseRecord(record);

      Alert.alert(
        "Başarılı",
        isEditMode ? "Masraf kaydı güncellendi." : "Masraf kaydı eklendi.",
        [
          {
            text: "Tamam",
            onPress: () => router.back(),
          },
        ],
      );
    } catch {
      Alert.alert("Hata", "Masraf kaydedilemedi. Tekrar deneyebilirsin.");
    } finally {
      setSaving(false);
    }
  };

  const openDatePicker = () => {
    if (Platform.OS === "android") {
      DateTimePickerAndroid.open({
        value: purchaseDate,
        mode: "date",
        display: "default",
        design: "material",
        maximumDate: new Date(),
        onValueChange: (_, selectedDate) => {
          if (selectedDate) {
            setPurchaseDate(selectedDate);
          }
        },
      });
    } else {
      setShowDatePicker(true);
    }
  };

  return (
    <SafeAreaView style={styles.safeArea} edges={["top"]}>
      <KeyboardAvoidingView
        style={styles.flex}
        behavior={Platform.OS === "ios" ? "padding" : undefined}
      >
        <View style={styles.header}>
          <TouchableOpacity
            style={styles.backButton}
            onPress={() => router.back()}
          >
            <Text style={styles.backText}>‹</Text>
          </TouchableOpacity>

          <View style={styles.headerTextContainer}>
            <Text style={styles.headerTitle}>
              {isEditMode ? "Masraf Düzenle" : "Masraf Ekle"}
            </Text>
            <Text style={styles.headerSubtitle}>
              {isEditMode
                ? "Masraf bilgilerini güncelle"
                : "Aracına aldığın ürün ve parçaları kaydet"}
            </Text>
          </View>

          {Platform.OS === "android" && (
            <TouchableOpacity
              style={[
                styles.headerSaveButton,
                saving && styles.saveButtonDisabled,
              ]}
              onPress={handleSave}
              disabled={saving || loadingRecord}
              activeOpacity={0.8}
            >
              <Text style={styles.headerSaveButtonText}>
                {saving ? "..." : "Kaydet"}
              </Text>
            </TouchableOpacity>
          )}
        </View>

        <ScrollView
          contentContainerStyle={[
            styles.container,
            { paddingHorizontal: horizontalPadding },
          ]}
          keyboardShouldPersistTaps="handled"
          showsVerticalScrollIndicator={false}
        >
          {loadingRecord ? (
            <View style={styles.loadingContainer}>
              <Text style={styles.loadingText}>Masraf kaydı yükleniyor...</Text>
            </View>
          ) : (
            <>
              <View style={styles.section}>
                <Text style={styles.sectionTitle}>Firma Bilgileri</Text>

                <Text style={styles.label}>Satıcı / Firma *</Text>
                <TextInput
                  style={styles.input}
                  placeholder="Örn. Acısu Oto Lastik"
                  placeholderTextColor={COLORS.muted}
                  value={title}
                  onChangeText={setTitle}
                />

                <Text style={styles.label}>Kategori</Text>
                <View style={styles.categoryGrid}>
                  {EXPENSE_CATEGORIES.map((item) => {
                    const selected = category === item.value;

                    return (
                      <TouchableOpacity
                        key={item.value}
                        style={[
                          styles.categoryItem,
                          selected && styles.categoryItemSelected,
                        ]}
                        onPress={() => setCategory(item.value)}
                        activeOpacity={0.8}
                      >
                        <Text style={styles.categoryIcon}>{item.icon}</Text>
                        <Text
                          style={[
                            styles.categoryText,
                            selected && styles.categoryTextSelected,
                          ]}
                        >
                          {item.label}
                        </Text>
                      </TouchableOpacity>
                    );
                  })}
                </View>
              </View>

              <View style={styles.section}>
                <Text style={styles.sectionTitle}>Alış Bilgileri</Text>

                <Text style={styles.label}>Alış Tarihi</Text>

                {Platform.OS === "ios" ? (
                  <DateTimePicker
                    value={purchaseDate}
                    mode="date"
                    display="compact"
                    locale="tr-TR"
                    themeVariant={theme === "dark" ? "dark" : "light"}
                    maximumDate={new Date()}
                    onValueChange={(_, selectedDate) => {
                      if (selectedDate) {
                        setPurchaseDate(selectedDate);
                      }
                    }}
                  />
                ) : (
                  <TouchableOpacity
                    style={styles.input}
                    onPress={openDatePicker}
                  >
                    <Text style={styles.inputValue}>
                      {formatDate(purchaseDate)}
                    </Text>
                  </TouchableOpacity>
                )}

                <Text style={styles.label}>Alış Kilometresi</Text>
                <TextInput
                  style={styles.input}
                  placeholder="Örn. 125000"
                  placeholderTextColor={COLORS.muted}
                  value={purchaseKm}
                  onChangeText={setPurchaseKm}
                  keyboardType="numeric"
                />
              </View>

              <View style={styles.section}>
                <Text style={styles.sectionTitle}>Fiyat Bilgileri</Text>

                <Text style={styles.label}>Ürün / Parça Fiyatı (₺)</Text>
                <TextInput
                  style={styles.input}
                  placeholder="0,00"
                  placeholderTextColor={COLORS.muted}
                  value={price}
                  onChangeText={setPrice}
                  keyboardType="decimal-pad"
                />

                <Text style={styles.label}>Montaj / İşçilik (₺)</Text>
                <TextInput
                  style={styles.input}
                  placeholder="İsteğe bağlı"
                  placeholderTextColor={COLORS.muted}
                  value={laborPrice}
                  onChangeText={setLaborPrice}
                  keyboardType="decimal-pad"
                />

                <View style={styles.totalContainer}>
                  <Text style={styles.totalLabel}>Genel Toplam</Text>
                  <Text style={styles.totalValue}>
                    {formatCurrency(totalPrice)}
                  </Text>
                </View>
              </View>

              <View style={styles.section}>
                <Text style={styles.sectionTitle}>Açıklama</Text>
                <TextInput
                  style={[styles.input, styles.notesInput]}
                  placeholder="Eklemek istediğin bilgiler..."
                  placeholderTextColor={COLORS.muted}
                  value={notes}
                  onChangeText={setNotes}
                  multiline
                  textAlignVertical="top"
                />
              </View>

              {Platform.OS === "ios" && (
                <TouchableOpacity
                  style={[
                    styles.saveButton,
                    saving && styles.saveButtonDisabled,
                  ]}
                  onPress={handleSave}
                  disabled={saving}
                  activeOpacity={0.8}
                >
                  <Text style={styles.saveButtonText}>
                    {saving
                      ? "Kaydediliyor..."
                      : isEditMode
                        ? "Değişiklikleri Kaydet"
                        : "Masrafı Kaydet"}
                  </Text>
                </TouchableOpacity>
              )}
            </>
          )}
        </ScrollView>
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
    safeArea: {
      flex: 1,
      backgroundColor: COLORS.background,
    },
    flex: {
      flex: 1,
    },
    container: {
      paddingTop: scaleSize(20),
      paddingBottom: scaleSize(70),
    },
    header: {
      flexDirection: "row",
      alignItems: "center",
      marginBottom: scaleSize(24),
      paddingHorizontal: scaleSize(26),
    },
    backButton: {
      width: scaleSize(42),
      height: scaleSize(42),
      borderRadius: scaleSize(13),
      backgroundColor: COLORS.surface,
      alignItems: "center",
      justifyContent: "center",
      marginRight: scaleSize(14),
      borderWidth: 1,
      borderColor: COLORS.border,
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
    backText: {
      color: COLORS.text,
      fontSize: scaleFont(32),
      lineHeight: scaleSize(36),
      marginTop: scaleSize(-4),
    },
    headerTextContainer: {
      flex: 1,
    },
    headerTitle: {
      color: COLORS.text,
      fontSize: scaleFont(23),
      fontWeight: "800",
    },
    headerSubtitle: {
      color: COLORS.muted,
      fontSize: scaleFont(12),
      marginTop: scaleSize(4),
    },
    section: {
      backgroundColor: COLORS.surface,
      borderRadius: scaleSize(18),
      padding: scaleSize(16),
      marginBottom: scaleSize(16),
      borderWidth: 1,
      borderColor: COLORS.border,
    },
    sectionTitle: {
      color: COLORS.text,
      fontSize: scaleFont(16),
      fontWeight: "800",
      marginBottom: scaleSize(16),
    },
    label: {
      color: COLORS.muted,
      fontSize: scaleFont(13),
      fontWeight: "600",
      marginBottom: scaleSize(8),
      marginTop: scaleSize(12),
    },
    input: {
      minHeight: scaleSize(48),
      backgroundColor: COLORS.surfaceLight,
      borderWidth: 1,
      borderColor: COLORS.border,
      borderRadius: scaleSize(12),
      paddingHorizontal: scaleSize(14),
      justifyContent: "center",
      color: COLORS.text,
      fontSize: scaleFont(14),
    },
    inputValue: {
      color: COLORS.text,
      fontSize: scaleFont(14),
    },
    categoryGrid: {
      flexDirection: "row",
      flexWrap: "wrap",
      gap: scaleSize(8),
    },
    categoryItem: {
      width: "48%",
      minHeight: scaleSize(58),
      flexDirection: "row",
      alignItems: "center",
      paddingHorizontal: scaleSize(10),
      borderRadius: scaleSize(11),
      backgroundColor: COLORS.surfaceLight,
      borderWidth: 1,
      borderColor: COLORS.border,
      gap: scaleSize(8),
    },
    categoryItemSelected: {
      borderColor: COLORS.primary,
      backgroundColor: COLORS.surfaceLight,
    },
    categoryIcon: {
      fontSize: scaleFont(19),
    },
    categoryText: {
      flex: 1,
      color: COLORS.muted,
      fontSize: scaleFont(12),
      fontWeight: "600",
    },
    categoryTextSelected: {
      color: COLORS.text,
    },
    totalContainer: {
      marginTop: scaleSize(18),
      padding: scaleSize(16),
      borderRadius: scaleSize(13),
      backgroundColor: COLORS.surfaceLight,
      borderWidth: 1,
      borderColor: COLORS.primary,
      flexDirection: "row",
      alignItems: "center",
      justifyContent: "space-between",
    },
    totalLabel: {
      color: COLORS.text,
      fontSize: scaleFont(14),
      fontWeight: "700",
    },
    totalValue: {
      color: SUCCESS,
      fontSize: scaleFont(20),
      fontWeight: "800",
    },
    notesInput: {
      minHeight: scaleSize(100),
      paddingTop: scaleSize(14),
    },
    loadingContainer: {
      padding: scaleSize(30),
      alignItems: "center",
    },
    loadingText: {
      color: COLORS.muted,
      fontSize: scaleFont(14),
    },
    saveButton: {
      minHeight: scaleSize(54),
      backgroundColor: COLORS.primary,
      borderRadius: scaleSize(14),
      alignItems: "center",
      justifyContent: "center",
      marginTop: scaleSize(4),
    },
    saveButtonDisabled: {
      opacity: 0.6,
    },
    saveButtonText: {
      color: COLORS.text,
      fontSize: scaleFont(16),
      fontWeight: "800",
    },
  });
