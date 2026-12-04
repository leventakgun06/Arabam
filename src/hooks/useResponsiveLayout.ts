
import { Platform, useWindowDimensions } from "react-native";

export function useResponsiveLayout() {
  const { width, height } = useWindowDimensions();

  const isAndroid = Platform.OS === "android";
  const isIOS = Platform.OS === "ios";

  const isCompactAndroid = isAndroid && (width < 380 || height < 740);

  // Android ekran genişliğine göre ölçeklendirme.
  // Küçük telefonlarda daha kompakt, büyük telefonlarda normale yakın.
  // iOS ölçüleri kesinlikle değiştirilmez.
  const scale = isAndroid
    ? Math.max(0.75, Math.min(1, 0.8 + ((width - 360) / 300) * 0.2))
    : 1;

  const scaleSize = (value: number) =>
    isAndroid ? Math.round(value * scale) : value;

  const scaleFont = (value: number) =>
    isAndroid ? Math.max(8, Math.round(value * scale)) : value;

  const scaleSpacing = (value: number) =>
    isAndroid ? Math.round(value * scale) : value;

  return {
    width,
    height,
    isAndroid,
    isIOS,
    isCompactAndroid,
    scale,
    scaleSize,
    scaleFont,
    scaleSpacing,
    horizontalPadding: scaleSize(22),
  };
}
