"use client";

import React from "react";
import { Search, X } from "lucide-react";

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
  return (
    <div
      style={{
        backgroundColor: "var(--sbt-input-bg)",
        borderColor: "var(--sbt-border)",
        borderRadius: "var(--sbt-input-radius)",
      }}
      className={`relative flex items-center border ${className}`}
    >
      <Search
        style={{ color: "var(--sbt-text-muted)" }}
        className="pointer-events-none ml-3 h-3.5 w-3.5 shrink-0"
      />
      <input
        type="text"
        value={value}
        onChange={(e) => onChange(e.target.value)}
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
          className="pr-2.5 hover:opacity-80"
        >
          <X className="h-3.5 w-3.5" />
        </button>
      )}
    </div>
  );
};