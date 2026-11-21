"use client";

import React from "react";

export type BadgeTone = "neutral" | "primary" | "success" | "warning" | "danger";

interface StatusBadgeProps {
  label: string;
  tone?: BadgeTone;
}

export const StatusBadge: React.FC<StatusBadgeProps> = ({
  label,
  tone = "neutral",
}) => {
  const toneStyles: Record<BadgeTone, React.CSSProperties> = {
    neutral: {
      backgroundColor: "var(--sbt-subtle-bg)",
      color: "var(--sbt-text-muted)",
      borderColor: "var(--sbt-border)",
    },
    primary: {
      backgroundColor: "var(--sbt-subtle-bg)",
      color: "var(--sbt-primary)",
      borderColor: "var(--sbt-primary)",
    },
    success: {
      backgroundColor: "var(--sbt-success-bg)",
      color: "var(--sbt-success)",
      borderColor: "var(--sbt-success)",
    },
    warning: {
      backgroundColor: "var(--sbt-warning-bg)",
      color: "var(--sbt-warning)",
      borderColor: "var(--sbt-warning)",
    },
    danger: {
      backgroundColor: "var(--sbt-danger-bg)",
      color: "var(--sbt-danger)",
      borderColor: "var(--sbt-danger)",
    },
  };

  return (
    <span
      style={{
        ...toneStyles[tone],
        borderRadius: "var(--sbt-pill-radius)",
      }}
      className="inline-flex items-center border px-2.5 py-0.5 text-[11px] font-semibold whitespace-nowrap"
    >
      {label}
    </span>
  );
};