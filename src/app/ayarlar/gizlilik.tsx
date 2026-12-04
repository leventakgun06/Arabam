import { useResponsiveLayout } from "@/hooks/useResponsiveLayout";
import { useRouter } from "expo-router";
import { Pressable, ScrollView, StyleSheet, Text, View } from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";
import { ThemeColors, useTheme } from "../../context/ThemeContext";

export default function GizlilikScreen() {
  const router = useRouter();

  const { colors: COLORS, theme } = useTheme();
  const { scaleFont, scaleSize, horizontalPadding } = useResponsiveLayout();
  const styles = createStyles(COLORS, scaleFont, scaleSize);

  const sections = [
    {
      title: "Hangi bilgiler kullanılır?",
      description:
        "Uygulamanın özelliklerine bağlı olarak araç marka ve model bilgileri, plaka, kilometre, bakım kayıtları, yakıt alımları, masraflar ve hatırlatıcı tarihleri gibi bilgiler girilebilir.",
    },
    {
      title: "Bilgiler hangi amaçla kullanılır?",
      description:
        "Girilen bilgiler; araç bilgilerini görüntülemek, bakım ve yakıt geçmişini takip etmek, masrafları hesaplamak ve hatırlatıcı özelliklerini sunmak amacıyla kullanılır.",
    },
    {
      title: "Bildirimler",
      description:
        "Hatırlatıcı özellikleri kapsamında uygulama, cihazının bildirim iznini kullanabilir. Bildirimlerin çalışması cihazındaki izin ve ayarlara bağlıdır.",
    },
    {
      title: "Verilerin silinmesi",
      description:
        "Uygulama içindeki araç ve kayıt silme özelliklerini kullanırken ilgili kayıtların kapsamını kontrol et. Bir kaydı silmeden önce işlemin hangi bilgileri etkileyeceğinden emin ol.",
    },
  ];

  return (
    <SafeAreaView style={styles.container} edges={["top", "left", "right"]}>
      <ScrollView
        showsVerticalScrollIndicator={false}
        contentContainerStyle={[
          styles.content,
          { paddingHorizontal: horizontalPadding },
        ]}
      >
        <View style={styles.header}>
          <Pressable
            onPress={() => router.back()}
            style={({ pressed }) => [
              styles.backButton,
              pressed && styles.pressed,
            ]}
          >
            <Text style={styles.backText}>‹</Text>
          </Pressable>

          <View>
            <Text style={styles.headerTitle}>GİZLİLİK</Text>
            <Text style={styles.subtitle}>Veri kullanımı hakkında</Text>
          </View>
        </View>

        <View style={styles.introCard}>
          <View style={styles.introIcon}>
            <Text style={styles.lockIcon}>🔒</Text>
          </View>
          <Text style={styles.introTitle}>Gizliliğin önemli</Text>
          <Text style={styles.introText}>
            ARABAM uygulamasını kullanırken girdiğin bilgiler ve uygulama
            özelliklerinin çalışma şekli hakkında genel bilgilendirme.
          </Text>
        </View>

        {sections.map((section, index) => (
          <View style={styles.sectionCard} key={section.title}>
            <View style={styles.sectionHeading}>
              <View style={styles.numberBadge}>
                <Text style={styles.numberText}>{index + 1}</Text>
              </View>
              <Text style={styles.sectionTitle}>{section.title}</Text>
            </View>
            <Text style={styles.sectionDescription}>{section.description}</Text>
          </View>
        ))}

        <View style={styles.notice}>
          <Text style={styles.noticeTitle}>Önemli bilgilendirme</Text>
          <Text style={styles.noticeText}>
            Bu ekran genel bilgilendirme amacı taşır. Verilerin saklanması,
            yedeklenmesi, aktarılması ve üçüncü taraf hizmetlerinin kullanımı
            hakkında kesin bilgi için uygulamanın kullandığı servislerin ve veri
            işleme yöntemlerinin ayrıca incelenmesi gerekir.
          </Text>
        </View>

        <View style={styles.footer}>
          <Text style={styles.footerName}>ARABAM</Text>
          <Text style={styles.footerText}>Sürüm 1.0.0</Text>
        </View>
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
    content: {
      paddingTop: scaleSize(12),
      paddingBottom: scaleSize(70),
    },
    header: {
      flexDirection: "row",
      alignItems: "center",
      marginBottom: scaleSize(25),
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
    backText: {
      color: COLORS.text,
      fontSize: scaleFont(32),
      lineHeight: scaleSize(36),
      marginTop: scaleSize(-4),
    },
    headerTitle: {
      color: COLORS.text,
      fontFamily: "Oswald-Bold",
      fontSize: scaleFont(21),
    },
    subtitle: {
      color: COLORS.muted,
      fontFamily: "Oswald-Regular",
      fontSize: scaleFont(12),
      marginTop: scaleSize(3),
    },
    introCard: {
      alignItems: "center",
      backgroundColor: COLORS.surface,
      borderWidth: 1,
      borderColor: COLORS.border,
      borderRadius: scaleSize(18),
      padding: scaleSize(22),
      marginBottom: scaleSize(23),
    },
    introIcon: {
      width: scaleSize(60),
      height: scaleSize(60),
      borderRadius: scaleSize(18),
      backgroundColor: COLORS.surfaceLight,
      alignItems: "center",
      justifyContent: "center",
      marginBottom: scaleSize(12),
    },
    lockIcon: {
      fontSize: scaleFont(28),
    },
    introTitle: {
      color: COLORS.text,
      fontFamily: "Oswald-Bold",
      fontSize: scaleFont(20),
    },
    introText: {
      color: COLORS.muted,
      fontFamily: "Oswald-Regular",
      fontSize: scaleFont(13),
      lineHeight: scaleSize(21),
      textAlign: "center",
      marginTop: scaleSize(7),
    },
    sectionCard: {
      backgroundColor: COLORS.surface,
      borderWidth: 1,
      borderColor: COLORS.border,
      borderRadius: scaleSize(15),
      padding: scaleSize(16),
      marginBottom: scaleSize(12),
    },
    sectionHeading: {
      flexDirection: "row",
      alignItems: "center",
      marginBottom: scaleSize(10),
    },
    numberBadge: {
      width: scaleSize(28),
      height: scaleSize(28),
      borderRadius: scaleSize(9),
      backgroundColor: COLORS.surfaceLight,
      alignItems: "center",
      justifyContent: "center",
      marginRight: scaleSize(10),
    },
    numberText: {
      color: COLORS.primary,
      fontFamily: "Oswald-Bold",
      fontSize: scaleFont(13),
    },
    sectionTitle: {
      flex: 1,
      color: COLORS.text,
      fontFamily: "Oswald-Medium",
      fontSize: scaleFont(15),
    },
    sectionDescription: {
      color: COLORS.muted,
      fontFamily: "Oswald-Regular",
      fontSize: scaleFont(13),
      lineHeight: scaleSize(22),
    },
    notice: {
      backgroundColor: COLORS.surfaceLight,
      borderWidth: 1,
      borderColor: COLORS.border,
      borderRadius: scaleSize(14),
      padding: scaleSize(15),
      marginTop: scaleSize(10),
    },
    noticeTitle: {
      color: COLORS.primary,
      fontFamily: "Oswald-Medium",
      fontSize: scaleFont(14),
      marginBottom: scaleSize(7),
    },
    noticeText: {
      color: COLORS.muted,
      fontFamily: "Oswald-Regular",
      fontSize: scaleFont(12),
      lineHeight: scaleSize(20),
    },
    footer: {
      alignItems: "center",
      marginTop: scaleSize(28),
    },
    footerName: {
      color: COLORS.text,
      fontFamily: "Oswald-Bold",
      fontSize: scaleFont(18),
      letterSpacing: scaleSize(2),
    },
    footerText: {
      color: COLORS.muted,
      fontFamily: "Oswald-Regular",
      fontSize: scaleFont(11),
      marginTop: scaleSize(3),
    },
    pressed: {
      opacity: 0.7,
    },
  });
