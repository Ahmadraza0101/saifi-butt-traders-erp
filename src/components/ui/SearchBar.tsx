"use client";

import React, { useEffect, useMemo, useRef, useState } from "react";
import { Check, ChevronDown, Search, X } from "lucide-react";

interface SearchBarProps {
  value: string;
  onChange: (value: string) => void;
  placeholder?: string;
  className?: string;
}

export const SearchBar: React.FC<SearchBarProps> = ({
  value,
  onChange,
  placeholder = "Search...",
  className = "",
}) => {
  const [hovered, setHovered] = useState(false);
  const [focused, setFocused] = useState(false);

  return (
    <div
      onMouseEnter={() => setHovered(true)}
      onMouseLeave={() => setHovered(false)}
      style={{
        backgroundColor: focused
          ? "var(--sbt-card-bg)"
          : hovered
            ? "var(--sbt-subtle-bg)"
            : "var(--sbt-input-bg)",
        borderColor: focused
          ? "var(--sbt-primary)"
          : hovered
            ? "var(--sbt-primary)"
            : "var(--sbt-border)",
        boxShadow: focused
          ? "0 0 0 2px rgba(59, 130, 246, 0.2)"
          : hovered
            ? "0 0 0 1px rgba(59, 130, 246, 0.15)"
            : "none",
        borderRadius: "var(--sbt-input-radius)",
      }}
      className={`relative flex items-center border transition-all duration-150 ${className}`}
    >
      <Search
        style={{
          color: focused ? "var(--sbt-primary)" : "var(--sbt-text-muted)",
        }}
        className="pointer-events-none ml-3 h-3.5 w-3.5 shrink-0 transition-colors"
      />
      <input
        type="text"
        value={value}
        onChange={(e) => onChange(e.target.value)}
        onFocus={() => setFocused(true)}
        onBlur={() => setFocused(false)}
        placeholder={placeholder}
        style={{ color: "var(--sbt-text-main)" }}
        className="w-full bg-transparent px-2.5 py-2 text-xs focus:outline-none"
      />
      {value.length > 0 && (
        <button
          type="button"
          onClick={() => onChange("")}
          aria-label="Clear search"
          style={{ color: "var(--sbt-text-muted)" }}
          className="pr-2.5 hover:opacity-80 cursor-pointer"
        >
          <X className="h-3.5 w-3.5" />
        </button>
      )}
    </div>
  );
};

export interface DropdownOption {
  value: string;
  label: string;
  code?: string;
}

interface SearchSelectDropdownProps {
  value: string;
  selectedValue?: string;
  options: DropdownOption[];
  placeholder?: string;
  emptyMessage?: string;
  ariaLabel?: string;
  className?: string;
  onChange: (text: string) => void;
  onSelectOption?: (option: DropdownOption) => void;
  onSubmitEnter?: () => void;
}

export const SearchSelectDropdown: React.FC<SearchSelectDropdownProps> = ({
  value,
  selectedValue = "",
  options,
  placeholder = "Search...",
  emptyMessage = "No matching items",
  ariaLabel = "Searchable dropdown",
  className = "",
  onChange,
  onSelectOption,
  onSubmitEnter,
}) => {
  const [open, setOpen] = useState(false);
  const [hovered, setHovered] = useState(false);
  const [focused, setFocused] = useState(false);
  const [hoveredOptionValue, setHoveredOptionValue] = useState<string | null>(
    null
  );
  const containerRef = useRef<HTMLDivElement | null>(null);

  const filteredOptions = useMemo(() => {
    const q = value.trim().toLowerCase();
    if (!q) return options;
    return options.filter(
      (opt) =>
        opt.label.toLowerCase().includes(q) ||
        opt.value.toLowerCase().includes(q) ||
        (opt.code ? opt.code.toLowerCase().includes(q) : false)
    );
  }, [options, value]);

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

  const isBoxActive = open || focused;

  return (
    <div ref={containerRef} className={`relative w-full min-w-0 ${className}`}>
      <div
        onMouseEnter={() => setHovered(true)}
        onMouseLeave={() => setHovered(false)}
        style={{
          backgroundColor: isBoxActive
            ? "var(--sbt-card-bg)"
            : hovered
              ? "var(--sbt-subtle-bg)"
              : "var(--sbt-input-bg)",
          borderColor: isBoxActive
            ? "var(--sbt-primary)"
            : hovered
              ? "var(--sbt-primary)"
              : "var(--sbt-border)",
          boxShadow: isBoxActive
            ? "0 0 0 2px rgba(59, 130, 246, 0.2)"
            : hovered
              ? "0 0 0 1px rgba(59, 130, 246, 0.15)"
              : "none",
          borderRadius: "var(--sbt-input-radius)",
        }}
        className="relative flex items-center w-full border transition-all duration-150"
      >
        <input
          type="text"
          aria-label={ariaLabel}
          value={value}
          onFocus={() => {
            setFocused(true);
            setOpen(true);
          }}
          onBlur={() => setFocused(false)}
          onChange={(e) => {
            onChange(e.target.value);
            setOpen(true);
          }}
          onKeyDown={(e) => {
            if (e.key === "Enter") {
              e.preventDefault();
              setOpen(false);
              onSubmitEnter?.();
            }
          }}
          placeholder={placeholder}
          style={{ color: "var(--sbt-text-main)" }}
          className="w-full bg-transparent px-3 py-2 pr-8 text-xs focus:outline-none"
        />

        <button
          type="button"
          aria-label="Toggle dropdown options"
          onClick={() => setOpen((prev) => !prev)}
          style={{
            color: isBoxActive ? "var(--sbt-primary)" : "var(--sbt-text-muted)",
          }}
          className="absolute right-2.5 h-6 w-6 inline-flex items-center justify-center cursor-pointer transition-colors"
        >
          <ChevronDown
            className={`h-3.5 w-3.5 transition-transform duration-150 ${
              open ? "rotate-180" : ""
            }`}
          />
        </button>
      </div>

      {open && (
        <div
          role="listbox"
          aria-label={ariaLabel}
          style={{
            backgroundColor: "var(--sbt-card-bg)",
            border: "1px solid var(--sbt-border)",
            borderRadius: "var(--sbt-input-radius)",
            boxShadow: "0 10px 25px rgba(0, 0, 0, 0.28)",
          }}
          className="absolute left-0 right-0 top-[calc(100%+4px)] z-30 max-h-48 overflow-y-auto p-1 space-y-0.5"
        >
          {filteredOptions.length === 0 ? (
            <div
              style={{ color: "var(--sbt-text-muted)" }}
              className="px-3 py-2 text-xs text-center"
            >
              {emptyMessage}
            </div>
          ) : (
            filteredOptions.map((opt) => {
              const isSelected = opt.value === selectedValue;
              const isHovered = hoveredOptionValue === opt.value;

              return (
                <button
                  key={opt.value}
                  type="button"
                  role="option"
                  aria-selected={isSelected}
                  onMouseEnter={() => setHoveredOptionValue(opt.value)}
                  onMouseLeave={() => setHoveredOptionValue(null)}
                  onClick={() => {
                    onChange(opt.label);
                    onSelectOption?.(opt);
                    setOpen(false);
                  }}
                  style={{
                    backgroundColor: isSelected
                      ? "var(--sbt-primary)"
                      : isHovered
                        ? "var(--sbt-subtle-bg)"
                        : "transparent",
                    color: isSelected
                      ? "var(--sbt-primary-text, #ffffff)"
                      : "var(--sbt-text-main)",
                    border:
                      !isSelected && isHovered
                        ? "1px solid var(--sbt-primary)"
                        : "1px solid transparent",
                    borderRadius: "var(--sbt-input-radius)",
                  }}
                  className="w-full px-3 py-1.5 text-xs flex items-center justify-between gap-2 text-left cursor-pointer transition-colors"
                >
                  <span className="truncate font-medium">
                    {opt.code ? (
                      <>
                        <span className="font-mono">{opt.code}</span> -{" "}
                        {opt.label}
                      </>
                    ) : (
                      opt.label
                    )}
                  </span>
                  {isSelected && <Check className="h-3.5 w-3.5 shrink-0" />}
                </button>
              );
            })
          )}
        </div>
      )}
    </div>
  );
};