import { EXPENSE_CATEGORIES } from "@/constants/expense";
import { useAuth } from "@/context/AuthContext";
import { useTheme, type ThemeColors } from "@/context/ThemeContext";
import { useResponsiveLayout } from "@/hooks/useResponsiveLayout";
import {
  deleteExpenseRecord,
  getExpenseRecords,
} from "@/services/expenseStorage";
import { getActiveVehicle } from "@/services/vehicleStorage";
import { ExpenseRecord } from "@/types/expense";
import type { VehicleProfile } from "@/types/vehicle";
import * as Print from "expo-print";
import { useFocusEffect, useRouter } from "expo-router";
import * as Sharing from "expo-sharing";
import { useCallback, useState } from "react";
import {
  ActivityIndicator,
  Alert,
  RefreshControl,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  TouchableOpacity,
  View,
} from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";

const SUCCESS = "#45D483";
const DANGER = "#FF5B5B";

const formatDate = (value: string) => {
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return "-";

  return date.toLocaleDateString("tr-TR", {
    day: "2-digit",
    month: "2-digit",
    year: "numeric",
  });
};

const formatCurrency = (value: number) =>
  `${value.toLocaleString("tr-TR", {
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  })} ₺`;

const escapeHtml = (value: string) =>
  value
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&#39;");

export default function ExpenseHistoryScreen() {
  const router = useRouter();

  const { isAuthenticated, isLoading: authLoading } = useAuth();

  const { colors: COLORS, theme } = useTheme();
  const { scaleFont, scaleSize, horizontalPadding } = useResponsiveLayout();
  const styles = createStyles(COLORS, scaleFont, scaleSize);

  const [records, setRecords] = useState<ExpenseRecord[]>([]);
  const [vehicle, setVehicle] = useState<VehicleProfile | null>(null);
  const [pdfLoading, setPdfLoading] = useState(false);
  const [vehicleId, setVehicleId] = useState<string | null>(null);
  const [selectedCategory, setSelectedCategory] = useState<string>("all");
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [searchQuery, setSearchQuery] = useState("");

  const loadRecords = useCallback(async () => {
    if (authLoading) return;

    if (!isAuthenticated) {
      setVehicleId(null);
      setVehicle(null);
      setRecords([]);
      setLoading(false);
      setRefreshing(false);

      Alert.alert(
        "Ücretsiz Arabam Hesabı",
        "Masraf geçmişini görüntülemek için ücretsiz Arabam hesabı oluşturmalı ve e-posta adresinizi doğrulamalısınız.",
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
      const vehicle = await getActiveVehicle();

      if (!vehicle) {
        setVehicleId(null);
        setVehicle(null);
        setRecords([]);
        return;
      }

      setVehicleId(vehicle.id);
      setVehicle(vehicle);
      const data = await getExpenseRecords(vehicle.id);

      data.sort(
        (a, b) =>
          new Date(b.purchaseDate).getTime() -
          new Date(a.purchaseDate).getTime(),
      );

      setRecords(data);
    } catch {
      Alert.alert("Hata", "Masraf kayıtları yüklenemedi.");
    } finally {
      setLoading(false);
      setRefreshing(false);
    }
  }, [authLoading, isAuthenticated, router]);

  useFocusEffect(
    useCallback(() => {
      setLoading(true);
      loadRecords();
    }, [loadRecords]),
  );

  const filteredRecords = records.filter((record) => {
    const matchesCategory =
      selectedCategory === "all" || record.category === selectedCategory;

    const query = searchQuery.trim().toLocaleLowerCase("tr-TR");

    const categoryLabel =
      EXPENSE_CATEGORIES.find((item) => item.value === record.category)
        ?.label ?? "Diğer";

    const searchableText = [
      record.title,
      record.notes ?? "",
      categoryLabel,
      record.purchaseKm?.toString() ?? "",
    ]
      .join(" ")
      .toLocaleLowerCase("tr-TR");

    return matchesCategory && searchableText.includes(query);
  });

  const totalExpense = records.reduce(
    (sum, record) => sum + record.price + (record.laborPrice ?? 0),
    0,
  );

  const handleDelete = (record: ExpenseRecord) => {
    if (authLoading || !isAuthenticated) {
      Alert.alert(
        "Ücretsiz Arabam Hesabı",
        "Masraf kaydını silmek için doğrulanmış Arabam hesabı gereklidir.",
      );
      return;
    }

    Alert.alert(
      "Masraf Kaydını Sil",
      `"${record.title}" kaydını silmek istediğine emin misin?`,
      [
        { text: "Vazgeç", style: "cancel" },
        {
          text: "Sil",
          style: "destructive",
          onPress: async () => {
            if (!vehicleId) return;

            try {
              await deleteExpenseRecord(vehicleId, record.id);
              setRecords((current) =>
                current.filter((item) => item.id !== record.id),
              );
            } catch {
              Alert.alert("Hata", "Kayıt silinemedi.");
            }
          },
        },
      ],
    );
  };

  const onRefresh = () => {
    setRefreshing(true);
    loadRecords();
  };

  const handleCreatePdf = async () => {
    if (authLoading || !isAuthenticated) {
      Alert.alert(
        "Ücretsiz Arabam Hesabı",
        "Masraf PDF raporu oluşturmak için doğrulanmış Arabam hesabı gereklidir.",
      );
      return;
    }

    if (!vehicle || filteredRecords.length === 0 || pdfLoading) return;

    try {
      setPdfLoading(true);

      const formatPdfCurrency = (value: number) =>
        `${value.toLocaleString("tr-TR", {
          minimumFractionDigits: 2,
          maximumFractionDigits: 2,
        })} TL`;

      const reportDate = new Date().toLocaleDateString("tr-TR", {
        day: "2-digit",
        month: "long",
        year: "numeric",
      });

      const selectedCategoryLabel =
        selectedCategory === "all"
          ? "Tüm Kategoriler"
          : (EXPENSE_CATEGORIES.find((item) => item.value === selectedCategory)
              ?.label ?? "Masraflar");

      const pdfTotal = filteredRecords.reduce(
        (sum, record) => sum + record.price + (record.laborPrice ?? 0),
        0,
      );

      const recordRows = filteredRecords
        .map((record) => {
          const category = EXPENSE_CATEGORIES.find(
            (item) => item.value === record.category,
          );

          const total = record.price + (record.laborPrice ?? 0);

          return `
          <tr>
  <td class="product">${escapeHtml(record.title)}</td>
  <td>${escapeHtml(category?.label ?? "Diğer")}</td>
  <td class="center">${escapeHtml(formatDate(record.purchaseDate))}</td>
  <td class="center">
    ${
      record.purchaseKm != null
        ? `${record.purchaseKm.toLocaleString("tr-TR")} KM`
        : "—"
    }
  </td>
  <td class="money">${formatPdfCurrency(record.price)}</td>
  <td class="money">
    ${formatPdfCurrency(record.laborPrice ?? 0)}
  </td>
  <td class="money total">${formatPdfCurrency(total)}</td>
</tr>
        `;
        })
        .join("");

      const html = `
      <!DOCTYPE html>
      <html lang="tr">
      <head>
        <meta charset="UTF-8" />
        <meta name="viewport" content="width=device-width, initial-scale=1.0" />

        <style>
          @page {
            size: A4 landscape;
            margin: 10mm;
          }

          * {
            box-sizing: border-box;
          }

          body {
            font-family: Arial, Helvetica, sans-serif;
            color: #172B43;
            margin: 0;
            padding: 0;
            font-size: 9px;
          }

          .header {
            margin-bottom: 12px;
            padding-bottom: 9px;
            border-bottom: 2px solid #168BFF;
          }

          h1 {
            font-size: 19px;
            margin: 0 0 8px;
            color: #172B43;
          }

          .vehicle {
            font-size: 10px;
            color: #52677F;
            margin-top: 4px;
          }

          .summary {
            display: flex;
            justify-content: space-between;
            gap: 15px;
            margin: 12px 0 17px;
            padding: 10px 12px;
            background: #EEF5FC;
            border: 1px solid #DCE5EF;
          }

          .summary-item {
            flex: 1;
          }

          .summary-label {
            display: block;
            color: #718096;
            font-size: 9px;
            margin-bottom: 5px;
          }

          .summary-value {
            display: block;
            color: #172B43;
            font-size: 13px;
            font-weight: bold;
          }

          table {
            width: 100%;
            border-collapse: collapse;
            table-layout: fixed;
            font-size: 8px;
          }

          thead {
            display: table-header-group;
          }

          tr {
            page-break-inside: avoid;
            break-inside: avoid;
          }

          th {
            background: #E8F0F8;
            color: #172B43;
            font-weight: bold;
            text-align: left;
            padding: 7px 5px;
            border: 1px solid #BFCFE0;
          }

          td {
            padding: 6px 5px;
            border: 1px solid #DCE5EF;
            vertical-align: top;
            line-height: 1.4;
            overflow-wrap: anywhere;
            word-wrap: break-word;
          }

          tbody tr:nth-child(even) {
            background: #F7FAFD;
          }

          .product {
            font-weight: bold;
            color: #172B43;
          }

          .center {
            text-align: center;
            white-space: nowrap;
          }

          .money {
            text-align: right;
            white-space: nowrap;
          }

          .total {
            color: #16845A;
            font-weight: bold;
          }

          .footer {
            margin-top: 12px;
            padding-top: 7px;
            border-top: 1px solid #DCE5EF;
            text-align: center;
            color: #718096;
            font-size: 8px;
          }
        </style>
      </head>

      <body>
        <div class="header">
          <h1>ARAÇ MASRAF GEÇMİŞİ</h1>
          <div class="vehicle">
            ${escapeHtml(`${vehicle.brand} ${vehicle.model}`)}
            • ${escapeHtml(String(vehicle.modelYear))}
            • ${escapeHtml(vehicle.plate)}
          </div>
        </div>

        <div class="summary">
          <div class="summary-item">
            <span class="summary-label">Toplam Masraf</span>
            <span class="summary-value">
              ${escapeHtml(formatPdfCurrency(pdfTotal))}
            </span>
          </div>

          <div class="summary-item">
            <span class="summary-label">Kayıt Sayısı</span>
            <span class="summary-value">${filteredRecords.length} Adet</span>
          </div>

          <div class="summary-item">
            <span class="summary-label">Kategori</span>
            <span class="summary-value">
              ${escapeHtml(selectedCategoryLabel)}
            </span>
          </div>

          <div class="summary-item">
            <span class="summary-label">Rapor Tarihi</span>
            <span class="summary-value">${escapeHtml(reportDate)}</span>
          </div>
        </div>

        <table>
          <colgroup>
  <col style="width: 19%;" />
  <col style="width: 13%;" />
  <col style="width: 11%;" />
  <col style="width: 10%;" />
  <col style="width: 14%;" />
  <col style="width: 14%;" />
  <col style="width: 19%;" />
</colgroup>

          <thead>
            <tr>
              <th>Satıcı / Firma</th>
<th>Kategori</th>
<th>Alış Tarihi</th>
<th>KM</th>
<th>Parça Fiyatı</th>
<th>İşçilik</th>
<th>Genel Toplam</th>
            </tr>
          </thead>

          <tbody>
            ${recordRows}
          </tbody>
        </table>

        <div class="footer">
          Arabam • Araç Masraf Geçmişi Raporu
        </div>
      </body>
      </html>
    `;

      const file = await Print.printToFileAsync({
        html,
        base64: false,
      });

      const canShare = await Sharing.isAvailableAsync();

      if (!canShare) {
        Alert.alert(
          "PDF oluşturuldu",
          "PDF hazırlandı ancak bu cihazda paylaşım özelliği kullanılamıyor.",
        );
        return;
      }

      await Sharing.shareAsync(file.uri, {
        mimeType: "application/pdf",
        dialogTitle: "Masraf PDF Raporu",
        UTI: "com.adobe.pdf",
      });
    } catch (error) {
      console.error("Masraf PDF oluşturulamadı:", error);
      Alert.alert("Hata", "Masraf PDF raporu oluşturulurken bir sorun oluştu.");
    } finally {
      setPdfLoading(false);
    }
  };

  return (
    <SafeAreaView style={styles.safeArea} edges={["top"]}>
      <View style={[styles.header, { paddingHorizontal: horizontalPadding }]}>
        <TouchableOpacity
          style={styles.backButton}
          onPress={() => router.back()}
        >
          <Text style={styles.backText}>‹</Text>
        </TouchableOpacity>

        <View style={styles.headerTextContainer}>
          <Text style={styles.headerTitle}>Masraf Geçmişi</Text>
          <Text style={styles.headerSubtitle}>
            Araç bakım, parça ve servis masrafların
          </Text>
        </View>

        {filteredRecords.length > 0 && (
          <TouchableOpacity
            style={styles.pdfButton}
            onPress={handleCreatePdf}
            disabled={pdfLoading}
          >
            {pdfLoading ? (
              <ActivityIndicator color={COLORS.text} size="small" />
            ) : (
              <Text style={styles.pdfButtonText}>↗</Text>
            )}
          </TouchableOpacity>
        )}

        <TouchableOpacity
          style={styles.addButton}
          onPress={() => router.push("/masraflar/ekle")}
        >
          <Text style={styles.addButtonText}>+</Text>
        </TouchableOpacity>
      </View>

      <ScrollView
        contentContainerStyle={[
          styles.container,
          { paddingHorizontal: horizontalPadding },
        ]}
        showsVerticalScrollIndicator={false}
        refreshControl={
          <RefreshControl
            refreshing={refreshing}
            onRefresh={onRefresh}
            tintColor={COLORS.primary}
          />
        }
      >
        <View style={styles.summaryCard}>
          <Text style={styles.summaryLabel}>Toplam Masraf</Text>
          <Text style={styles.summaryValue}>
            {formatCurrency(totalExpense)}
          </Text>
          <Text style={styles.summaryDescription}>{records.length} kayıt</Text>
        </View>

        <View style={styles.searchContainer}>
          <TextInput
            style={styles.searchInput}
            placeholder="Firma, kategori, açıklama veya KM ara..."
            placeholderTextColor={COLORS.muted}
            value={searchQuery}
            onChangeText={setSearchQuery}
            autoCorrect={false}
            returnKeyType="search"
            clearButtonMode="while-editing"
          />
        </View>

        <Text style={styles.sectionTitle}>Kategoriler</Text>

        <ScrollView
          horizontal
          showsHorizontalScrollIndicator={false}
          contentContainerStyle={styles.filterContainer}
        >
          <TouchableOpacity
            style={[
              styles.filterButton,
              selectedCategory === "all" && styles.filterButtonSelected,
            ]}
            onPress={() => setSelectedCategory("all")}
          >
            <Text
              style={[
                styles.filterText,
                selectedCategory === "all" && styles.filterTextSelected,
              ]}
            >
              Tümü
            </Text>
          </TouchableOpacity>

          {EXPENSE_CATEGORIES.map((item) => {
            const selected = selectedCategory === item.value;

            return (
              <TouchableOpacity
                key={item.value}
                style={[
                  styles.filterButton,
                  selected && styles.filterButtonSelected,
                ]}
                onPress={() => setSelectedCategory(item.value)}
              >
                <Text
                  style={[
                    styles.filterText,
                    selected && styles.filterTextSelected,
                  ]}
                >
                  {item.icon} {item.label}
                </Text>
              </TouchableOpacity>
            );
          })}
        </ScrollView>

        <View style={styles.listHeader}>
          <Text style={styles.sectionTitle}>Kayıtlar</Text>
          <Text style={styles.recordCount}>{filteredRecords.length} kayıt</Text>
        </View>

        {loading ? (
          <Text style={styles.emptyText}>Kayıtlar yükleniyor...</Text>
        ) : filteredRecords.length === 0 ? (
          <View style={styles.emptyContainer}>
            <Text style={styles.emptyIcon}>🧾</Text>
            <Text style={styles.emptyTitle}>Henüz masraf kaydı yok</Text>
            <Text style={styles.emptyText}>
              Aracına aldığın ürün ve parçaları buradan takip edebilirsin.
            </Text>

            <TouchableOpacity
              style={styles.emptyButton}
              onPress={() => router.push("/masraflar/ekle")}
            >
              <Text style={styles.emptyButtonText}>İlk Masrafı Ekle</Text>
            </TouchableOpacity>
          </View>
        ) : (
          filteredRecords.map((record) => {
            const category = EXPENSE_CATEGORIES.find(
              (item) => item.value === record.category,
            );

            const total = record.price + (record.laborPrice ?? 0);

            return (
              <View key={record.id} style={styles.recordCard}>
                <View style={styles.recordTop}>
                  <View style={styles.recordIcon}>
                    <Text style={styles.recordIconText}>
                      {category?.icon ?? "📦"}
                    </Text>
                  </View>

                  <View style={styles.recordInfo}>
                    <Text style={styles.recordTitle}>{record.title}</Text>
                    <Text style={styles.recordCategory}>
                      {category?.label ?? "Diğer"}
                    </Text>
                  </View>

                  <Text style={styles.recordPrice}>
                    {formatCurrency(total)}
                  </Text>
                </View>

                <View style={styles.recordDivider} />

                <View style={styles.recordDetails}>
                  <View style={styles.detailItem}>
                    <Text style={styles.detailLabel}>Alış Tarihi</Text>
                    <Text style={styles.detailValue}>
                      {formatDate(record.purchaseDate)}
                    </Text>
                  </View>

                  {record.purchaseKm !== null && (
                    <View style={styles.detailItem}>
                      <Text style={styles.detailLabel}>Kilometre</Text>
                      <Text style={styles.detailValue}>
                        {record.purchaseKm.toLocaleString("tr-TR")} KM
                      </Text>
                    </View>
                  )}
                </View>

                <View style={styles.priceDetails}>
                  <View style={styles.priceDetailRow}>
                    <Text style={styles.priceDetailLabel}>Parça Fiyatı</Text>
                    <Text style={styles.priceDetailValue}>
                      {formatCurrency(record.price)}
                    </Text>
                  </View>

                  <View style={styles.priceDetailRow}>
                    <Text style={styles.priceDetailLabel}>
                      Montaj / İşçilik
                    </Text>
                    <Text style={styles.priceDetailValue}>
                      {record.laborPrice !== null
                        ? formatCurrency(record.laborPrice)
                        : formatCurrency(0)}
                    </Text>
                  </View>
                </View>

                {!!record.notes && (
                  <Text style={styles.notesText}>{record.notes}</Text>
                )}

                <View style={styles.actionButtons}>
                  <TouchableOpacity
                    style={styles.editButton}
                    onPress={() =>
                      router.push({
                        pathname: "/masraflar/ekle",
                        params: { id: record.id },
                      })
                    }
                  >
                    <Text style={styles.editButtonText}>Düzenle</Text>
                  </TouchableOpacity>

                  <TouchableOpacity
                    style={styles.deleteButton}
                    onPress={() => handleDelete(record)}
                  >
                    <Text style={styles.deleteButtonText}>Kaydı Sil</Text>
                  </TouchableOpacity>
                </View>
              </View>
            );
          })
        )}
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
    safeArea: {
      flex: 1,
      backgroundColor: COLORS.background,
    },
    header: {
      flexDirection: "row",
      alignItems: "center",
      paddingTop: scaleSize(10),
      paddingBottom: scaleSize(16),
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
      fontSize: scaleFont(21),
      fontWeight: "800",
    },
    headerSubtitle: {
      color: COLORS.muted,
      fontSize: scaleFont(11),
      marginTop: scaleSize(4),
    },
    addButton: {
      width: scaleSize(42),
      height: scaleSize(42),
      borderRadius: scaleSize(13),
      backgroundColor: COLORS.primary,
      alignItems: "center",
      justifyContent: "center",
    },
    addButtonText: {
      color: COLORS.icon,
      fontSize: scaleFont(28),
      lineHeight: scaleSize(32),
    },
    container: {
      paddingBottom: scaleSize(40),
    },
    summaryCard: {
      backgroundColor: COLORS.surface,
      borderRadius: scaleSize(18),
      padding: scaleSize(20),
      borderWidth: 1,
      borderColor: COLORS.border,
      marginBottom: scaleSize(24),
    },
    summaryLabel: {
      color: COLORS.muted,
      fontSize: scaleFont(13),
      fontWeight: "600",
    },
    summaryValue: {
      color: SUCCESS,
      fontSize: scaleFont(27),
      fontWeight: "900",
      marginTop: scaleSize(8),
    },
    summaryDescription: {
      color: COLORS.muted,
      fontSize: scaleFont(12),
      marginTop: scaleSize(5),
    },
    sectionTitle: {
      color: COLORS.text,
      fontSize: scaleFont(16),
      fontWeight: "800",
    },
    filterContainer: {
      gap: scaleSize(8),
      paddingVertical: scaleSize(14),
    },
    filterButton: {
      backgroundColor: COLORS.surface,
      borderRadius: scaleSize(20),
      borderWidth: 1,
      borderColor: COLORS.border,
      paddingHorizontal: scaleSize(14),
      paddingVertical: scaleSize(9),
    },
    filterButtonSelected: {
      backgroundColor: COLORS.surfaceLight,
      borderColor: COLORS.primary,
    },
    filterText: {
      color: COLORS.muted,
      fontSize: scaleFont(12),
      fontWeight: "600",
    },
    filterTextSelected: {
      color: COLORS.text,
    },
    listHeader: {
      flexDirection: "row",
      alignItems: "center",
      justifyContent: "space-between",
      marginTop: scaleSize(10),
      marginBottom: scaleSize(14),
    },
    recordCount: {
      color: COLORS.muted,
      fontSize: scaleFont(12),
    },
    recordCard: {
      backgroundColor: COLORS.surface,
      borderRadius: scaleSize(16),
      padding: scaleSize(15),
      borderWidth: 1,
      borderColor: COLORS.border,
      marginBottom: scaleSize(12),
    },
    recordTop: {
      flexDirection: "row",
      alignItems: "center",
    },
    recordIcon: {
      width: scaleSize(42),
      height: scaleSize(42),
      borderRadius: scaleSize(12),
      backgroundColor: COLORS.surfaceLight,
      alignItems: "center",
      justifyContent: "center",
      marginRight: scaleSize(11),
    },
    recordIconText: {
      fontSize: scaleFont(21),
    },
    recordInfo: {
      flex: 1,
    },
    recordTitle: {
      color: COLORS.text,
      fontSize: scaleFont(14),
      fontWeight: "800",
    },
    recordCategory: {
      color: COLORS.muted,
      fontSize: scaleFont(11),
      marginTop: scaleSize(4),
    },
    recordPrice: {
      color: SUCCESS,
      fontSize: scaleFont(14),
      fontWeight: "800",
      marginLeft: scaleSize(6),
    },
    recordDivider: {
      height: 1,
      backgroundColor: COLORS.border,
      marginVertical: scaleSize(13),
    },
    recordDetails: {
      flexDirection: "row",
      gap: scaleSize(30),
    },
    detailItem: {
      gap: scaleSize(4),
    },
    detailLabel: {
      color: COLORS.muted,
      fontSize: scaleFont(10),
    },
    detailValue: {
      color: COLORS.text,
      fontSize: scaleFont(12),
      fontWeight: "700",
    },
    notesText: {
      color: COLORS.muted,
      fontSize: scaleFont(12),
      marginTop: scaleSize(8),
    },
    deleteButton: {
      alignSelf: "flex-end",
      paddingHorizontal: scaleSize(14),
      paddingVertical: scaleSize(9),
      borderRadius: scaleSize(9),
      borderWidth: 1,
      borderColor: COLORS.border,
      backgroundColor: COLORS.surfaceLight,
    },
    deleteButtonText: {
      color: DANGER,
      fontSize: scaleFont(11),
      fontWeight: "700",
    },
    emptyContainer: {
      alignItems: "center",
      backgroundColor: COLORS.surface,
      borderRadius: scaleSize(16),
      padding: scaleSize(24),
      borderWidth: 1,
      borderColor: COLORS.border,
    },
    emptyIcon: {
      fontSize: scaleFont(34),
      marginBottom: scaleSize(12),
    },
    emptyTitle: {
      color: COLORS.text,
      fontSize: scaleFont(15),
      fontWeight: "800",
      marginBottom: scaleSize(8),
    },
    emptyText: {
      color: COLORS.muted,
      fontSize: scaleFont(12),
      textAlign: "center",
      lineHeight: scaleSize(19),
    },
    emptyButton: {
      backgroundColor: COLORS.primary,
      borderRadius: scaleSize(11),
      paddingHorizontal: scaleSize(18),
      paddingVertical: scaleSize(12),
      marginTop: scaleSize(18),
    },
    emptyButtonText: {
      color: COLORS.text,
      fontSize: scaleFont(12),
      fontWeight: "800",
    },
    actionButtons: {
      flexDirection: "row",
      justifyContent: "flex-end",
      alignItems: "center",
      gap: scaleSize(10),
      marginTop: scaleSize(20),
    },
    editButton: {
      paddingHorizontal: scaleSize(14),
      paddingVertical: scaleSize(8),
      borderRadius: scaleSize(9),
      backgroundColor: COLORS.surfaceLight,
      borderWidth: 1,
      borderColor: COLORS.primary,
    },
    editButtonText: {
      color: COLORS.primary,
      fontSize: scaleFont(11),
      fontWeight: "700",
    },
    priceDetails: {
      marginTop: scaleSize(10),
      padding: scaleSize(11),
      borderRadius: scaleSize(10),
      backgroundColor: COLORS.surfaceLight,
      gap: scaleSize(8),
    },
    priceDetailRow: {
      flexDirection: "row",
      alignItems: "center",
      justifyContent: "space-between",
    },
    priceDetailLabel: {
      color: COLORS.muted,
      fontSize: scaleFont(11),
      fontWeight: "600",
    },
    priceDetailValue: {
      color: COLORS.text,
      fontSize: scaleFont(12),
      fontWeight: "700",
    },
    pdfButton: {
      width: scaleSize(42),
      height: scaleSize(42),
      borderRadius: scaleSize(13),
      backgroundColor: "#16845A",
      alignItems: "center",
      justifyContent: "center",
      marginRight: scaleSize(9),
    },
    pdfButtonText: {
      color: COLORS.icon,
      fontSize: scaleFont(25),
      fontWeight: "800",
    },
    searchContainer: {
      backgroundColor: COLORS.surface,
      borderRadius: scaleSize(13),
      borderWidth: 1,
      borderColor: COLORS.border,
      marginBottom: scaleSize(20),
      paddingHorizontal: scaleSize(14),
    },

    searchInput: {
      color: COLORS.text,
      fontSize: scaleFont(13),
      height: scaleSize(48),
      paddingVertical: 0,
    },
  });
