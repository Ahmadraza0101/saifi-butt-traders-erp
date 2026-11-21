export type ThemeMode = "light" | "dark";

export interface ThemePalette {
  primary: string;
  primaryHover: string;
  primaryText: string;
  navbarBg: string;
  navbarText: string;
  navbarMutedText: string;
  navbarBorder: string;
  pageBg: string;
  cardBg: string;
  subtleBg: string;
  inputBg: string;
  border: string;
  textMain: string;
  textMuted: string;
  success: string;
  successBg: string;
  warning: string;
  warningBg: string;
  danger: string;
  dangerBg: string;
}

export interface ThemeConfig {
  brand: {
    name: string;
    subtitle: string;
  };
  defaultMode: ThemeMode;
  palettes: Record<ThemeMode, ThemePalette>;
  shape: {
    borderRadius: string;
    inputRadius: string;
    pillRadius: string;
  };
  typography: {
    fontFamily: string;
    baseFontSize: string;
  };
  layout: {
    containerMaxWidth: string;
    navbarHeight: string;
    cardPadding: string;
    sectionGap: string;
  };
}

// SIRF IS FILE KO EDIT KAREIN TO POORI APP KA LIGHT / DARK UI BADAL JAYEGA
export const THEME_CONFIG: ThemeConfig = {
  brand: {
    name: "Saifi Butt Traders",
    subtitle: "Wholesale • Retail • Distribution",
  },
  defaultMode: "dark",
  palettes: {
    light: {
      primary: "#1D4ED8",
      primaryHover: "#1E40AF",
      primaryText: "#FFFFFF",
      navbarBg: "#FFFFFF",
      navbarText: "#0F172A",
      navbarMutedText: "#475569",
      navbarBorder: "#E2E8F0",
      pageBg: "#F1F5F9",
      cardBg: "#FFFFFF",
      subtleBg: "#F8FAFC",
      inputBg: "#FFFFFF",
      border: "#E2E8F0",
      textMain: "#0F172A",
      textMuted: "#64748B",
      success: "#15803D",
      successBg: "#F0FDF4",
      warning: "#B45309",
      warningBg: "#FFFBEB",
      danger: "#B91C1C",
      dangerBg: "#FEF2F2",
    },
    dark: {
      primary: "#3B82F6",
      primaryHover: "#2563EB",
      primaryText: "#FFFFFF",
      navbarBg: "#090D16",
      navbarText: "#F8FAFC",
      navbarMutedText: "#94A3B8",
      navbarBorder: "rgba(255, 255, 255, 0.08)",
      pageBg: "#0B1120",
      cardBg: "#111827",
      subtleBg: "#1E293B",
      inputBg: "#0F172A",
      border: "#263244",
      textMain: "#F1F5F9",
      textMuted: "#94A3B8",
      success: "#22C55E",
      successBg: "rgba(34, 197, 94, 0.12)",
      warning: "#F59E0B",
      warningBg: "rgba(245, 158, 11, 0.12)",
      danger: "#EF4444",
      dangerBg: "rgba(239, 68, 68, 0.12)",
    },
  },
  shape: {
    borderRadius: "10px",
    inputRadius: "8px",
    pillRadius: "9999px",
  },
  typography: {
    fontFamily:
      "'Inter', system-ui, -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, sans-serif",
    baseFontSize: "14px",
  },
  layout: {
    containerMaxWidth: "1440px",
    navbarHeight: "52px",
    cardPadding: "20px",
    sectionGap: "20px",
  },
};

export function getThemePalette(
  mode: ThemeMode = THEME_CONFIG.defaultMode
): ThemePalette {
  return THEME_CONFIG.palettes[mode] ?? THEME_CONFIG.palettes.dark;
}

export function getThemeCssVariables(
  mode: ThemeMode = THEME_CONFIG.defaultMode,
  theme: ThemeConfig = THEME_CONFIG
): Record<string, string> {
  const palette = theme.palettes[mode] ?? theme.palettes.dark;

  return {
    "--sbt-primary": palette.primary,
    "--sbt-primary-hover": palette.primaryHover,
    "--sbt-primary-text": palette.primaryText,
    "--sbt-navbar-bg": palette.navbarBg,
    "--sbt-navbar-text": palette.navbarText,
    "--sbt-navbar-muted": palette.navbarMutedText,
    "--sbt-navbar-border": palette.navbarBorder,
    "--sbt-page-bg": palette.pageBg,
    "--sbt-card-bg": palette.cardBg,
    "--sbt-subtle-bg": palette.subtleBg,
    "--sbt-input-bg": palette.inputBg,
    "--sbt-border": palette.border,
    "--sbt-text-main": palette.textMain,
    "--sbt-text-muted": palette.textMuted,
    "--sbt-success": palette.success,
    "--sbt-success-bg": palette.successBg,
    "--sbt-warning": palette.warning,
    "--sbt-warning-bg": palette.warningBg,
    "--sbt-danger": palette.danger,
    "--sbt-danger-bg": palette.dangerBg,
    "--sbt-radius": theme.shape.borderRadius,
    "--sbt-input-radius": theme.shape.inputRadius,
    "--sbt-pill-radius": theme.shape.pillRadius,
    "--sbt-font-family": theme.typography.fontFamily,
    "--sbt-font-size": theme.typography.baseFontSize,
    "--sbt-max-width": theme.layout.containerMaxWidth,
    "--sbt-navbar-height": theme.layout.navbarHeight,
    "--sbt-card-padding": theme.layout.cardPadding,
    "--sbt-section-gap": theme.layout.sectionGap,
  };
}