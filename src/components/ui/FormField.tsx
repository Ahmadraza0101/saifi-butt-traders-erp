"use client";

import React from "react";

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
  ...rest
}) => {
  return (
    <FieldWrapper label={label} compactLabel={compactLabel}>
      <input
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

interface SelectInputProps
  extends React.SelectHTMLAttributes<HTMLSelectElement> {
  label?: string;
  compactLabel?: boolean;
  options: { value: string; label: string }[];
}

export const SelectInput: React.FC<SelectInputProps> = ({
  label,
  compactLabel = false,
  options,
  className = "",
  style,
  ...rest
}) => {
  return (
    <FieldWrapper label={label} compactLabel={compactLabel}>
      <select
        style={{
          backgroundColor: "var(--sbt-input-bg)",
          borderColor: "var(--sbt-border)",
          color: "var(--sbt-text-main)",
          borderRadius: "var(--sbt-input-radius)",
          ...style,
        }}
        className={`w-full border px-3 py-2 text-xs focus:outline-none ${className}`}
        {...rest}
      >
        {options.map((opt) => (
          <option key={opt.value} value={opt.value}>
            {opt.label}
          </option>
        ))}
      </select>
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