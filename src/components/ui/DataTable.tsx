"use client";

import React, { useState } from "react";
import { Inbox } from "lucide-react";

export interface DataTableColumn<T> {
  key: string;
  header: string;
  align?: "left" | "center" | "right";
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
  maxHeightClass?: string;
}

export function DataTable<T>({
  columns,
  data,
  getRowKey,
  emptyMessage = "No records found.",
  selectedRowKey = null,
  onRowClick,
  zebra = true,
  maxHeightClass = "max-h-[520px]",
}: DataTableProps<T>) {
  const [hoveredRowKey, setHoveredRowKey] = useState<string | null>(null);

  const alignClass: Record<"left" | "center" | "right", string> = {
    left: "text-left",
    center: "text-center",
    right: "text-right",
  };

  return (
    <div
      style={{
        backgroundColor: "var(--sbt-card-bg)",
        borderColor: "var(--sbt-border)",
        borderRadius: "var(--sbt-card-radius)",
        boxShadow: "0 8px 24px rgba(0, 0, 0, 0.14)",
      }}
      className={`w-full ${maxHeightClass} overflow-auto border relative`}
    >
      <table className="w-full border-collapse text-xs tabular-nums">
        <thead>
          <tr
            style={{
              backgroundColor: "var(--sbt-subtle-bg)",
              borderBottom: "1px solid var(--sbt-border)",
              color: "var(--sbt-text-muted)",
            }}
            className="sticky top-0 z-10"
          >
            {columns.map((col) => (
              <th
                key={col.key}
                style={{
                  borderBottom: "1px solid var(--sbt-border)",
                }}
                className={`px-3.5 py-2.5 text-[11px] font-bold uppercase tracking-wider whitespace-nowrap ${
                  alignClass[col.align ?? "center"]
                }`}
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
                  <Inbox
                    style={{ color: "var(--sbt-primary)" }}
                    className="h-4 w-4 opacity-85"
                  />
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
                      ? "color-mix(in srgb, var(--sbt-primary) 16%, var(--sbt-card-bg))"
                      : isHovered
                        ? "color-mix(in srgb, var(--sbt-primary) 8%, var(--sbt-subtle-bg))"
                        : isZebraEven
                          ? "var(--sbt-subtle-bg)"
                          : "var(--sbt-card-bg)",
                    borderBottom: "1px solid var(--sbt-border)",
                    boxShadow: isSelected
                      ? "inset 3px 0 0 var(--sbt-primary)"
                      : isHovered
                        ? "inset 2px 0 0 color-mix(in srgb, var(--sbt-primary) 70%, transparent)"
                        : "none",
                  }}
                  className={`last:border-b-0 transition-colors duration-150 ${
                    onRowClick ? "cursor-pointer" : ""
                  }`}
                >
                  {columns.map((col) => (
                    <td
                      key={col.key}
                      style={{
                        color: isSelected
                          ? "var(--sbt-text-main)"
                          : undefined,
                      }}
                      className={`px-3.5 py-2.5 align-middle font-medium ${
                        alignClass[col.align ?? "center"]
                      }`}
                    >
                      {col.render(row, idx)}
                    </td>
                  ))}
                </tr>
              );
            })
          )}
        </tbody>
      </table>
    </div>
  );
}