"use client";

import React from "react";

interface SurfaceCardProps {
  children: React.ReactNode;
  subtle?: boolean;
  dashed?: boolean;
  className?: string;
}

export const SurfaceCard: React.FC<SurfaceCardProps> = ({
  children,
  subtle = false,
  dashed = false,
  className = "",
}) => {
  return (
    <div
      style={{
        backgroundColor: subtle ? "var(--sbt-subtle-bg)" : "var(--sbt-card-bg)",
        borderColor: "var(--sbt-border)",
        borderStyle: dashed ? "dashed" : "solid",
        borderRadius: "var(--sbt-radius)",
        padding: "var(--sbt-card-padding)",
      }}
      className={`border ${className}`}
    >
      {children}
    </div>
  );
};