"use client";

import React from "react";

type StatTone = "default" | "primary" | "success" | "warning" | "danger";

interface StatCardProps {
  label: string;
  value: string | number;
  subtext?: string;
  icon?: React.ReactNode;
  tone?: StatTone;
}

export const StatCard: React.FC<StatCardProps> = ({
  label,
  value,
  subtext,
  icon,
  tone = "default",
}) => {
  const toneColor: Record<StatTone, string> = {
    default: "var(--sbt-text-main)",
    primary: "var(--sbt-primary)",
    success: "var(--sbt-success)",
    warning: "var(--sbt-warning)",
    danger: "var(--sbt-danger)",
  };

  return (
    <div
      style={{
        backgroundColor: "var(--sbt-card-bg)",
        borderColor: "var(--sbt-border)",
        borderRadius: "var(--sbt-radius)",
        padding: "16px",
      }}
      className="border flex items-start justify-between gap-3"
    >
      <div className="space-y-1 min-w-0">
        <div
          style={{ color: "var(--sbt-text-muted)" }}
          className="text-[11px] font-semibold uppercase tracking-wide truncate"
        >
          {label}
        </div>
        <div
          style={{ color: toneColor[tone] }}
          className="text-lg font-bold tracking-tight truncate"
        >
          {value}
        </div>
        {subtext && (
          <div
            style={{ color: "var(--sbt-text-muted)" }}
            className="text-[11px] truncate"
          >
            {subtext}
          </div>
        )}
      </div>
      {icon && (
        <div
          style={{
            backgroundColor: "var(--sbt-subtle-bg)",
            color: toneColor[tone],
            borderRadius: "var(--sbt-input-radius)",
          }}
          className="flex h-9 w-9 shrink-0 items-center justify-center"
        >
          {icon}
        </div>
      )}
    </div>
  );
};