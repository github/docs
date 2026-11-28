type Swatch = { light: string; dark: string };

export const themeColors: {
  primary: Swatch;
  primaryDeep: Swatch;
  primaryText: Swatch;
  onPrimary: Swatch;
  primarySoft: Swatch;
  copperLight: Swatch;
  background: Swatch;
  surface: Swatch;
  surfaceAlt: Swatch;
  foreground: Swatch;
  muted: Swatch;
  border: Swatch;
  brand: Swatch;
  brandDeep: Swatch;
  brandLine: Swatch;
  onBrand: Swatch;
  onBrandMuted: Swatch;
  success: Swatch;
  successSoft: Swatch;
  warning: Swatch;
  warningSoft: Swatch;
  error: Swatch;
  errorSoft: Swatch;
  qrLight: Swatch;
};

declare const themeConfig: {
  themeColors: typeof themeColors;
};

export default themeConfig;
