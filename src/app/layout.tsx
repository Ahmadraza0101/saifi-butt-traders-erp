import type { Metadata } from "next";
import React from "react";
import { getThemeCssVariables, THEME_CONFIG } from "@/config/theme.config";
import { urduFont } from "@/fonts";
import "./globals.css";

export const metadata: Metadata = {
  title: `${THEME_CONFIG.brand.name} — Business Management System`,
  description: THEME_CONFIG.brand.subtitle,
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  const themeVars = getThemeCssVariables(
    THEME_CONFIG.defaultMode,
    THEME_CONFIG
  ) as React.CSSProperties;

  return (
    <html lang="en" className={urduFont.variable}>
      <body
        style={{
          ...themeVars,
          backgroundColor: "var(--sbt-page-bg)",
          color: "var(--sbt-text-main)",
          fontFamily: "var(--sbt-font-family)",
          fontSize: "var(--sbt-font-size)",
        }}
        className="min-h-screen antialiased"
      >
        {children}
      </body>
    </html>
  );
}