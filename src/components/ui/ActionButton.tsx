"use client";

import React from "react";

type ButtonVariant = "primary" | "secondary" | "success" | "danger" | "ghost";

interface ActionButtonProps
  extends React.ButtonHTMLAttributes<HTMLButtonElement> {
  variant?: ButtonVariant;
  icon?: React.ReactNode;
  fullWidth?: boolean;
}

export const ActionButton: React.FC<ActionButtonProps> = ({
  variant = "primary",
  icon,
  fullWidth = false,
  children,
  className = "",
  style,
  type = "button",
  ...rest
}) => {
  const variantStyles: Record<ButtonVariant, React.CSSProperties> = {
    primary: {
      backgroundColor: "var(--sbt-primary)",
      color: "var(--sbt-primary-text)",
      borderColor: "var(--sbt-primary)",
    },
    secondary: {
      backgroundColor: "var(--sbt-subtle-bg)",
      color: "var(--sbt-text-main)",
      borderColor: "var(--sbt-border)",
    },
    success: {
      backgroundColor: "var(--sbt-success)",
      color: "#FFFFFF",
      borderColor: "var(--sbt-success)",
    },
    danger: {
      backgroundColor: "transparent",
      color: "var(--sbt-danger)",
      borderColor: "transparent",
    },
    ghost: {
      backgroundColor: "transparent",
      color: "var(--sbt-text-muted)",
      borderColor: "var(--sbt-border)",
    },
  };

  return (
    <button
      type={type}
      style={{
        ...variantStyles[variant],
        borderRadius: "var(--sbt-input-radius)",
        ...style,
      }}
      className={`inline-flex items-center justify-center gap-1.5 border px-3.5 py-2 text-xs font-semibold whitespace-nowrap transition hover:opacity-90 disabled:opacity-50 ${
        fullWidth ? "w-full" : ""
      } ${className}`}
      {...rest}
    >
      {icon}
      {children}
    </button>
  );
};