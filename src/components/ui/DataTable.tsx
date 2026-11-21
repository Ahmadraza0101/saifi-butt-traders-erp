"use client";

import React from "react";

export interface DataTableColumn<T> {
  key: string;
  header: string;
  align?: "left" | "center" | "right";
  render: (row: T, rowIndex: number) => React.ReactNode;
}

interface DataTableProps<T> {
  columns: DataTableColumn<T>[];
  data: T[];
  getRowKey: (row: T, rowIndex: number) => string;
  emptyMessage?: string;
}

export function DataTable<T>({
  columns,
  data,
  getRowKey,
  emptyMessage = "No records found.",
}: DataTableProps<T>) {
  const alignClass: Record<"left" | "center" | "right", string> = {
    left: "text-left",
    center: "text-center",
    right: "text-right",
  };

  return (
    <div
      style={{
        borderColor: "var(--sbt-border)",
        borderRadius: "var(--sbt-input-radius)",
      }}
      className="w-full overflow-x-auto border"
    >
      <table className="w-full border-collapse text-xs">
        <thead>
          <tr
            style={{
              backgroundColor: "var(--sbt-subtle-bg)",
              borderBottom: "1px solid var(--sbt-border)",
              color: "var(--sbt-text-muted)",
            }}
          >
            {columns.map((col) => (
              <th
                key={col.key}
                className={`px-3.5 py-2.5 font-semibold whitespace-nowrap ${
                  alignClass[col.align ?? "left"]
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
                className="px-4 py-6 text-center text-xs"
              >
                {emptyMessage}
              </td>
            </tr>
          ) : (
            data.map((row, idx) => (
              <tr
                key={getRowKey(row, idx)}
                style={{
                  backgroundColor: "var(--sbt-card-bg)",
                  borderBottom: "1px solid var(--sbt-border)",
                }}
                className="last:border-b-0"
              >
                {columns.map((col) => (
                  <td
                    key={col.key}
                    className={`px-3.5 py-2.5 align-middle ${
                      alignClass[col.align ?? "left"]
                    }`}
                  >
                    {col.render(row, idx)}
                  </td>
                ))}
              </tr>
            ))
          )}
        </tbody>
      </table>
    </div>
  );
}