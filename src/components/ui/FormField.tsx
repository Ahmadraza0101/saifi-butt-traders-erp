"use client";

import React, { useEffect, useMemo, useRef, useState } from "react";
import { Check, ChevronDown } from "lucide-react";

interface FieldWrapperProps {
  label?: string;
  compactLabel?: boolean;
  children: React.ReactNode;
}

const FieldWrapper: React.FC<FieldWrapperProps> = ({
  label,
  compactLabel = false,
  children,
}) => {
  if (!label) return <>{children}</>;
  return (
    <div>
      <label
        style={{ color: "var(--sbt-text-main)" }}
        className={`block font-medium mb-1 ${
          compactLabel ? "text-[11px]" : "text-xs"
        }`}
      >
        {label}
      </label>
      {children}
    </div>
  );
};

interface TextInputProps
  extends React.InputHTMLAttributes<HTMLInputElement> {
  label?: string;
  compactLabel?: boolean;
}

export const TextInput: React.FC<TextInputProps> = ({
  label,
  compactLabel = false,
  className = "",
  style,
  onMouseEnter,
  onMouseLeave,
  onFocus,
  onBlur,
  ...rest
}) => {
  const [hovered, setHovered] = useState(false);
  const [focused, setFocused] = useState(false);

  const isActive = hovered || focused;

  return (
    <FieldWrapper label={label} compactLabel={compactLabel}>
      <input
        onMouseEnter={(e) => {
          setHovered(true);
          onMouseEnter?.(e);
        }}
        onMouseLeave={(e) => {
          setHovered(false);
          onMouseLeave?.(e);
        }}
        onFocus={(e) => {
          setFocused(true);
          onFocus?.(e);
        }}
        onBlur={(e) => {
          setFocused(false);
          onBlur?.(e);
        }}
        style={{
          backgroundColor: isActive
            ? "var(--sbt-card-bg)"
            : "var(--sbt-input-bg)",
          borderColor: isActive ? "var(--sbt-primary)" : "var(--sbt-border)",
          boxShadow: isActive
            ? "0 0 0 2px color-mix(in srgb, var(--sbt-primary) 24%, transparent)"
            : "none",
          color: "var(--sbt-text-main)",
          borderRadius: "var(--sbt-input-radius)",
          ...style,
        }}
        className={`w-full border px-3 py-2 text-xs transition-all duration-150 focus:outline-none ${className}`}
        {...rest}
      />
    </FieldWrapper>
  );
};

export interface SelectOptionItem {
  value: string;
  label: string;
}

interface SelectInputProps {
  label?: string;
  compactLabel?: boolean;
  value?: string;
  defaultValue?: string;
  placeholder?: string;
  disabled?: boolean;
  options: SelectOptionItem[];
  className?: string;
  style?: React.CSSProperties;
  "aria-label"?: string;
  onChange?: (
    e: React.ChangeEvent<HTMLSelectElement> | { target: { value: string } }
  ) => void;
}

export const SelectInput: React.FC<SelectInputProps> = ({
  label,
  compactLabel = false,
  value,
  defaultValue,
  placeholder = "Select...",
  disabled = false,
  options,
  className = "",
  style,
  "aria-label": ariaLabel,
  onChange,
}) => {
  const [open, setOpen] = useState(false);
  const [buttonHovered, setButtonHovered] = useState(false);
  const [hoveredOptionValue, setHoveredOptionValue] = useState<string | null>(
    null
  );
  const [internalValue, setInternalValue] = useState<string>(
    defaultValue ?? ""
  );
  const containerRef = useRef<HTMLDivElement | null>(null);

  const currentValue = value !== undefined ? value : internalValue;

  const selectedOption = useMemo(
    () => options.find((opt) => opt.value === currentValue) || null,
    [options, currentValue]
  );

  useEffect(() => {
    if (!open) {
      setHoveredOptionValue(null);
      return;
    }

    const handlePointerOutside = (e: MouseEvent) => {
      if (
        containerRef.current &&
        !containerRef.current.contains(e.target as Node)
      ) {
        setOpen(false);
      }
    };

    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === "Escape") {
        setOpen(false);
      }
    };

    document.addEventListener("mousedown", handlePointerOutside);
    document.addEventListener("keydown", handleKeyDown);
    return () => {
      document.removeEventListener("mousedown", handlePointerOutside);
      document.removeEventListener("keydown", handleKeyDown);
    };
  }, [open]);

  const handleSelect = (nextVal: string) => {
    if (value === undefined) {
      setInternalValue(nextVal);
    }
    onChange?.({ target: { value: nextVal } });
    setOpen(false);
  };

  const isTriggerActive = !disabled && (open || buttonHovered);

  return (
    <FieldWrapper label={label} compactLabel={compactLabel}>
      <div
        ref={containerRef}
        className={`relative w-full min-w-0 ${open ? "z-[9999]" : "z-20"}`}
      >
        <button
          type="button"
          disabled={disabled}
          aria-label={ariaLabel || label || placeholder}
          aria-expanded={open}
          onMouseEnter={() => setButtonHovered(true)}
          onMouseLeave={() => setButtonHovered(false)}
          onClick={(e) => {
            e.stopPropagation();
            if (!disabled) setOpen((prev) => !prev);
          }}
          style={{
            backgroundColor: isTriggerActive
              ? "var(--sbt-card-bg)"
              : "var(--sbt-input-bg)",
            borderColor: isTriggerActive
              ? "var(--sbt-primary)"
              : "var(--sbt-border)",
            boxShadow: isTriggerActive
              ? "0 0 0 2px color-mix(in srgb, var(--sbt-primary) 24%, transparent)"
              : "none",
            color: selectedOption
              ? "var(--sbt-text-main)"
              : "var(--sbt-text-muted)",
            borderRadius: "var(--sbt-input-radius)",
            ...style,
          }}
          className={`w-full border px-3 py-2 text-xs flex items-center justify-between gap-2 transition-all duration-150 focus:outline-none disabled:opacity-50 ${
            disabled ? "cursor-not-allowed" : "cursor-pointer"
          } ${className}`}
        >
          <span className="truncate font-medium">
            {selectedOption ? selectedOption.label : placeholder}
          </span>
          <ChevronDown
            style={{
              color: isTriggerActive
                ? "var(--sbt-primary)"
                : "var(--sbt-text-muted)",
            }}
            className={`h-3.5 w-3.5 shrink-0 transition-transform duration-150 ${
              open ? "rotate-180" : ""
            }`}
          />
        </button>

        {open && !disabled && (
          <div
            role="listbox"
            aria-label={ariaLabel || label || placeholder}
            onMouseDown={(e) => e.stopPropagation()}
            style={{
              backgroundColor: "var(--sbt-card-bg)",
              borderColor: "var(--sbt-border)",
              borderRadius: "var(--sbt-input-radius)",
              boxShadow: "0 14px 30px rgba(0, 0, 0, 0.45)",
            }}
            className="absolute left-0 right-0 top-[calc(100%+4px)] z-[9999] pointer-events-auto max-h-52 overflow-y-auto border p-1 space-y-0.5"
          >
            {options.length === 0 ? (
              <div
                style={{ color: "var(--sbt-text-muted)" }}
                className="px-3 py-2 text-xs text-center"
              >
                No options available
              </div>
            ) : (
              options.map((opt) => {
                const isSelected = opt.value === currentValue;
                const isHovered = hoveredOptionValue === opt.value;

                return (
                  <button
                    key={opt.value}
                    type="button"
                    role="option"
                    aria-selected={isSelected}
                    onMouseEnter={() => setHoveredOptionValue(opt.value)}
                    onMouseLeave={() => setHoveredOptionValue(null)}
                    onClick={(e) => {
                      e.stopPropagation();
                      handleSelect(opt.value);
                    }}
                    style={{
                      backgroundColor: isSelected
                        ? "var(--sbt-primary)"
                        : isHovered
                          ? "var(--sbt-subtle-bg)"
                          : "transparent",
                      color: isSelected
                        ? "var(--sbt-primary-text, #ffffff)"
                        : isHovered
                          ? "var(--sbt-primary)"
                          : "var(--sbt-text-main)",
                      border:
                        !isSelected && isHovered
                          ? "1px solid var(--sbt-primary)"
                          : "1px solid transparent",
                      borderRadius: "var(--sbt-input-radius)",
                    }}
                    className="w-full px-3 py-1.5 text-xs flex items-center justify-between gap-2 text-left cursor-pointer transition-all duration-150"
                  >
                    <span className="truncate font-medium">{opt.label}</span>
                    {isSelected && <Check className="h-3.5 w-3.5 shrink-0" />}
                  </button>
                );
              })
            )}
          </div>
        )}
      </div>
    </FieldWrapper>
  );
};

interface TextAreaInputProps
  extends React.TextareaHTMLAttributes<HTMLTextAreaElement> {
  label?: string;
  compactLabel?: boolean;
}

export const TextAreaInput: React.FC<TextAreaInputProps> = ({
  label,
  compactLabel = false,
  className = "",
  style,
  ...rest
}) => {
  return (
    <FieldWrapper label={label} compactLabel={compactLabel}>
      <textarea
        style={{
          backgroundColor: "var(--sbt-input-bg)",
          borderColor: "var(--sbt-border)",
          color: "var(--sbt-text-main)",
          borderRadius: "var(--sbt-input-radius)",
          ...style,
        }}
        className={`w-full border px-3 py-2 text-xs focus:outline-none ${className}`}
        {...rest}
      />
    </FieldWrapper>
  );
};

interface CheckboxFieldProps
  extends Omit<React.InputHTMLAttributes<HTMLInputElement>, "type"> {
  label: string;
}

export const CheckboxField: React.FC<CheckboxFieldProps> = ({
  label,
  className = "",
  ...rest
}) => {
  return (
    <label
      style={{ color: "var(--sbt-text-main)" }}
      className={`inline-flex items-center gap-2 text-xs font-medium cursor-pointer select-none ${className}`}
    >
      <input type="checkbox" {...rest} />
      <span>{label}</span>
    </label>
  );
};