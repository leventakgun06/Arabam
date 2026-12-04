import { images } from "@/constants/images";
import { useResponsiveLayout } from "@/hooks/useResponsiveLayout";
import { getActiveVehicle } from "@/services/vehicleStorage";
import { useFocusEffect, useRouter } from "expo-router";
import { useCallback, useState } from "react";
import {
  Image,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  View,
} from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";
import { ThemeColors, useTheme } from "../../context/ThemeContext";

export default function HakkindaScreen() {
  const router = useRouter();

  const { colors: COLORS, theme } = useTheme();
  const { scaleFont, scaleSize, horizontalPadding } = useResponsiveLayout();
  const styles = createStyles(COLORS, scaleFont, scaleSize);

  const [vehicleColor, setVehicleColor] = useState(COLORS.primary);

  useFocusEffect(
    useCallback(() => {
      let isActive = true;

      const loadVehicleColor = async () => {
        try {
          const vehicle = await getActiveVehicle();

          if (isActive) {
            setVehicleColor(vehicle?.color || COLORS.primary);
          }
        } catch {
          if (isActive) {
            setVehicleColor(COLORS.primary);
          }
        }
      };

      loadVehicleColor();

      return () => {
        isActive = false;
      };
    }, [COLORS.primary]),
  );

  return (
    <SafeAreaView style={styles.container} edges={["top", "left", "right"]}>
      {/* Sabit üst bölüm */}
      <View style={[styles.fixedTop, { paddingHorizontal: horizontalPadding }]}>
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
            <Text style={styles.headerTitle}>UYGULAMA HAKKINDA</Text>
            <Text style={styles.subtitle}>ARABAM hakkında bilgiler</Text>
          </View>
        </View>

        <View style={styles.hero}>
          <View style={styles.appIcon}>
            <Image
              source={images.araba}
              resizeMode="contain"
              style={{
                width: scaleSize(220),
                height: scaleSize(70),
                tintColor: vehicleColor,
              }}
            />
          </View>

          <Text style={styles.appName}>ARABAM</Text>
          <Text style={styles.tagline}>Akıllı Araç Yönetimi</Text>

          <View style={styles.versionBadge}>
            <Text style={styles.version}>Sürüm 1.0.0</Text>
          </View>
        </View>
      </View>

      {/* Kaydırılabilir alt bölüm */}
      <ScrollView
        showsVerticalScrollIndicator={false}
        contentContainerStyle={[
          styles.scrollContent,
          { paddingHorizontal: horizontalPadding },
        ]}
      >
        <Text style={styles.sectionTitle}>ARABAM NE İŞE YARAR?</Text>

        <View style={styles.card}>
          <Text style={styles.description}>
            ARABAM, araç bilgilerini ve araçla ilgili işlemlerini tek bir yerden
            takip edebilmen için tasarlanmıştır.
          </Text>
        </View>

        <Text style={styles.sectionTitle}>UYGULAMA ÖZELLİKLERİ</Text>

        {[
          ["🚘", "Araç Yönetimi", "Araç bilgilerini ve garajını yönet."],
          [
            "🔧",
            "Bakım Takibi",
            "Servis işlemlerini ve bakım geçmişini kaydet.",
          ],
          ["⛽", "Yakıt Takibi", "Yakıt alımlarını ve tüketimini takip et."],
          ["💰", "Masraf Takibi", "Araç giderlerini kayıt altında tut."],
          ["🔔", "Hatırlatıcılar", "Önemli araç tarihlerini takip et."],
        ].map(([icon, title, description]) => (
          <View style={styles.featureRow} key={title}>
            <View style={styles.featureIcon}>
              <Text style={styles.featureIconText}>{icon}</Text>
            </View>
            <View style={styles.featureInfo}>
              <Text style={styles.featureTitle}>{title}</Text>
              <Text style={styles.featureDescription}>{description}</Text>
            </View>
          </View>
        ))}

        <View style={styles.footer}>
          <Text style={styles.footerName}>ARABAM</Text>
          <Text style={styles.footerText}>Akıllı Araç Yönetimi</Text>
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
      paddingTop: scaleSize(22),
      paddingBottom: scaleSize(35),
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
      fontSize: scaleFont(19),
    },
    subtitle: {
      color: COLORS.muted,
      fontFamily: "Oswald-Regular",
      fontSize: scaleFont(12),
      marginTop: scaleSize(3),
    },
    hero: {
      alignItems: "center",
      backgroundColor: COLORS.surface,
      borderWidth: 1,
      borderColor: COLORS.border,
      borderRadius: scaleSize(20),
      padding: scaleSize(27),
      marginBottom: scaleSize(28),
    },
    appIcon: {
      width: scaleSize(82),
      height: scaleSize(82),
      borderRadius: scaleSize(23),
      alignItems: "center",
      justifyContent: "center",
      marginBottom: scaleSize(13),
    },
    carIcon: {
      fontSize: scaleFont(43),
    },
    appName: {
      color: COLORS.text,
      fontFamily: "Oswald-Bold",
      fontSize: scaleFont(29),
      letterSpacing: scaleSize(2),
    },
    tagline: {
      color: COLORS.muted,
      fontFamily: "Oswald-Regular",
      fontSize: scaleFont(13),
      marginTop: scaleSize(2),
    },
    versionBadge: {
      backgroundColor: COLORS.surfaceLight,
      paddingHorizontal: scaleSize(13),
      paddingVertical: scaleSize(6),
      borderRadius: scaleSize(9),
      marginTop: scaleSize(14),
    },
    version: {
      color: COLORS.primary,
      fontFamily: "Oswald-Medium",
      fontSize: scaleFont(12),
    },
    sectionTitle: {
      color: COLORS.primary,
      fontFamily: "Oswald-Medium",
      fontSize: scaleFont(12),
      letterSpacing: scaleSize(1),
      marginBottom: scaleSize(12),
    },
    card: {
      backgroundColor: COLORS.surface,
      borderWidth: 1,
      borderColor: COLORS.border,
      borderRadius: scaleSize(15),
      padding: scaleSize(16),
      marginBottom: scaleSize(25),
    },
    description: {
      color: COLORS.muted,
      fontFamily: "Oswald-Regular",
      fontSize: scaleFont(14),
      lineHeight: scaleSize(23),
    },
    featureRow: {
      flexDirection: "row",
      alignItems: "center",
      backgroundColor: COLORS.surface,
      borderWidth: 1,
      borderColor: COLORS.border,
      borderRadius: scaleSize(14),
      padding: scaleSize(13),
      marginBottom: scaleSize(9),
    },
    featureIcon: {
      width: scaleSize(43),
      height: scaleSize(43),
      borderRadius: scaleSize(12),
      backgroundColor: COLORS.surfaceLight,
      alignItems: "center",
      justifyContent: "center",
      marginRight: scaleSize(12),
    },
    featureIconText: {
      fontSize: scaleFont(20),
    },
    featureInfo: {
      flex: 1,
    },
    featureTitle: {
      color: COLORS.text,
      fontFamily: "Oswald-Medium",
      fontSize: scaleFont(15),
    },
    featureDescription: {
      color: COLORS.muted,
      fontFamily: "Oswald-Regular",
      fontSize: scaleFont(11),
      marginTop: scaleSize(3),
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
    fixedTop: {
      paddingTop: scaleSize(22),
    },

    scrollContent: {
      paddingBottom: scaleSize(70),
    },
  });
