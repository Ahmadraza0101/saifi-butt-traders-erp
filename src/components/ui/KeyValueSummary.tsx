"use client";

import React from "react";

export interface SummaryLineItem {
  label: string;
  value: string;
  bold?: boolean;
  tone?: "default" | "primary" | "success" | "danger";
}

interface KeyValueSummaryProps {
  items: SummaryLineItem[];
}

export const KeyValueSummary: React.FC<KeyValueSummaryProps> = ({ items }) => {
  const toneColor: Record<NonNullable<SummaryLineItem["tone"]>, string> = {
    default: "var(--sbt-text-main)",
    primary: "var(--sbt-primary)",
    success: "var(--sbt-success)",
    danger: "var(--sbt-danger)",
  };

  return (
    <div
      style={{
        backgroundColor: "var(--sbt-subtle-bg)",
        borderColor: "var(--sbt-border)",
        borderRadius: "var(--sbt-input-radius)",
      }}
      className="border p-3.5 space-y-2 text-xs"
    >
      {items.map((item, idx) => (
        <div
          key={`${item.label}-${idx}`}
          style={{
            borderTop: item.bold ? "1px solid var(--sbt-border)" : "none",
          }}
          className={`flex items-center justify-between gap-4 ${
            item.bold ? "pt-2 text-sm font-bold" : ""
          }`}
        >
          <span style={{ color: "var(--sbt-text-muted)" }}>{item.label}</span>
          <span
            style={{ color: toneColor[item.tone ?? "default"] }}
            className={item.bold ? "font-bold" : "font-semibold"}
          >
            {item.value}
          </span>
        </div>
      ))}
    </div>
  );
};