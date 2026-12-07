import { useAuth } from "@/context/AuthContext";
import { useResponsiveLayout } from "@/hooks/useResponsiveLayout";
import { logout } from "@/services/authService";
import { useRouter } from "expo-router";
import {
  Alert,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  View,
} from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";
import { ThemeColors, useTheme } from "../context/ThemeContext";

export default function AyarlarScreen() {
  const router = useRouter();

  const { isAuthenticated } = useAuth();
  const { colors: COLORS, theme, setTheme } = useTheme();

  const { scaleFont, scaleSize, horizontalPadding } = useResponsiveLayout();

  const styles = createStyles(COLORS, scaleFont, scaleSize);

  const handleLogout = async () => {
    try {
      await logout();
      router.replace("/");
    } catch (error) {
      console.error("[ÇIKIŞ] Hata:", error);
      Alert.alert("Çıkış Başarısız", "Oturum kapatılırken bir hata oluştu.");
    }
  };

  const renderItem = (
    icon: string,
    title: string,
    description: string,
    onPress: () => void,
  ) => (
    <Pressable
      style={({ pressed }) => [
        styles.settingCard,
        pressed && styles.buttonPressed,
      ]}
      onPress={onPress}
    >
      <View style={styles.itemIcon}>
        <Text style={styles.itemIconText}>{icon}</Text>
      </View>

      <View style={styles.itemInfo}>
        <Text style={styles.itemTitle}>{title}</Text>
        <Text style={styles.itemDescription}>{description}</Text>
      </View>

      <Text style={styles.arrow}>›</Text>
    </Pressable>
  );

  return (
    <SafeAreaView style={styles.container} edges={["top", "left", "right"]}>
      <ScrollView
        showsVerticalScrollIndicator={false}
        contentContainerStyle={[
          styles.scrollContent,
          { paddingHorizontal: horizontalPadding },
        ]}
      >
        <View style={styles.header}>
          <Pressable
            onPress={() => router.back()}
            style={({ pressed }) => [
              styles.backButton,
              pressed && styles.buttonPressed,
            ]}
          >
            <Text style={styles.backButtonText}>‹</Text>
          </Pressable>

          <View style={styles.headerInfo}>
            <Text style={styles.headerTitle}>AYARLAR</Text>
            <Text style={styles.headerSubtitle}>
              Uygulama tercihlerini yönet
            </Text>
          </View>
        </View>

        <View style={styles.appCard}>
          <View style={styles.appIcon}>
            <Text style={styles.appIconText}>🚗</Text>
          </View>

          <View style={styles.appInfo}>
            <Text style={styles.appName}>ARABAM</Text>
            <Text style={styles.appDescription}>Akıllı Araç Yönetimi</Text>
          </View>

          <View style={styles.versionBadge}>
            <Text style={styles.versionText}>v1.0.0</Text>
          </View>
        </View>

        <Text style={styles.sectionTitle}>ARAÇ VE HATIRLATICILAR</Text>

        {renderItem("🚘", "Garaj", "Araçlarını görüntüle ve yönet", () =>
          router.push("/garaj"),
        )}

        {renderItem(
          "🔔",
          "Hatırlatıcılar",
          "Muayene, sigorta ve bakım tarihleri",
          () => router.push("/hatirlaticilar"),
        )}

        <Text style={styles.sectionTitle}>GÖRÜNÜM</Text>

        <View style={styles.themeCard}>
          <View style={styles.themeHeader}>
            <Text style={styles.themeTitle}>Tema Seçimi</Text>
            <Text style={styles.themeDescription}>
              Uygulamanın görünümünü belirle
            </Text>
          </View>

          <View style={styles.themeOptions}>
            <Pressable
              onPress={() => void setTheme("dark")}
              style={({ pressed }) => [
                styles.themeOption,
                theme === "dark" && styles.selectedThemeOption,
                pressed && styles.buttonPressed,
              ]}
            >
              <Text style={styles.themeIcon}>🌙</Text>
              <Text
                style={[
                  styles.themeOptionText,
                  theme === "dark" && styles.selectedThemeText,
                ]}
              >
                Koyu Tema
              </Text>
              {theme === "dark" && <Text style={styles.checkMark}>✓</Text>}
            </Pressable>

            <Pressable
              onPress={() => void setTheme("light")}
              style={({ pressed }) => [
                styles.themeOption,
                theme === "light" && styles.selectedThemeOption,
                pressed && styles.buttonPressed,
              ]}
            >
              <Text style={styles.themeIcon}>☀️</Text>
              <Text
                style={[
                  styles.themeOptionText,
                  theme === "light" && styles.selectedThemeText,
                ]}
              >
                Açık Tema
              </Text>
              {theme === "light" && <Text style={styles.checkMark}>✓</Text>}
            </Pressable>
          </View>
        </View>

        <Text style={styles.sectionTitle}>UYGULAMA</Text>

        {renderItem(
          "📱",
          "Uygulama Hakkında",
          "ARABAM uygulaması ve sürüm bilgisi",
          () => router.push("/ayarlar/hakkinda" as never),
        )}

        {renderItem(
          "🔒",
          "Gizlilik",
          "Gizlilik ve veri kullanımı hakkında",
          () => router.push("/ayarlar/gizlilik" as never),
        )}

        {isAuthenticated ? (
          renderItem(
            "🚪",
            "Çıkış Yap",
            "Hesabından çıkış yap ve misafir moduna dön",
            () =>
              Alert.alert(
                "Çıkış Yap",
                "Hesabından çıkış yapmak istiyor musun? Misafir araç kayıtların silinmez.",
                [
                  { text: "Vazgeç", style: "cancel" },
                  {
                    text: "Çıkış Yap",
                    style: "destructive",
                    onPress: () => {
                      void handleLogout();
                    },
                  },
                ],
              ),
          )
        ) : (
          <>
            {renderItem(
              "🔑",
              "Giriş Yap",
              "Mevcut Arabam hesabına giriş yap",
              () => router.push("/giris" as never),
            )}

            {renderItem(
              "✨",
              "Ücretsiz Hesap Oluştur",
              "Ücretsiz hesabını oluştur ve tüm özellikleri kullan",
              () => router.push("/kayit" as never),
            )}
          </>
        )}

        <View style={styles.footer}>
          <View style={styles.footerLine} />
          <Text style={styles.footerName}>ARABAM</Text>
          <Text style={styles.footerText}>Akıllı Araç Yönetimi</Text>
          <Text style={styles.footerVersion}>Sürüm 1.0.0</Text>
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
    scrollContent: {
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
      fontFamily: "Oswald-Bold",
      fontSize: scaleFont(22),
      letterSpacing: scaleSize(1),
    },
    headerSubtitle: {
      color: COLORS.muted,
      fontFamily: "Oswald-Regular",
      fontSize: scaleFont(12),
      marginTop: scaleSize(3),
    },
    appCard: {
      flexDirection: "row",
      alignItems: "center",
      backgroundColor: COLORS.surface,
      borderWidth: 1,
      borderColor: COLORS.border,
      borderRadius: scaleSize(17),
      padding: scaleSize(17),
      marginBottom: scaleSize(28),
    },
    appIcon: {
      width: scaleSize(53),
      height: scaleSize(53),
      borderRadius: scaleSize(15),
      backgroundColor: COLORS.surfaceLight,
      alignItems: "center",
      justifyContent: "center",
      marginRight: scaleSize(13),
    },
    appIconText: {
      fontSize: scaleFont(27),
    },
    appInfo: {
      flex: 1,
    },
    appName: {
      color: COLORS.text,
      fontFamily: "Oswald-Bold",
      fontSize: scaleFont(20),
      letterSpacing: scaleSize(1),
    },
    appDescription: {
      color: COLORS.muted,
      fontFamily: "Oswald-Regular",
      fontSize: scaleFont(12),
      marginTop: scaleSize(2),
    },
    versionBadge: {
      backgroundColor: COLORS.surfaceLight,
      paddingHorizontal: scaleSize(10),
      paddingVertical: scaleSize(6),
      borderRadius: scaleSize(8),
    },
    versionText: {
      color: COLORS.primary,
      fontFamily: "Oswald-Medium",
      fontSize: scaleFont(11),
    },
    sectionTitle: {
      color: COLORS.primary,
      fontFamily: "Oswald-Medium",
      fontSize: scaleFont(12),
      letterSpacing: scaleSize(1),
      marginBottom: scaleSize(12),
      marginTop: scaleSize(5),
    },
    settingCard: {
      flexDirection: "row",
      alignItems: "center",
      backgroundColor: COLORS.surface,
      borderWidth: 1,
      borderColor: COLORS.border,
      borderRadius: scaleSize(15),
      padding: scaleSize(14),
      marginBottom: scaleSize(10),
      minHeight: scaleSize(76),
    },
    itemIcon: {
      width: scaleSize(44),
      height: scaleSize(44),
      borderRadius: scaleSize(13),
      backgroundColor: COLORS.surfaceLight,
      alignItems: "center",
      justifyContent: "center",
      marginRight: scaleSize(12),
    },
    itemIconText: {
      fontSize: scaleFont(21),
    },
    itemInfo: {
      flex: 1,
    },
    itemTitle: {
      color: COLORS.text,
      fontFamily: "Oswald-Medium",
      fontSize: scaleFont(15),
    },
    itemDescription: {
      color: COLORS.muted,
      fontFamily: "Oswald-Regular",
      fontSize: scaleFont(11),
      marginTop: scaleSize(3),
    },
    arrow: {
      color: COLORS.muted,
      fontSize: scaleFont(27),
      marginLeft: scaleSize(8),
    },
    themeCard: {
      backgroundColor: COLORS.surface,
      borderWidth: 1,
      borderColor: COLORS.border,
      borderRadius: scaleSize(15),
      padding: scaleSize(15),
      marginBottom: scaleSize(22),
    },
    themeHeader: {
      marginBottom: scaleSize(13),
    },
    themeTitle: {
      color: COLORS.text,
      fontFamily: "Oswald-Medium",
      fontSize: scaleFont(16),
    },
    themeDescription: {
      color: COLORS.muted,
      fontFamily: "Oswald-Regular",
      fontSize: scaleFont(11),
      marginTop: scaleSize(3),
    },
    themeOptions: {
      flexDirection: "row",
      gap: scaleSize(10),
    },
    themeOption: {
      flex: 1,
      minHeight: scaleSize(75),
      alignItems: "center",
      justifyContent: "center",
      backgroundColor: COLORS.surfaceLight,
      borderWidth: 1,
      borderColor: COLORS.border,
      borderRadius: scaleSize(12),
      padding: scaleSize(9),
    },
    selectedThemeOption: {
      borderColor: COLORS.primary,
      borderWidth: 2,
    },
    themeIcon: {
      fontSize: scaleFont(22),
      marginBottom: scaleSize(5),
    },
    themeOptionText: {
      color: COLORS.muted,
      fontFamily: "Oswald-Medium",
      fontSize: scaleFont(12),
    },
    selectedThemeText: {
      color: COLORS.primary,
    },
    checkMark: {
      position: "absolute",
      top: scaleSize(5),
      right: scaleSize(8),
      color: COLORS.primary,
      fontSize: scaleFont(13),
      fontWeight: "bold",
    },
    buttonPressed: {
      opacity: 0.72,
      transform: [{ scale: 0.98 }],
    },
    footer: {
      alignItems: "center",
      marginTop: scaleSize(30),
    },
    footerLine: {
      height: 1,
      width: "100%",
      backgroundColor: COLORS.border,
      marginBottom: scaleSize(18),
    },
    footerName: {
      color: COLORS.text,
      fontFamily: "Oswald-Bold",
      fontSize: scaleFont(19),
      letterSpacing: scaleSize(2),
    },
    footerText: {
      color: COLORS.muted,
      fontFamily: "Oswald-Regular",
      fontSize: scaleFont(12),
      marginTop: scaleSize(2),
    },
    footerVersion: {
      color: COLORS.muted,
      fontFamily: "Oswald-Regular",
      fontSize: scaleFont(10),
      marginTop: scaleSize(8),
    },
  });
