import { images } from "@/constants/images";
import { useResponsiveLayout } from "@/hooks/useResponsiveLayout";
import { useEffect, useRef } from "react";
import {
  Animated,
  Easing,
  Image,
  StatusBar,
  StyleSheet,
  Text,
  View,
} from "react-native";

interface SplashProps {
  onFinish?: () => void;
}

export default function Splash({ onFinish }: SplashProps) {
  const { scale, scaleSize, scaleFont } = useResponsiveLayout();
  const styles = createStyles(scaleSize, scaleFont);

  const carOpacity = useRef(new Animated.Value(0)).current;
  const carTranslateY = useRef(new Animated.Value(scaleSize(35))).current;
  const logoOpacity = useRef(new Animated.Value(0)).current;
  const logoTranslateY = useRef(new Animated.Value(scaleSize(18))).current;
  const lightOpacity = useRef(new Animated.Value(0)).current;
  const loadingProgress = useRef(new Animated.Value(0)).current;
  const glow = useRef(new Animated.Value(0.35)).current;

  useEffect(() => {
    const entrance = Animated.sequence([
      Animated.parallel([
        Animated.timing(carOpacity, {
          toValue: 1,
          duration: 1100,
          easing: Easing.out(Easing.ease),
          useNativeDriver: true,
        }),
        Animated.timing(carTranslateY, {
          toValue: 0,
          duration: 1100,
          easing: Easing.out(Easing.ease),
          useNativeDriver: true,
        }),
      ]),
      Animated.timing(lightOpacity, {
        toValue: 1,
        duration: 550,
        useNativeDriver: true,
      }),
      Animated.parallel([
        Animated.timing(logoOpacity, {
          toValue: 1,
          duration: 800,
          useNativeDriver: true,
        }),
        Animated.timing(logoTranslateY, {
          toValue: 0,
          duration: 800,
          easing: Easing.out(Easing.ease),
          useNativeDriver: true,
        }),
      ]),
    ]);

    entrance.start();

    const lightAnimation = Animated.loop(
      Animated.sequence([
        Animated.timing(glow, {
          toValue: 1,
          duration: 900,
          useNativeDriver: true,
        }),
        Animated.timing(glow, {
          toValue: 0.35,
          duration: 900,
          useNativeDriver: true,
        }),
      ]),
    );

    lightAnimation.start();

    const loadingAnimation = Animated.timing(loadingProgress, {
      toValue: 1,
      duration: 3600,
      easing: Easing.inOut(Easing.ease),
      useNativeDriver: false,
    });

    loadingAnimation.start(({ finished }) => {
      if (finished) {
        onFinish?.();
      }
    });

    return () => {
      entrance.stop();
      lightAnimation.stop();
      loadingAnimation.stop();
    };
  }, [onFinish]);

  const loadingWidth = loadingProgress.interpolate({
    inputRange: [0, 1],
    outputRange: ["0%", "100%"],
  });

  return (
    <View style={styles.container}>
      <StatusBar hidden />
      <View style={styles.backgroundGlow} />
      <View style={styles.topGlow} />

      <View style={styles.topSection}>
        <View style={styles.brandLine} />
        <Text style={styles.topText}>PREMIUM AUTOMOTIVE EXPERIENCE</Text>
      </View>

      <View style={styles.carSection}>
        <Animated.View
          style={[
            styles.carContainer,
            {
              opacity: carOpacity,
              transform: [{ translateY: carTranslateY }, { scale }],
            },
          ]}
        >
          <Animated.View style={[styles.leftBeam, { opacity: lightOpacity }]} />

          <Animated.View
            style={[styles.rightBeam, { opacity: lightOpacity }]}
          />

          <Image
            source={images.car}
            style={styles.carImage}
            resizeMode="contain"
          />

          <Animated.View style={[styles.carReflection, { opacity: glow }]} />
        </Animated.View>
      </View>

      <Animated.View
        style={[
          styles.logoSection,
          {
            opacity: logoOpacity,
            transform: [{ translateY: logoTranslateY }],
          },
        ]}
      >
        <Text style={styles.logoText}>
          ARABAM<Text style={styles.logoDot}>.</Text>
        </Text>

        <Text style={styles.slogan}>ARACINIZIN DİJİTAL DÜNYASI</Text>
      </Animated.View>

      <View style={styles.bottomSection}>
        <View style={styles.loadingTrack}>
          <Animated.View style={[styles.loadingBar, { width: loadingWidth }]} />
        </View>

        <Text style={styles.loadingText}>HAZIRLANIYOR...</Text>
        <Text style={styles.versionText}>ARABAM • PREMIUM</Text>
      </View>
    </View>
  );
}

const createStyles = (
  scaleSize: (value: number) => number,
  scaleFont: (value: number) => number,
) =>
  StyleSheet.create({
    container: {
      flex: 1,
      backgroundColor: "#061326",
      alignItems: "center",
      justifyContent: "center",
      overflow: "hidden",
    },

    backgroundGlow: {
      position: "absolute",
      width: scaleSize(330),
      height: scaleSize(330),
      borderRadius: scaleSize(165),
      backgroundColor: "#073B75",
      opacity: 0.18,
      top: "25%",
    },

    topGlow: {
      position: "absolute",
      width: scaleSize(220),
      height: scaleSize(220),
      borderRadius: scaleSize(110),
      backgroundColor: "#087CFF",
      opacity: 0.07,
      top: scaleSize(-120),
    },

    topSection: {
      position: "absolute",
      top: "12%",
      alignItems: "center",
    },

    brandLine: {
      width: scaleSize(38),
      height: scaleSize(3),
      borderRadius: scaleSize(5),
      backgroundColor: "#168BFF",
      marginBottom: scaleSize(13),
    },

    topText: {
      color: "#7195BC",
      fontSize: scaleFont(9),
      letterSpacing: scaleSize(3),
      fontWeight: "600",
    },

    carSection: {
      width: "100%",
      height: scaleSize(210),
      alignItems: "center",
      justifyContent: "center",
      marginTop: scaleSize(-35),
    },

    carContainer: {
      width: scaleSize(300),
      height: scaleSize(180),
      alignItems: "center",
      justifyContent: "center",
    },

    carImage: {
      width: scaleSize(250),
      height: scaleSize(180),
      resizeMode: "contain",
    },

    leftBeam: {
      position: "absolute",
      right: scaleSize(-65),
      top: scaleSize(67),
      width: scaleSize(115),
      height: scaleSize(20),
      backgroundColor: "#168BFF",
      opacity: 0.3,
      borderRadius: scaleSize(30),
      transform: [{ rotate: "-8deg" }],
    },

    rightBeam: {
      position: "absolute",
      right: scaleSize(-65),
      top: scaleSize(104),
      width: scaleSize(115),
      height: scaleSize(20),
      backgroundColor: "#168BFF",
      opacity: 0.3,
      borderRadius: scaleSize(30),
      transform: [{ rotate: "8deg" }],
    },

    carReflection: {
      position: "absolute",
      bottom: 0,
      width: scaleSize(220),
      height: scaleSize(3),
      backgroundColor: "#168BFF",
      borderRadius: scaleSize(10),
      shadowColor: "#168BFF",
      shadowOpacity: 1,
      shadowRadius: scaleSize(20),
    },

    logoSection: {
      alignItems: "center",
      marginTop: scaleSize(10),
    },

    logoText: {
      color: "#FFFFFF",
      fontSize: scaleFont(42),
      fontWeight: "900",
      letterSpacing: scaleSize(5),
    },

    logoDot: {
      color: "#168BFF",
    },

    slogan: {
      color: "#8AAAC9",
      fontSize: scaleFont(10),
      letterSpacing: scaleSize(3),
      marginTop: scaleSize(9),
    },

    bottomSection: {
      position: "absolute",
      bottom: "10%",
      width: "65%",
      alignItems: "center",
    },

    loadingTrack: {
      width: "100%",
      height: scaleSize(3),
      backgroundColor: "#1B3552",
      borderRadius: scaleSize(5),
      overflow: "hidden",
    },

    loadingBar: {
      height: scaleSize(3),
      backgroundColor: "#168BFF",
      borderRadius: scaleSize(5),
    },

    loadingText: {
      color: "#7195BC",
      fontSize: scaleFont(9),
      letterSpacing: scaleSize(3),
      marginTop: scaleSize(17),
    },

    versionText: {
      color: "#49647F",
      fontSize: scaleFont(8),
      letterSpacing: scaleSize(2),
      marginTop: scaleSize(24),
    },
  });
