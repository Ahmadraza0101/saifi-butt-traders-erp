"use client";

import React, { useState } from "react";
import { Inbox } from "lucide-react";

export interface DataTableColumn<T> {
  key: string;
  header: string;
  align?: "left" | "center" | "right";
  widthClass?: string;
  render: (row: T, rowIndex: number) => React.ReactNode;
}

export interface DataTableProps<T> {
  columns: DataTableColumn<T>[];
  data: T[];
  getRowKey: (row: T, rowIndex: number) => string;
  emptyMessage?: string;
  selectedRowKey?: string | null;
  onRowClick?: (row: T, rowIndex: number) => void;
  zebra?: boolean;
  compact?: boolean;
  maxHeightClass?: string;
  footer?: React.ReactNode;
}

export function DataTable<T>({
  columns,
  data,
  getRowKey,
  emptyMessage = "No records found.",
  selectedRowKey = null,
  onRowClick,
  zebra = true,
  compact = true,
  maxHeightClass = "max-h-none",
  footer,
}: DataTableProps<T>) {
  const [hoveredRowKey, setHoveredRowKey] = useState<string | null>(null);

  const alignClass: Record<"left" | "center" | "right", string> = {
    left: "text-left",
    center: "text-center",
    right: "text-right",
  };

  const hasExplicitHeight =
    maxHeightClass &&
    maxHeightClass !== "max-h-none" &&
    !maxHeightClass.includes("overflow-visible");

  const containerOverflowClass = hasExplicitHeight
    ? "overflow-auto"
    : "overflow-x-auto overflow-y-visible";

  const headerPaddingClass = compact ? "px-2 py-1.5" : "px-3 py-2";
  const cellPaddingClass = compact ? "px-2 py-1.5" : "px-3 py-2";

  return (
    <div
      style={{
        backgroundColor: "var(--sbt-card-bg)",
        borderColor: "var(--sbt-border)",
        borderRadius: "var(--sbt-card-radius)",
        boxShadow:
          "0 4px 16px rgba(0, 0, 0, 0.12), 0 1px 2px rgba(0, 0, 0, 0.08)",
      }}
      className={`w-full ${maxHeightClass} ${containerOverflowClass} border relative`}
    >
      <table className="w-full border-collapse text-xs tabular-nums">
        <thead>
          <tr
            style={{
              backgroundColor:
                "color-mix(in srgb, var(--sbt-subtle-bg) 92%, var(--sbt-card-bg))",
              color: "var(--sbt-text-muted)",
            }}
            className="sticky top-0 z-10"
          >
            {columns.map((col, colIdx) => (
              <th
                key={col.key}
                style={{
                  borderBottom: "1px solid var(--sbt-border)",
                  borderRight:
                    colIdx < columns.length - 1
                      ? "1px solid color-mix(in srgb, var(--sbt-border) 45%, transparent)"
                      : undefined,
                }}
                className={`${headerPaddingClass} text-[10px] font-bold uppercase tracking-wider whitespace-nowrap select-none ${
                  col.widthClass ?? ""
                } ${alignClass[col.align ?? "center"]}`}
              >
                {col.header}
              </th>
            ))}
          </tr>
        </thead>

        <tbody>
          {data.length === 0 ? (
            <tr>
              <td
                colSpan={columns.length}
                style={{ color: "var(--sbt-text-muted)" }}
                className="px-4 py-10 text-center text-xs"
              >
                <div className="inline-flex flex-col items-center gap-1.5">
                  <div
                    style={{
                      backgroundColor: "var(--sbt-subtle-bg)",
                      border: "1px solid var(--sbt-border)",
                    }}
                    className="h-8 w-8 rounded-full inline-flex items-center justify-center"
                  >
                    <Inbox
                      style={{ color: "var(--sbt-primary)" }}
                      className="h-4 w-4 opacity-90"
                    />
                  </div>
                  <span className="font-medium">{emptyMessage}</span>
                </div>
              </td>
            </tr>
          ) : (
            data.map((row, idx) => {
              const rowKey = getRowKey(row, idx);
              const isSelected =
                selectedRowKey !== null && rowKey === selectedRowKey;
              const isHovered = hoveredRowKey === rowKey;
              const isZebraEven = zebra && idx % 2 === 1;
              const isLastRow = idx === data.length - 1;

              return (
                <tr
                  key={rowKey}
                  onMouseEnter={() => setHoveredRowKey(rowKey)}
                  onMouseLeave={() =>
                    setHoveredRowKey((prev) => (prev === rowKey ? null : prev))
                  }
                  onClick={onRowClick ? () => onRowClick(row, idx) : undefined}
                  style={{
                    backgroundColor: isSelected
                      ? "color-mix(in srgb, var(--sbt-primary) 15%, var(--sbt-card-bg))"
                      : isHovered
                        ? "color-mix(in srgb, var(--sbt-primary) 7%, var(--sbt-subtle-bg))"
                        : isZebraEven
                          ? "color-mix(in srgb, var(--sbt-subtle-bg) 68%, var(--sbt-card-bg))"
                          : "var(--sbt-card-bg)",
                    borderBottom: isLastRow
                      ? footer
                        ? "1px solid var(--sbt-border)"
                        : "none"
                      : "1px solid color-mix(in srgb, var(--sbt-border) 75%, transparent)",
                    boxShadow: isSelected
                      ? "inset 3px 0 0 var(--sbt-primary)"
                      : isHovered
                        ? "inset 2px 0 0 color-mix(in srgb, var(--sbt-primary) 65%, transparent)"
                        : "none",
                  }}
                  className={`transition-colors duration-150 ${
                    onRowClick ? "cursor-pointer" : ""
                  }`}
                >
                  {columns.map((col, colIdx) => (
                    <td
                      key={col.key}
                      style={{
                        color: isSelected
                          ? "var(--sbt-text-main)"
                          : undefined,
                        borderRight:
                          colIdx < columns.length - 1
                            ? "1px solid color-mix(in srgb, var(--sbt-border) 30%, transparent)"
                            : undefined,
                      }}
                      className={`${cellPaddingClass} align-middle font-medium ${
                        col.widthClass ?? ""
                      } ${alignClass[col.align ?? "center"]}`}
                    >
                      {col.render(row, idx)}
                    </td>
                  ))}
                </tr>
              );
            })
          )}
        </tbody>

        {footer && (
          <tfoot
            style={{
              backgroundColor:
                "color-mix(in srgb, var(--sbt-subtle-bg) 90%, var(--sbt-card-bg))",
              borderTop: "1px solid var(--sbt-border)",
              color: "var(--sbt-text-main)",
            }}
          >
            {footer}
          </tfoot>
        )}
      </table>
    </div>
  );
}