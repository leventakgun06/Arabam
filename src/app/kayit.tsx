import { useAuth } from "@/context/AuthContext";
import { ThemeColors, useTheme } from "@/context/ThemeContext";
import { useResponsiveLayout } from "@/hooks/useResponsiveLayout";
import {
  registerWithEmail,
  resendVerificationEmail,
} from "@/services/authService";
import { useRouter } from "expo-router";
import { updateProfile, type User } from "firebase/auth";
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

export default function KayitScreen() {
  const router = useRouter();

  const { refreshUser } = useAuth();
  const { colors: COLORS } = useTheme();
  const { scaleFont, scaleSize, horizontalPadding } = useResponsiveLayout();

  const styles = createStyles(COLORS, scaleFont, scaleSize);

  const [fullName, setFullName] = useState("");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [confirmPassword, setConfirmPassword] = useState("");
  const [showPassword, setShowPassword] = useState(false);
  const [showConfirmPassword, setShowConfirmPassword] = useState(false);
  const [acceptedTerms, setAcceptedTerms] = useState(false);
  const [loading, setLoading] = useState(false);
  const [verificationUser, setVerificationUser] = useState<User | null>(null);

  const getAuthErrorMessage = (error: unknown) => {
    const code = (error as { code?: string })?.code;

    switch (code) {
      case "auth/email-already-in-use":
        return "Bu e-posta adresiyle zaten bir hesap oluşturulmuş.";
      case "auth/invalid-email":
        return "Geçerli bir e-posta adresi girin.";
      case "auth/weak-password":
        return "Şifreniz yeterince güçlü değil. En az 6 karakter kullanın.";
      case "auth/too-many-requests":
        return "Çok fazla deneme yapıldı. Lütfen daha sonra tekrar deneyin.";
      case "auth/network-request-failed":
        return "İnternet bağlantınızı kontrol edin.";
      default:
        return "Hesap oluşturulurken bir hata oluştu. Lütfen tekrar deneyin.";
    }
  };

  const handleRegister = async () => {
    const normalizedName = fullName.trim().replace(/\s+/g, " ");
    const normalizedEmail = email.trim().toLowerCase();

    if (!normalizedName || !normalizedEmail || !password || !confirmPassword) {
      Alert.alert("Eksik Bilgi", "Lütfen tüm alanları doldurun.");
      return;
    }

    if (normalizedName.length < 3) {
      Alert.alert("Geçersiz Bilgi", "Lütfen adınızı ve soyadınızı girin.");
      return;
    }

    if (password.length < 6) {
      Alert.alert("Geçersiz Şifre", "Şifreniz en az 6 karakter olmalıdır.");
      return;
    }

    if (password !== confirmPassword) {
      Alert.alert("Şifreler Eşleşmiyor", "Girdiğiniz şifreler aynı değil.");
      return;
    }

    if (!acceptedTerms) {
      Alert.alert(
        "Onay Gerekli",
        "Devam etmek için gizlilik ve kullanım bilgilendirmesini onaylamalısınız.",
      );
      return;
    }
    console.log("[KAYIT] İşlem başladı");
    setLoading(true);

    try {
      const user = await registerWithEmail(normalizedEmail, password);
      console.log("[KAYIT] Firebase hesabı oluşturuldu:", user.uid);

      await updateProfile(user, {
        displayName: normalizedName,
      });
      console.log("[KAYIT] Profil güncellendi");

      setVerificationUser(user);
      console.log("[KAYIT] Doğrulama ekranı açılacak");
    } catch (error) {
      console.log("[KAYIT] HATA:", error);
      Alert.alert("Kayıt Başarısız", getAuthErrorMessage(error));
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
      console.log("[DOĞRULAMA] Kontrol butonuna basıldı");

      const isVerified = await refreshUser(verificationUser);

      console.log("[DOĞRULAMA] Sonuç:", isVerified);

      if (isVerified) {
        Alert.alert(
          "Hesabınız Doğrulandı",
          "ARABAM'a hoş geldiniz. Hesabınız artık kullanıma hazır.",
          [
            {
              text: "Devam Et",
              onPress: () => router.replace("/"),
            },
          ],
        );
      } else {
        Alert.alert(
          "Henüz Doğrulanmadı",
          "E-posta adresiniz henüz doğrulanmamış. Gelen kutunuzu ve spam klasörünüzü kontrol edin.",
        );
      }
    } catch (error) {
      Alert.alert("Kontrol Başarısız", getAuthErrorMessage(error));
    } finally {
      setLoading(false);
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

          {!verificationUser ? (
            <>
              <View style={styles.headingSection}>
                <Text style={styles.heading}>ÜCRETSİZ HESAP OLUŞTUR</Text>
                <Text style={styles.description}>
                  Aracının tüm kontrollerini tek bir yerden yönetmeye başla.
                </Text>
              </View>

              <View style={styles.formCard}>
                <Text style={styles.inputLabel}>AD SOYAD</Text>

                <View style={styles.inputContainer}>
                  <Text style={styles.inputIcon}>♙</Text>
                  <TextInput
                    style={styles.input}
                    placeholder="Adınız ve soyadınız"
                    placeholderTextColor={COLORS.muted}
                    value={fullName}
                    onChangeText={setFullName}
                    autoCapitalize="words"
                    autoCorrect={false}
                    editable={!loading}
                    returnKeyType="next"
                  />
                </View>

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

                <Text style={styles.inputLabel}>ŞİFRE</Text>

                <View style={styles.inputContainer}>
                  <Text style={styles.inputIcon}>●</Text>
                  <TextInput
                    style={styles.input}
                    placeholder="En az 6 karakter"
                    placeholderTextColor={COLORS.muted}
                    value={password}
                    onChangeText={setPassword}
                    secureTextEntry={!showPassword}
                    autoCapitalize="none"
                    autoCorrect={false}
                    editable={!loading}
                    returnKeyType="next"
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

                <Text style={styles.inputLabel}>ŞİFRE TEKRAR</Text>

                <View style={styles.inputContainer}>
                  <Text style={styles.inputIcon}>●</Text>
                  <TextInput
                    style={styles.input}
                    placeholder="Şifrenizi tekrar girin"
                    placeholderTextColor={COLORS.muted}
                    value={confirmPassword}
                    onChangeText={setConfirmPassword}
                    secureTextEntry={!showConfirmPassword}
                    autoCapitalize="none"
                    autoCorrect={false}
                    editable={!loading}
                    returnKeyType="done"
                    onSubmitEditing={handleRegister}
                  />
                  <Pressable
                    onPress={() =>
                      setShowConfirmPassword((previous) => !previous)
                    }
                    style={styles.eyeButton}
                  >
                    <Text style={styles.eyeText}>
                      {showConfirmPassword ? "GİZLE" : "GÖSTER"}
                    </Text>
                  </Pressable>
                </View>

                <Pressable
                  onPress={() => setAcceptedTerms((previous) => !previous)}
                  style={styles.termsRow}
                >
                  <View
                    style={[
                      styles.checkbox,
                      acceptedTerms && styles.checkboxSelected,
                    ]}
                  >
                    {acceptedTerms && (
                      <Text style={styles.checkboxMark}>✓</Text>
                    )}
                  </View>

                  <Text style={styles.termsText}>
                    <Text style={styles.termsHighlight}>
                      Gizlilik ve veri kullanımı
                    </Text>{" "}
                    bilgilendirmesini okudum ve kabul ediyorum.
                  </Text>
                </Pressable>

                <Pressable
                  onPress={() => router.push("/ayarlar/gizlilik")}
                  style={styles.privacyLink}
                >
                  <Text style={styles.privacyLinkText}>
                    Gizlilik bilgilendirmesini incele
                  </Text>
                </Pressable>

                <Pressable
                  onPress={handleRegister}
                  disabled={loading}
                  style={({ pressed }) => [
                    styles.registerButton,
                    pressed && styles.buttonPressed,
                    loading && styles.disabledButton,
                  ]}
                >
                  {loading ? (
                    <ActivityIndicator color="#FFFFFF" />
                  ) : (
                    <>
                      <Text style={styles.registerButtonText}>
                        ÜCRETSİZ HESAP OLUŞTUR
                      </Text>
                      <Text style={styles.registerButtonArrow}>›</Text>
                    </>
                  )}
                </Pressable>
              </View>

              <View style={styles.loginSection}>
                <Text style={styles.loginText}>Zaten hesabın var mı?</Text>
                <Pressable onPress={() => router.replace("/giris")}>
                  <Text style={styles.loginLink}>GİRİŞ YAP</Text>
                </Pressable>
              </View>
            </>
          ) : (
            <View style={styles.verificationCard}>
              <View style={styles.verificationIcon}>
                <Text style={styles.verificationIconText}>✉</Text>
              </View>

              <Text style={styles.verificationTitle}>E-POSTANI DOĞRULA</Text>

              <Text style={styles.verificationDescription}>
                Hesabın oluşturuldu! Devam etmek için{" "}
                <Text style={styles.emailHighlight}>
                  {verificationUser.email}
                </Text>{" "}
                adresine gönderdiğimiz doğrulama bağlantısına tıkla.
              </Text>

              <View style={styles.infoBox}>
                <Text style={styles.infoText}>
                  E-postayı göremiyorsan spam veya gereksiz klasörünü de kontrol
                  et.
                </Text>
              </View>

              <Pressable
                onPress={handleCheckVerification}
                disabled={loading}
                style={({ pressed }) => [
                  styles.registerButton,
                  pressed && styles.buttonPressed,
                  loading && styles.disabledButton,
                ]}
              >
                {loading ? (
                  <ActivityIndicator color="#FFFFFF" />
                ) : (
                  <Text style={styles.registerButtonText}>
                    DOĞRULAMAYI KONTROL ET
                  </Text>
                )}
              </Pressable>

              <Pressable
                onPress={handleResendVerification}
                disabled={loading}
                style={styles.resendButton}
              >
                <Text style={styles.resendButtonText}>
                  DOĞRULAMA E-POSTASINI YENİDEN GÖNDER
                </Text>
              </Pressable>

              <Text style={styles.verificationNote}>
                E-posta doğrulaması tamamlanana kadar uygulama özellikleri
                kullanıma açılmaz.
              </Text>
            </View>
          )}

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
      marginTop: scaleSize(10),
      marginBottom: scaleSize(22),
    },
    brandIcon: {
      width: scaleSize(65),
      height: scaleSize(65),
      borderRadius: scaleSize(20),
      backgroundColor: COLORS.surface,
      borderWidth: 1,
      borderColor: COLORS.border,
      alignItems: "center",
      justifyContent: "center",
      marginBottom: scaleSize(8),
    },
    brandIconText: {
      fontSize: scaleFont(32),
    },
    brandName: {
      color: COLORS.text,
      fontFamily: "Oswald-Bold",
      fontSize: scaleFont(29),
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
      marginBottom: scaleSize(17),
    },
    heading: {
      color: COLORS.text,
      fontFamily: "Oswald-Bold",
      fontSize: scaleFont(23),
      letterSpacing: scaleSize(0.4),
    },
    description: {
      color: COLORS.muted,
      fontFamily: "Oswald-Regular",
      fontSize: scaleFont(13),
      lineHeight: scaleSize(20),
      marginTop: scaleSize(5),
    },
    formCard: {
      backgroundColor: COLORS.surface,
      borderWidth: 1,
      borderColor: COLORS.border,
      borderRadius: scaleSize(18),
      padding: scaleSize(16),
    },
    inputLabel: {
      color: COLORS.text,
      fontFamily: "Oswald-Medium",
      fontSize: scaleFont(11),
      letterSpacing: scaleSize(0.8),
      marginBottom: scaleSize(7),
    },
    inputContainer: {
      minHeight: scaleSize(49),
      flexDirection: "row",
      alignItems: "center",
      backgroundColor: COLORS.background,
      borderWidth: 1,
      borderColor: COLORS.border,
      borderRadius: scaleSize(11),
      paddingHorizontal: scaleSize(12),
      marginBottom: scaleSize(14),
    },
    inputIcon: {
      color: COLORS.primary,
      fontSize: scaleFont(16),
      width: scaleSize(24),
    },
    input: {
      flex: 1,
      color: COLORS.text,
      fontFamily: "Oswald-Regular",
      fontSize: scaleFont(13),
      paddingVertical: scaleSize(10),
    },
    eyeButton: {
      paddingVertical: scaleSize(8),
      paddingLeft: scaleSize(7),
    },
    eyeText: {
      color: COLORS.primary,
      fontFamily: "Oswald-Medium",
      fontSize: scaleFont(9),
    },
    termsRow: {
      flexDirection: "row",
      alignItems: "center",
      marginTop: scaleSize(3),
    },
    checkbox: {
      width: scaleSize(21),
      height: scaleSize(21),
      borderRadius: scaleSize(5),
      borderWidth: 1,
      borderColor: COLORS.muted,
      alignItems: "center",
      justifyContent: "center",
      marginRight: scaleSize(9),
    },
    checkboxSelected: {
      backgroundColor: COLORS.primary,
      borderColor: COLORS.primary,
    },
    checkboxMark: {
      color: "#FFFFFF",
      fontSize: scaleFont(14),
      fontWeight: "bold",
    },
    termsText: {
      flex: 1,
      color: COLORS.muted,
      fontFamily: "Oswald-Regular",
      fontSize: scaleFont(10),
      lineHeight: scaleSize(16),
    },
    termsHighlight: {
      color: COLORS.primary,
      fontFamily: "Oswald-Medium",
    },
    privacyLink: {
      alignSelf: "flex-start",
      marginLeft: scaleSize(30),
      marginTop: scaleSize(5),
      marginBottom: scaleSize(16),
    },
    privacyLinkText: {
      color: COLORS.primary,
      fontFamily: "Oswald-Medium",
      fontSize: scaleFont(10),
      textDecorationLine: "underline",
    },
    registerButton: {
      minHeight: scaleSize(52),
      flexDirection: "row",
      alignItems: "center",
      justifyContent: "center",
      backgroundColor: COLORS.primary,
      borderRadius: scaleSize(12),
      paddingHorizontal: scaleSize(15),
    },
    registerButtonText: {
      color: "#FFFFFF",
      fontFamily: "Oswald-Bold",
      fontSize: scaleFont(14),
      letterSpacing: scaleSize(0.8),
      textAlign: "center",
    },
    registerButtonArrow: {
      position: "absolute",
      right: scaleSize(16),
      color: "#FFFFFF",
      fontSize: scaleFont(26),
      lineHeight: scaleSize(30),
    },
    disabledButton: {
      opacity: 0.65,
    },
    buttonPressed: {
      opacity: 0.75,
      transform: [{ scale: 0.98 }],
    },
    loginSection: {
      alignItems: "center",
      marginTop: scaleSize(22),
    },
    loginText: {
      color: COLORS.muted,
      fontFamily: "Oswald-Regular",
      fontSize: scaleFont(12),
    },
    loginLink: {
      color: COLORS.primary,
      fontFamily: "Oswald-Bold",
      fontSize: scaleFont(13),
      letterSpacing: scaleSize(0.7),
      marginTop: scaleSize(5),
    },
    verificationCard: {
      backgroundColor: COLORS.surface,
      borderWidth: 1,
      borderColor: COLORS.border,
      borderRadius: scaleSize(18),
      padding: scaleSize(18),
      marginTop: scaleSize(5),
    },
    verificationIcon: {
      width: scaleSize(62),
      height: scaleSize(62),
      borderRadius: scaleSize(20),
      backgroundColor: COLORS.surfaceLight,
      alignItems: "center",
      justifyContent: "center",
      alignSelf: "center",
      marginBottom: scaleSize(15),
    },
    verificationIconText: {
      color: COLORS.primary,
      fontSize: scaleFont(29),
    },
    verificationTitle: {
      color: COLORS.text,
      fontFamily: "Oswald-Bold",
      fontSize: scaleFont(21),
      textAlign: "center",
    },
    verificationDescription: {
      color: COLORS.muted,
      fontFamily: "Oswald-Regular",
      fontSize: scaleFont(13),
      lineHeight: scaleSize(21),
      textAlign: "center",
      marginTop: scaleSize(10),
      marginBottom: scaleSize(17),
    },
    emailHighlight: {
      color: COLORS.primary,
      fontFamily: "Oswald-Medium",
    },
    infoBox: {
      backgroundColor: COLORS.background,
      borderRadius: scaleSize(10),
      padding: scaleSize(12),
      marginBottom: scaleSize(17),
    },
    infoText: {
      color: COLORS.muted,
      fontFamily: "Oswald-Regular",
      fontSize: scaleFont(11),
      lineHeight: scaleSize(18),
      textAlign: "center",
    },
    resendButton: {
      alignItems: "center",
      paddingVertical: scaleSize(15),
    },
    resendButtonText: {
      color: COLORS.primary,
      fontFamily: "Oswald-Medium",
      fontSize: scaleFont(11),
      textAlign: "center",
    },
    verificationNote: {
      color: COLORS.muted,
      fontFamily: "Oswald-Regular",
      fontSize: scaleFont(10),
      lineHeight: scaleSize(16),
      textAlign: "center",
      marginTop: scaleSize(5),
    },
    footer: {
      alignItems: "center",
      marginTop: "auto",
      paddingTop: scaleSize(30),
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
