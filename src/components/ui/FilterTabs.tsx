"use client";

import React from "react";

export interface FilterTabOption<T extends string = string> {
  id: T;
  label: string;
  count?: number;
}

interface FilterTabsProps<T extends string = string> {
  options: FilterTabOption<T>[];
  activeId: T;
  onChange: (id: T) => void;
}

export function FilterTabs<T extends string = string>({
  options,
  activeId,
  onChange,
}: FilterTabsProps<T>) {
  return (
    <div
      style={{
        backgroundColor: "var(--sbt-subtle-bg)",
        borderColor: "var(--sbt-border)",
        borderRadius: "var(--sbt-input-radius)",
      }}
      className="inline-flex flex-wrap items-center gap-1 border p-1"
    >
      {options.map((opt) => {
        const active = opt.id === activeId;
        return (
          <button
            key={opt.id}
            type="button"
            onClick={() => onChange(opt.id)}
            style={{
              backgroundColor: active ? "var(--sbt-primary)" : "transparent",
              color: active
                ? "var(--sbt-primary-text)"
                : "var(--sbt-text-muted)",
              borderRadius: "var(--sbt-input-radius)",
            }}
            className="inline-flex items-center gap-1.5 px-3 py-1 text-xs font-semibold whitespace-nowrap transition"
          >
            <span>{opt.label}</span>
            {typeof opt.count === "number" && (
              <span
                style={{
                  backgroundColor: active
                    ? "rgba(255,255,255,0.2)"
                    : "var(--sbt-card-bg)",
                  color: active ? "#FFFFFF" : "var(--sbt-text-main)",
                }}
                className="rounded-full px-1.5 py-0.2 text-[10px]"
              >
                {opt.count}
              </span>
            )}
          </button>
        );
      })}
    </div>
  );
}