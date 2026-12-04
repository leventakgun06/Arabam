import { useTheme, type ThemeColors } from "@/context/ThemeContext";
import { useResponsiveLayout } from "@/hooks/useResponsiveLayout";
import {
  deleteMaintenanceRecord,
  getMaintenanceRecords,
} from "@/services/maintenanceStorage";
import { cancelMaintenanceNotification } from "@/services/notificationService";
import { getActiveVehicle } from "@/services/vehicleStorage";
import * as Print from "expo-print";
import { useFocusEffect, useRouter } from "expo-router";
import * as Sharing from "expo-sharing";
import { useCallback, useState } from "react";
import { useAuth } from "@/context/AuthContext";
import {
  ActivityIndicator,
  Alert,
  Platform,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  View,
} from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";

import type { MaintenanceRecord } from "@/types/maintenance";
import type { VehicleProfile } from "@/types/vehicle";

const SUCCESS = "#35C98A";
const DANGER = "#EF5350";

function formatCurrency(value: number): string {
  return value.toLocaleString("tr-TR", {
    style: "currency",
    currency: "TRY",
  });
}

function formatDate(value: string): string {
  const date = new Date(value);

  return Number.isNaN(date.getTime())
    ? "Tarih belirtilmedi"
    : date.toLocaleDateString("tr-TR");
}

function getRecordTotal(record: MaintenanceRecord): number {
  return (record.partPrice ?? 0) + (record.laborPrice ?? 0);
}

function escapeHtml(value: string): string {
  return value
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&#39;");
}

export default function BakimGecmis() {
  const router = useRouter();

const { isAuthenticated, isLoading: authLoading } = useAuth();

  const { colors: COLORS } = useTheme();
  const { scaleFont, scaleSize, horizontalPadding } = useResponsiveLayout();
  const styles = createStyles(COLORS, scaleFont, scaleSize);

  const [vehicle, setVehicle] = useState<VehicleProfile | null>(null);
  const [records, setRecords] = useState<MaintenanceRecord[]>([]);
  const [loading, setLoading] = useState(true);
  const [pdfLoading, setPdfLoading] = useState(false);
  const [searchText, setSearchText] = useState("");

  useFocusEffect(
    useCallback(() => {
      let isActive = true;

      const loadData = async () => {
        try {

          if (authLoading) return;

if (!isAuthenticated) {
  setVehicle(null);
  setRecords([]);
  setLoading(false);

  Alert.alert(
    "Ücretsiz Arabam Hesabı",
    "Bakım geçmişini görüntülemek için ücretsiz Arabam hesabı oluşturmalı ve e-posta adresinizi doğrulamalısınız.",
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

          const activeVehicle = await getActiveVehicle();

          if (!isActive) return;

          setVehicle(activeVehicle);

          if (activeVehicle) {
            const maintenanceRecords = await getMaintenanceRecords(
              activeVehicle.id,
            );

            if (isActive) {
              setRecords(
                maintenanceRecords.sort(
                  (a, b) =>
                    new Date(b.performedAt).getTime() -
                    new Date(a.performedAt).getTime(),
                ),
              );
            }
          } else {
            setRecords([]);
          }
        } catch (error) {
          console.error("Bakım geçmişi yüklenemedi:", error);
        } finally {
          if (isActive) {
            setLoading(false);
          }
        }
      };

      loadData();

      return () => {
        isActive = false;
      };
    }, [authLoading, isAuthenticated, router]),
  );

  const totalExpense = records.reduce(
    (total, record) => total + getRecordTotal(record),
    0,
  );

  const normalizeSearch = (value: string) =>
    value
      .toLocaleLowerCase("tr-TR")
      .replace(/ı/g, "i")
      .normalize("NFD")
      .replace(/[\u0300-\u036f]/g, "");

  const filteredRecords = records.filter((record) => {
    const query = normalizeSearch(searchText.trim());

    if (!query) return true;

    const searchableText = normalizeSearch(
      [
        record.serviceName ?? "",
        record.notes ?? "",
        formatDate(record.performedAt),
        record.performedAtKm != null
          ? record.performedAtKm.toLocaleString("tr-TR")
          : "KM belirtilmedi",
        String(record.performedAtKm),
      ].join(" "),
    );

    return searchableText.includes(query);
  });

  const handleDelete = (record: MaintenanceRecord) => {

    if (authLoading || !isAuthenticated) {
  Alert.alert(
    "Ücretsiz Arabam Hesabı",
    "Bakım kaydı silmek için doğrulanmış Arabam hesabı gereklidir.",
  );
  return;
}

    Alert.alert(
      "Bakım kaydını sil",
      `"${record.serviceName || "Bakım kaydı"}" kaydını silmek istediğine emin misin?`,
      [
        {
          text: "Vazgeç",
          style: "cancel",
        },
        {
          text: "Sil",
          style: "destructive",
          onPress: async () => {
            try {
              await deleteMaintenanceRecord(record.id);

              if (record.dateNotificationId) {
                try {
                  await cancelMaintenanceNotification(
                    record.dateNotificationId,
                  );
                } catch (notificationError) {
                  console.error(
                    "Bakım bildirimi silinemedi:",
                    notificationError,
                  );
                }
              }

              setRecords((current) =>
                current.filter((item) => item.id !== record.id),
              );
            } catch (error) {
              console.error("Bakım kaydı silinemedi:", error);
              Alert.alert("Hata", "Bakım kaydı silinemedi.");
            }
          },
        },
      ],
    );
  };

  const handleCreatePdf = async () => {

    if (authLoading || !isAuthenticated) {
  Alert.alert(
    "Ücretsiz Arabam Hesabı",
    "Bakım PDF raporu oluşturmak için doğrulanmış Arabam hesabı gereklidir.",
  );
  return;
}

    if (!vehicle || records.length === 0 || pdfLoading) return;

    try {
      setPdfLoading(true);

      const formatPdfCurrency = (value: number) =>
        `${value.toLocaleString("tr-TR", {
          minimumFractionDigits: 0,
          maximumFractionDigits: 2,
        })} TL`;

      const reportDate = new Date().toLocaleDateString("tr-TR", {
        day: "2-digit",
        month: "long",
        year: "numeric",
      });

      const recordRows = records
        .map((record) => {
          const serviceName = escapeHtml(record.serviceName || "Belirtilmedi");

          const operation = escapeHtml(record.notes?.trim() || "—");

          const date = escapeHtml(formatDate(record.performedAt));

          const km =
            record.performedAtKm != null
              ? `${record.performedAtKm.toLocaleString("tr-TR")} KM`
              : "Belirtilmedi";

          const labor =
            record.laborPrice != null
              ? formatPdfCurrency(record.laborPrice)
              : "—";

          const part =
            record.partPrice != null
              ? formatPdfCurrency(record.partPrice)
              : "—";

          const total = formatPdfCurrency(getRecordTotal(record));

          return `
            <tr>
              <td class="service">${serviceName}</td>
              <td class="operation">${operation}</td>
              <td class="center">${date}</td>
              <td class="center">${km}</td>
              <td class="money">${labor}</td>
              <td class="money">${part}</td>
              <td class="money total">${total}</td>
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
              vertical-align: middle;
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

            .service {
              font-weight: bold;
              color: #172B43;
            }

            .operation {
              color: #52677F;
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
            <h1>TAMİR &amp; BAKIM GEÇMİŞİ</h1>

            <div class="vehicle">
              ${escapeHtml(`${vehicle.brand} ${vehicle.model}`)}
              • ${escapeHtml(String(vehicle.modelYear))}
              • ${escapeHtml(vehicle.plate)}
            </div>
          </div>

          <div class="summary">
            <div class="summary-item">
              <span class="summary-label">Toplam Harcama</span>
              <span class="summary-value">
                ${escapeHtml(formatPdfCurrency(totalExpense))}
              </span>
            </div>

            <div class="summary-item">
              <span class="summary-label">Kayıt Sayısı</span>
              <span class="summary-value">${records.length} Adet</span>
            </div>

            <div class="summary-item">
              <span class="summary-label">Rapor Tarihi</span>
              <span class="summary-value">${escapeHtml(reportDate)}</span>
            </div>
          </div>

          <table>
            <colgroup>
              <col style="width: 17%;" />
              <col style="width: 29%;" />
              <col style="width: 11%;" />
              <col style="width: 9%;" />
              <col style="width: 11%;" />
              <col style="width: 11%;" />
              <col style="width: 12%;" />
            </colgroup>

            <thead>
              <tr>
                <th>Servis</th>
                <th>İşlem / Açıklama</th>
                <th>Tarih</th>
                <th>KM</th>
                <th>İşçilik</th>
                <th>Parça</th>
                <th>Toplam</th>
              </tr>
            </thead>

            <tbody>
              ${recordRows}
            </tbody>
          </table>

          <div class="footer">
            Arabam • Tamir &amp; Bakım Geçmişi Raporu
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
          "PDF dosyası hazırlandı ancak bu cihazda paylaşım özelliği kullanılamıyor.",
        );
        return;
      }

      await Sharing.shareAsync(file.uri, {
        mimeType: "application/pdf",
        dialogTitle: "Bakım PDF Raporu",
        UTI: "com.adobe.pdf",
      });
    } catch (error) {
      console.error("PDF oluşturulamadı:", error);
      Alert.alert("Hata", "Bakım PDF raporu oluşturulurken bir sorun oluştu.");
    } finally {
      setPdfLoading(false);
    }
  };

  if (loading) {
    return (
      <SafeAreaView style={styles.container}>
        <View style={styles.center}>
          <ActivityIndicator size="large" color={COLORS.primary} />
          <Text style={styles.mutedText}>Bakım geçmişi yükleniyor...</Text>
        </View>
      </SafeAreaView>
    );
  }

  return (
    <SafeAreaView style={styles.container} edges={["top", "left", "right"]}>
      <View
        style={[styles.screenContent, { paddingHorizontal: horizontalPadding }]}
      >
        {/* SABİT ÜST BAŞLIK */}
        <View style={styles.header}>
          <Pressable style={styles.backButton} onPress={() => router.back()}>
            <Text style={styles.backButtonText}>‹</Text>
          </Pressable>

          <View style={styles.headerInfo}>
            <Text style={styles.headerTitle}>BAKIM GEÇMİŞİ</Text>
            <Text style={styles.headerSubtitle}>
              Tamamlanan işlemler ve masraflar
            </Text>
          </View>
          {records.length > 0 && (
            <Pressable
              style={styles.pdfIconButton}
              onPress={handleCreatePdf}
              disabled={pdfLoading}
            >
              {pdfLoading ? (
                <ActivityIndicator color={COLORS.text} size="small" />
              ) : (
                <Text style={styles.pdfIconText}>↗</Text>
              )}
            </Pressable>
          )}
        </View>

        {vehicle ? (
          <>
            {/* SABİT ARAÇ BİLGİSİ */}
            <View style={styles.vehicleCard}>
              <Text style={styles.eyebrow}>AKTİF ARAÇ</Text>
              <Text style={styles.vehicleName}>
                {vehicle.brand} {vehicle.model}
              </Text>
              <Text style={styles.vehicleDetails}>
                {vehicle.modelYear} • {vehicle.plate}
              </Text>
            </View>

            {/* SABİT TOPLAM HARCAMA */}
            <View style={styles.totalCard}>
              <Text style={styles.totalLabel}>TOPLAM BAKIM HARCAMASI</Text>
              <Text style={styles.totalAmount}>
                {formatCurrency(totalExpense)}
              </Text>
              <Text style={styles.totalDescription}>
                {records.length} bakım kaydı
              </Text>
            </View>

            {/* SABİT ARAMA ÇUBUĞU */}
            {records.length > 0 && (
              <View style={styles.searchContainer}>
                <Text style={styles.searchIcon}>⌕</Text>

                <TextInput
                  style={styles.searchInput}
                  value={searchText}
                  onChangeText={setSearchText}
                  placeholder="Servis, açıklama, tarih veya KM ara..."
                  placeholderTextColor={COLORS.muted}
                  autoCapitalize="none"
                  autoCorrect={false}
                  returnKeyType="search"
                />

                {searchText.length > 0 && (
                  <Pressable onPress={() => setSearchText("")}>
                    <Text style={styles.clearSearch}>✕</Text>
                  </Pressable>
                )}
              </View>
            )}

            {/* SABİT KAYIT BAŞLIĞI */}
            <View style={styles.sectionHeader}>
              <Text style={styles.sectionTitle}>Bakım Kayıtları</Text>
              <Text style={styles.recordCount}>
                {filteredRecords.length} / {records.length} kayıt
              </Text>
            </View>

            {/* YALNIZCA BU ALAN KAYDIRILIR */}
            <View style={styles.recordsArea}>
              {filteredRecords.length > 0 ? (
                <ScrollView
                  style={styles.recordsScroll}
                  contentContainerStyle={styles.recordsScrollContent}
                  showsVerticalScrollIndicator={true}
                  keyboardShouldPersistTaps="handled"
                >
                  {filteredRecords.map((record) => (
                    <View key={record.id} style={styles.recordCard}>
                      <View style={styles.recordHeader}>
                        <View style={styles.recordInfo}>
                          <Text style={styles.recordService}>
                            {record.serviceName || "Bakım kaydı"}
                          </Text>
                          <Text style={styles.recordDate}>
                            {formatDate(record.performedAt)}
                          </Text>
                        </View>

                        <Text style={styles.recordKm}>
                          {record.performedAtKm != null
                            ? `${record.performedAtKm.toLocaleString("tr-TR")} KM`
                            : "KM belirtilmedi"}
                        </Text>
                      </View>

                      {record.notes ? (
                        <View style={styles.notesContainer}>
                          <Text style={styles.notesLabel}>AÇIKLAMA</Text>
                          <Text style={styles.notesText}>{record.notes}</Text>
                        </View>
                      ) : null}

                      <View style={styles.priceRow}>
                        <Text style={styles.priceLabel}>Parça fiyatı</Text>
                        <Text style={styles.priceValue}>
                          {record.partPrice != null
                            ? formatCurrency(record.partPrice)
                            : "Belirtilmedi"}
                        </Text>
                      </View>

                      <View style={styles.priceRow}>
                        <Text style={styles.priceLabel}>İşçilik</Text>
                        <Text style={styles.priceValue}>
                          {record.laborPrice != null
                            ? formatCurrency(record.laborPrice)
                            : "Belirtilmedi"}
                        </Text>
                      </View>

                      <View style={styles.recordTotalRow}>
                        <Text style={styles.recordTotalLabel}>
                          İşlem toplamı
                        </Text>
                        <Text style={styles.recordTotalValue}>
                          {formatCurrency(getRecordTotal(record))}
                        </Text>
                      </View>

                      <View style={styles.recordActions}>
                        <Pressable
                          style={styles.editButton}
                          onPress={() =>
                            router.push({
                              pathname: "/bakim/ekle",
                              params: { recordId: record.id },
                            })
                          }
                        >
                          <Text style={styles.editButtonText}>✎ Düzenle</Text>
                        </Pressable>

                        <Pressable
                          style={styles.deleteButton}
                          onPress={() => handleDelete(record)}
                        >
                          <Text style={styles.deleteButtonText}>Sil</Text>
                        </Pressable>
                      </View>
                    </View>
                  ))}
                </ScrollView>
              ) : (
                <View style={styles.emptyCard}>
                  <Text style={styles.emptyTitle}>
                    {records.length > 0
                      ? "Aramayla eşleşen kayıt bulunamadı"
                      : "Henüz bakım kaydı yok"}
                  </Text>
                  <Text style={styles.mutedText}>
                    {records.length > 0
                      ? "Farklı bir servis adı, açıklama, tarih veya kilometre deneyebilirsin."
                      : "Tamamladığın bakım işlemleri burada listelenecek."}
                  </Text>
                </View>
              )}
            </View>
          </>
        ) : (
          <View style={styles.emptyCard}>
            <Text style={styles.emptyTitle}>Aktif araç bulunamadı</Text>
            <Text style={styles.mutedText}>
              Bakım geçmişini görüntülemek için önce bir araç seçmelisin.
            </Text>
          </View>
        )}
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
    container: {
      flex: 1,
      backgroundColor: COLORS.background,
    },
    screenContent: {
      flex: 1,
      paddingTop: scaleSize(12),
      paddingBottom: 0,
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
      fontSize: scaleFont(21),
      fontWeight: "800",
      letterSpacing: scaleSize(1.2),
    },
    headerSubtitle: {
      color: COLORS.muted,
      fontSize: scaleFont(12),
      marginTop: scaleSize(3),
    },
    vehicleCard: {
      backgroundColor: COLORS.surface,
      borderRadius: scaleSize(16),
      borderWidth: 1,
      borderColor: COLORS.border,
      padding: scaleSize(17),
      marginBottom: scaleSize(14),
    },
    eyebrow: {
      color: COLORS.muted,
      fontSize: scaleFont(10),
      fontWeight: "700",
      letterSpacing: scaleSize(1.2),
    },
    vehicleName: {
      color: COLORS.text,
      fontSize: scaleFont(20),
      fontWeight: "800",
      marginTop: scaleSize(8),
    },
    vehicleDetails: {
      color: COLORS.muted,
      fontSize: scaleFont(12),
      marginTop: scaleSize(5),
    },
    totalCard: {
      backgroundColor: "#103B35",
      borderWidth: 1,
      borderColor: "#236C58",
      borderRadius: scaleSize(16),
      padding: scaleSize(19),
      marginBottom: scaleSize(22),
    },
    totalLabel: {
      color: "#A5DCC8",
      fontSize: scaleFont(11),
      fontWeight: "700",
      letterSpacing: scaleSize(1),
    },
    totalAmount: {
      color: SUCCESS,
      fontSize: scaleFont(28),
      fontWeight: "900",
      marginTop: scaleSize(9),
    },
    totalDescription: {
      color: "#A5DCC8",
      fontSize: scaleFont(11),
      marginTop: scaleSize(5),
    },
    sectionHeader: {
      flexDirection: "row",
      alignItems: "center",
      justifyContent: "space-between",
      marginBottom: scaleSize(12),
    },
    sectionTitle: {
      color: COLORS.text,
      fontSize: scaleFont(17),
      fontWeight: "800",
    },
    recordCount: {
      color: COLORS.muted,
      fontSize: scaleFont(11),
    },
    recordCard: {
      backgroundColor: COLORS.surface,
      borderWidth: 1,
      borderColor: COLORS.border,
      borderRadius: scaleSize(15),
      padding: scaleSize(15),
      marginBottom: scaleSize(10),
    },
    recordHeader: {
      flexDirection: "row",
      alignItems: "center",
      justifyContent: "space-between",
      marginBottom: scaleSize(13),
    },
    recordInfo: {
      flex: 1,
      paddingRight: scaleSize(8),
    },
    recordDate: {
      color: COLORS.muted,
      fontSize: scaleFont(11),
      marginTop: scaleSize(5),
    },
    recordKm: {
      color: "#3381D3",
      fontSize: scaleFont(11),
      fontWeight: "700",
    },
    priceRow: {
      flexDirection: "row",
      justifyContent: "space-between",
      paddingVertical: scaleSize(7),
      borderTopWidth: 1,
      borderTopColor: COLORS.border,
    },
    priceLabel: {
      color: COLORS.muted,
      fontSize: scaleFont(12),
    },
    priceValue: {
      color: COLORS.text,
      fontSize: scaleFont(12),
      fontWeight: "600",
    },
    recordTotalRow: {
      flexDirection: "row",
      justifyContent: "space-between",
      alignItems: "center",
      borderTopWidth: 1,
      borderTopColor: COLORS.border,
      marginTop: scaleSize(5),
      paddingTop: scaleSize(11),
    },
    recordTotalLabel: {
      color: COLORS.text,
      fontSize: scaleFont(12),
      fontWeight: "700",
    },
    recordTotalValue: {
      color: SUCCESS,
      fontSize: scaleFont(15),
      fontWeight: "800",
    },
    emptyCard: {
      backgroundColor: COLORS.surface,
      borderRadius: scaleSize(15),
      borderWidth: 1,
      borderColor: COLORS.border,
      padding: scaleSize(22),
      alignItems: "center",
      marginTop: scaleSize(8),
    },
    emptyTitle: {
      color: COLORS.text,
      fontSize: scaleFont(15),
      fontWeight: "800",
      marginBottom: scaleSize(8),
    },
    mutedText: {
      color: COLORS.muted,
      fontSize: scaleFont(12),
      textAlign: "center",
      lineHeight: scaleSize(19),
      marginTop: scaleSize(8),
    },
    shareButton: {
      minHeight: scaleSize(52),
      backgroundColor: COLORS.primary,
      borderRadius: scaleSize(14),
      alignItems: "center",
      justifyContent: "center",
      marginTop: scaleSize(12),
    },
    center: {
      flex: 1,
      alignItems: "center",
      justifyContent: "center",
    },
    recordService: {
      color: COLORS.text,
      fontSize: scaleFont(12),
      fontWeight: "700",
      marginTop: scaleSize(5),
    },
    notesContainer: {
      backgroundColor: COLORS.surfaceLight,
      borderRadius: scaleSize(10),
      padding: scaleSize(11),
      marginBottom: scaleSize(12),
    },
    notesLabel: {
      color: COLORS.muted,
      fontSize: scaleFont(9),
      fontWeight: "800",
      letterSpacing: scaleSize(1),
      marginBottom: scaleSize(5),
    },
    notesText: {
      color: COLORS.text,
      fontSize: scaleFont(12),
      lineHeight: scaleSize(18),
    },
    recordActions: {
      flexDirection: "row",
      gap: scaleSize(10),
      marginTop: scaleSize(14),
    },
    editButton: {
      flex: 1,
      height: scaleSize(42),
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
      height: scaleSize(42),
      borderRadius: scaleSize(10),
      backgroundColor: COLORS.surfaceLight,
      alignItems: "center",
      justifyContent: "center",
    },
    deleteButtonText: {
      color: DANGER,
      fontSize: scaleFont(12),
      fontWeight: "800",
    },
    searchContainer: {
      flexDirection: "row",
      alignItems: "center",
      minHeight: scaleSize(50),
      backgroundColor: COLORS.surface,
      borderWidth: 1,
      borderColor: COLORS.border,
      borderRadius: scaleSize(13),
      paddingHorizontal: scaleSize(13),
      marginBottom: scaleSize(15),
    },
    searchIcon: {
      color: COLORS.muted,
      fontSize: scaleFont(25),
      marginRight: scaleSize(10),
    },
    searchInput: {
      flex: 1,
      color: COLORS.text,
      fontSize: scaleFont(13),
      paddingVertical: scaleSize(12),
    },
    clearSearch: {
      color: COLORS.muted,
      fontSize: scaleFont(17),
      padding: scaleSize(5),
    },
    recordsArea: {
      flex: 1,
      minHeight: 0,
    },
    recordsScroll: {
      flex: 1,
    },
    recordsScrollContent: {
      paddingBottom: scaleSize(8),
    },
    pdfIconButton: {
      width: scaleSize(42),
      height: scaleSize(42),
      borderRadius: scaleSize(13),
      backgroundColor: "#16845A",
      alignItems: "center",
      justifyContent: "center",
      marginLeft: scaleSize(10),
    },
    pdfIconText: {
      color: COLORS.text,
      fontSize: Platform.OS === "android" ? 35 : 25,
      fontWeight: "800",
      includeFontPadding: false,
      textAlign: "center",
      textAlignVertical: "center",
      lineHeight: Platform.OS === "android" ? 40 : 30,
      transform: [{ translateY: Platform.OS === "android" ? -3 : 0 }],
    },
  });
