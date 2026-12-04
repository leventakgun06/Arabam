import { useAuth } from "@/context/AuthContext";
import { ThemeColors, useTheme } from "@/context/ThemeContext";
import { useResponsiveLayout } from "@/hooks/useResponsiveLayout";
import {
  loginWithEmail,
  resendVerificationEmail,
  resetPassword,
} from "@/services/authService";
import { useRouter } from "expo-router";
import type { User } from "firebase/auth";
import { useState } from "react";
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

export default function GirisScreen() {
  const router = useRouter();

  const { refreshUser } = useAuth();
  const { colors: COLORS } = useTheme();
  const { scaleFont, scaleSize, horizontalPadding } = useResponsiveLayout();

  const styles = createStyles(COLORS, scaleFont, scaleSize);

  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [showPassword, setShowPassword] = useState(false);
  const [loading, setLoading] = useState(false);
  const [resetLoading, setResetLoading] = useState(false);
  const [verificationUser, setVerificationUser] = useState<User | null>(null);

  const getAuthErrorMessage = (error: unknown) => {
    const code = (error as { code?: string })?.code;

    switch (code) {
      case "auth/invalid-email":
        return "E-posta adresi geçerli değil.";
      case "auth/user-not-found":
      case "auth/wrong-password":
      case "auth/invalid-credential":
        return "E-posta veya şifre hatalı.";
      case "auth/too-many-requests":
        return "Çok fazla deneme yapıldı. Lütfen daha sonra tekrar deneyin.";
      case "auth/network-request-failed":
        return "İnternet bağlantınızı kontrol edin.";
      case "auth/user-disabled":
        return "Bu hesap kullanıma kapatılmış.";
      default:
        return "Giriş yapılırken bir hata oluştu. Lütfen tekrar deneyin.";
    }
  };

  const handleLogin = async () => {
    const normalizedEmail = email.trim().toLowerCase();

    if (!normalizedEmail || !password) {
      Alert.alert("Eksik Bilgi", "E-posta ve şifre alanlarını doldurun.");
      return;
    }

    setLoading(true);
    setVerificationUser(null);

    try {
      const user = await loginWithEmail(normalizedEmail, password);
      const isVerified = await refreshUser(user);

      if (isVerified) {
        setVerificationUser(null);
        router.replace("/");
        return;
      }

      setVerificationUser(user);

      Alert.alert(
        "E-posta Doğrulaması Gerekli",
        "Hesabınızı kullanabilmek için e-posta adresinizi doğrulamanız gerekiyor. Gelen kutunuzu ve spam klasörünüzü kontrol edin.",
      );
    } catch (error) {
      Alert.alert("Giriş Başarısız", getAuthErrorMessage(error));
    } finally {
      setLoading(false);
    }
  };

  const handleResendVerification = async () => {
    if (!verificationUser) return;

    setLoading(true);

    try {
      await resendVerificationEmail(verificationUser);

      Alert.alert(
        "E-posta Gönderildi",
        "Doğrulama bağlantısı e-posta adresinize yeniden gönderildi.",
      );
    } catch (error) {
      Alert.alert("İşlem Başarısız", getAuthErrorMessage(error));
    } finally {
      setLoading(false);
    }
  };

  const handleCheckVerification = async () => {
    if (!verificationUser) return;

    setLoading(true);

    try {
      const isVerified = await refreshUser(verificationUser);

      if (isVerified) {
        router.replace("/");
      } else {
        Alert.alert(
          "Henüz Doğrulanmadı",
          "E-posta adresiniz henüz doğrulanmamış. Gelen kutunuzu kontrol edip tekrar deneyin.",
        );
      }
    } catch (error) {
      Alert.alert("Kontrol Başarısız", getAuthErrorMessage(error));
    } finally {
      setLoading(false);
    }
  };

  const handleForgotPassword = async () => {
    const normalizedEmail = email.trim().toLowerCase();

    if (!normalizedEmail) {
      Alert.alert(
        "E-posta Gerekli",
        "Şifre sıfırlama bağlantısı gönderebilmemiz için e-posta adresinizi girin.",
      );
      return;
    }

    setResetLoading(true);

    try {
      await resetPassword(normalizedEmail);

      Alert.alert(
        "E-posta Gönderildi",
        "Şifre sıfırlama bağlantısını e-posta adresinizden kontrol edebilirsiniz.",
      );
    } catch (error) {
      Alert.alert("İşlem Başarısız", getAuthErrorMessage(error));
    } finally {
      setResetLoading(false);
    }
  };

  return (
    <SafeAreaView style={styles.container} edges={["top", "left", "right"]}>
      <KeyboardAvoidingView
        style={styles.keyboardContainer}
        behavior={Platform.OS === "ios" ? "padding" : undefined}
      >
        <ScrollView
          keyboardShouldPersistTaps="handled"
          showsVerticalScrollIndicator={false}
          contentContainerStyle={[
            styles.scrollContent,
            { paddingHorizontal: horizontalPadding },
          ]}
        >
          <Pressable
            onPress={() => router.back()}
            style={({ pressed }) => [
              styles.backButton,
              pressed && styles.buttonPressed,
            ]}
          >
            <Text style={styles.backButtonText}>‹</Text>
          </Pressable>

          <View style={styles.brandSection}>
            <View style={styles.brandIcon}>
              <Text style={styles.brandIconText}>🚘</Text>
            </View>

            <Text style={styles.brandName}>ARABAM</Text>
            <Text style={styles.brandSubtitle}>AKILLI ARAÇ YÖNETİMİ</Text>
          </View>

          <View style={styles.headingSection}>
            <Text style={styles.heading}>TEKRAR HOŞ GELDİN</Text>
            <Text style={styles.description}>
              Hesabına giriş yap ve aracının kontrolünü eline al.
            </Text>
          </View>

          <View style={styles.formCard}>
            <Text style={styles.inputLabel}>E-POSTA ADRESİ</Text>

            <View style={styles.inputContainer}>
              <Text style={styles.inputIcon}>✉</Text>
              <TextInput
                style={styles.input}
                placeholder="ornek@email.com"
                placeholderTextColor={COLORS.muted}
                value={email}
                onChangeText={setEmail}
                keyboardType="email-address"
                autoCapitalize="none"
                autoCorrect={false}
                autoComplete="email"
                textContentType="emailAddress"
                editable={!loading}
                returnKeyType="next"
              />
            </View>

            <View style={styles.passwordLabelRow}>
              <Text style={styles.inputLabel}>ŞİFRE</Text>

              <Pressable
                onPress={handleForgotPassword}
                disabled={resetLoading || loading}
              >
                <Text style={styles.forgotPassword}>
                  {resetLoading ? "Gönderiliyor..." : "Şifremi Unuttum"}
                </Text>
              </Pressable>
            </View>

            <View style={styles.inputContainer}>
              <Text style={styles.inputIcon}>●</Text>

              <TextInput
                style={styles.input}
                placeholder="Şifrenizi girin"
                placeholderTextColor={COLORS.muted}
                value={password}
                onChangeText={setPassword}
                secureTextEntry={!showPassword}
                autoCapitalize="none"
                autoCorrect={false}
                autoComplete="password"
                textContentType="password"
                editable={!loading}
                returnKeyType="done"
                onSubmitEditing={handleLogin}
              />

              <Pressable
                onPress={() => setShowPassword((previous) => !previous)}
                style={styles.eyeButton}
              >
                <Text style={styles.eyeText}>
                  {showPassword ? "GİZLE" : "GÖSTER"}
                </Text>
              </Pressable>
            </View>

            <Pressable
              onPress={handleLogin}
              disabled={loading}
              style={({ pressed }) => [
                styles.loginButton,
                pressed && styles.buttonPressed,
                loading && styles.disabledButton,
              ]}
            >
              {loading ? (
                <ActivityIndicator color="#FFFFFF" />
              ) : (
                <>
                  <Text style={styles.loginButtonText}>GİRİŞ YAP</Text>
                  <Text style={styles.loginButtonArrow}>›</Text>
                </>
              )}
            </Pressable>

            {verificationUser && (
              <View style={styles.verificationCard}>
                <Text style={styles.verificationTitle}>
                  E-POSTA DOĞRULAMASI
                </Text>

                <Text style={styles.verificationDescription}>
                  Hesabınızı kullanabilmek için e-posta adresinizi doğrulayın.
                </Text>

                <Pressable
                  onPress={handleResendVerification}
                  disabled={loading}
                  style={styles.verificationButton}
                >
                  <Text style={styles.verificationButtonText}>
                    DOĞRULAMA E-POSTASINI YENİDEN GÖNDER
                  </Text>
                </Pressable>

                <Pressable
                  onPress={handleCheckVerification}
                  disabled={loading}
                  style={styles.checkVerificationButton}
                >
                  <Text style={styles.checkVerificationText}>
                    DOĞRULAMAYI KONTROL ET
                  </Text>
                </Pressable>
              </View>
            )}
          </View>

          <View style={styles.registerSection}>
            <Text style={styles.registerText}>Hesabın yok mu?</Text>

            <Pressable onPress={() => router.push("/kayit")}>
              <Text style={styles.registerLink}>ÜCRETSİZ HESAP OLUŞTUR</Text>
            </Pressable>
          </View>

          <View style={styles.footer}>
            <View style={styles.footerLine} />
            <Text style={styles.footerText}>
              ARABAM İLE YOLCULUĞUN DAHA KONTROLLÜ
            </Text>
          </View>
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
    container: {
      flex: 1,
      backgroundColor: COLORS.background,
    },
    keyboardContainer: {
      flex: 1,
    },
    scrollContent: {
      flexGrow: 1,
      paddingTop: scaleSize(12),
      paddingBottom: scaleSize(35),
    },
    backButton: {
      width: scaleSize(42),
      height: scaleSize(42),
      borderRadius: scaleSize(13),
      backgroundColor: COLORS.surface,
      alignItems: "center",
      justifyContent: "center",
    },
    backButtonText: {
      color: COLORS.text,
      fontSize: scaleFont(32),
      lineHeight: scaleSize(36),
      marginTop: scaleSize(-4),
    },
    brandSection: {
      alignItems: "center",
      marginTop: scaleSize(12),
      marginBottom: scaleSize(25),
    },
    brandIcon: {
      width: scaleSize(70),
      height: scaleSize(70),
      borderRadius: scaleSize(22),
      backgroundColor: COLORS.surface,
      borderWidth: 1,
      borderColor: COLORS.border,
      alignItems: "center",
      justifyContent: "center",
      marginBottom: scaleSize(10),
    },
    brandIconText: {
      fontSize: scaleFont(34),
    },
    brandName: {
      color: COLORS.text,
      fontFamily: "Oswald-Bold",
      fontSize: scaleFont(30),
      letterSpacing: scaleSize(3),
    },
    brandSubtitle: {
      color: COLORS.primary,
      fontFamily: "Oswald-Medium",
      fontSize: scaleFont(10),
      letterSpacing: scaleSize(2),
      marginTop: scaleSize(2),
    },
    headingSection: {
      marginBottom: scaleSize(20),
    },
    heading: {
      color: COLORS.text,
      fontFamily: "Oswald-Bold",
      fontSize: scaleFont(25),
      letterSpacing: scaleSize(0.5),
    },
    description: {
      color: COLORS.muted,
      fontFamily: "Oswald-Regular",
      fontSize: scaleFont(13),
      lineHeight: scaleSize(21),
      marginTop: scaleSize(5),
    },
    formCard: {
      backgroundColor: COLORS.surface,
      borderWidth: 1,
      borderColor: COLORS.border,
      borderRadius: scaleSize(18),
      padding: scaleSize(17),
    },
    inputLabel: {
      color: COLORS.text,
      fontFamily: "Oswald-Medium",
      fontSize: scaleFont(12),
      letterSpacing: scaleSize(0.8),
      marginBottom: scaleSize(8),
    },
    inputContainer: {
      minHeight: scaleSize(53),
      flexDirection: "row",
      alignItems: "center",
      backgroundColor: COLORS.background,
      borderWidth: 1,
      borderColor: COLORS.border,
      borderRadius: scaleSize(12),
      paddingHorizontal: scaleSize(13),
      marginBottom: scaleSize(19),
    },
    inputIcon: {
      color: COLORS.primary,
      fontSize: scaleFont(17),
      width: scaleSize(25),
    },
    input: {
      flex: 1,
      color: COLORS.text,
      fontFamily: "Oswald-Regular",
      fontSize: scaleFont(14),
      paddingVertical: scaleSize(12),
    },
    passwordLabelRow: {
      flexDirection: "row",
      justifyContent: "space-between",
      alignItems: "center",
    },
    forgotPassword: {
      color: COLORS.primary,
      fontFamily: "Oswald-Medium",
      fontSize: scaleFont(11),
      marginBottom: scaleSize(8),
    },
    eyeButton: {
      paddingVertical: scaleSize(8),
      paddingLeft: scaleSize(8),
    },
    eyeText: {
      color: COLORS.primary,
      fontFamily: "Oswald-Medium",
      fontSize: scaleFont(10),
    },
    loginButton: {
      minHeight: scaleSize(54),
      flexDirection: "row",
      alignItems: "center",
      justifyContent: "center",
      backgroundColor: COLORS.primary,
      borderRadius: scaleSize(13),
      marginTop: scaleSize(5),
      paddingHorizontal: scaleSize(16),
    },
    loginButtonText: {
      color: "#FFFFFF",
      fontFamily: "Oswald-Bold",
      fontSize: scaleFont(16),
      letterSpacing: scaleSize(1.2),
    },
    loginButtonArrow: {
      position: "absolute",
      right: scaleSize(17),
      color: "#FFFFFF",
      fontSize: scaleFont(27),
      lineHeight: scaleSize(30),
    },
    disabledButton: {
      opacity: 0.65,
    },
    buttonPressed: {
      opacity: 0.75,
      transform: [{ scale: 0.98 }],
    },
    verificationCard: {
      backgroundColor: COLORS.background,
      borderWidth: 1,
      borderColor: COLORS.primary,
      borderRadius: scaleSize(12),
      padding: scaleSize(13),
      marginTop: scaleSize(17),
    },
    verificationTitle: {
      color: COLORS.primary,
      fontFamily: "Oswald-Bold",
      fontSize: scaleFont(13),
      letterSpacing: scaleSize(0.5),
    },
    verificationDescription: {
      color: COLORS.muted,
      fontFamily: "Oswald-Regular",
      fontSize: scaleFont(12),
      lineHeight: scaleSize(19),
      marginTop: scaleSize(5),
      marginBottom: scaleSize(12),
    },
    verificationButton: {
      minHeight: scaleSize(42),
      alignItems: "center",
      justifyContent: "center",
      backgroundColor: COLORS.surfaceLight,
      borderRadius: scaleSize(9),
      paddingHorizontal: scaleSize(8),
    },
    verificationButtonText: {
      color: COLORS.primary,
      fontFamily: "Oswald-Medium",
      fontSize: scaleFont(11),
      textAlign: "center",
    },
    checkVerificationButton: {
      alignItems: "center",
      paddingVertical: scaleSize(12),
    },
    checkVerificationText: {
      color: COLORS.text,
      fontFamily: "Oswald-Medium",
      fontSize: scaleFont(11),
    },
    registerSection: {
      alignItems: "center",
      marginTop: scaleSize(25),
    },
    registerText: {
      color: COLORS.muted,
      fontFamily: "Oswald-Regular",
      fontSize: scaleFont(12),
    },
    registerLink: {
      color: COLORS.primary,
      fontFamily: "Oswald-Bold",
      fontSize: scaleFont(13),
      letterSpacing: scaleSize(0.5),
      marginTop: scaleSize(5),
    },
    footer: {
      alignItems: "center",
      marginTop: "auto",
      paddingTop: scaleSize(35),
    },
    footerLine: {
      width: "100%",
      height: 1,
      backgroundColor: COLORS.border,
      marginBottom: scaleSize(13),
    },
    footerText: {
      color: COLORS.muted,
      fontFamily: "Oswald-Regular",
      fontSize: scaleFont(9),
      letterSpacing: scaleSize(1),
      textAlign: "center",
    },
  });
