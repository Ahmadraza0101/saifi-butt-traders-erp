"use client";

import React from "react";
import { X } from "lucide-react";

interface ModalDialogProps {
  open: boolean;
  onClose: () => void;
  children: React.ReactNode;
  footer?: React.ReactNode;
  maxWidthClass?: string;
}

export const ModalDialog: React.FC<ModalDialogProps> = ({
  open,
  onClose,
  children,
  footer,
  maxWidthClass = "max-w-2xl",
}) => {
  if (!open) return null;

  return (
    <div
      style={{ backgroundColor: "rgba(0, 0, 0, 0.55)" }}
      className="fixed inset-0 z-50 flex items-center justify-center p-4"
      onClick={onClose}
    >
      <div
        style={{
          backgroundColor: "var(--sbt-card-bg)",
          borderColor: "var(--sbt-border)",
          borderRadius: "var(--sbt-radius)",
          color: "var(--sbt-text-main)",
        }}
        className={`relative w-full ${maxWidthClass} border shadow-xl overflow-hidden`}
        onClick={(e) => e.stopPropagation()}
      >
        <button
          type="button"
          onClick={onClose}
          aria-label="Close dialog"
          style={{
            backgroundColor: "var(--sbt-subtle-bg)",
            color: "var(--sbt-text-muted)",
            borderRadius: "var(--sbt-input-radius)",
          }}
          className="absolute top-3 right-3 inline-flex h-7 w-7 items-center justify-center hover:opacity-80"
        >
          <X className="h-4 w-4" />
        </button>

        <div className="max-h-[80vh] overflow-y-auto p-5">{children}</div>

        {footer && (
          <div
            style={{
              backgroundColor: "var(--sbt-subtle-bg)",
              borderTop: "1px solid var(--sbt-border)",
            }}
            className="flex items-center justify-end gap-2 px-5 py-3"
          >
            {footer}
          </div>
        )}
      </div>
    </div>
  );
};