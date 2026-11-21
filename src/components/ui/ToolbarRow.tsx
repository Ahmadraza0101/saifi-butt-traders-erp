"use client";

import React from "react";

interface ToolbarRowProps {
  left?: React.ReactNode;
  right?: React.ReactNode;
}

export const ToolbarRow: React.FC<ToolbarRowProps> = ({ left, right }) => {
  return (
    <div className="flex flex-wrap items-center justify-between gap-3">
      <div className="flex flex-wrap items-center gap-2.5 flex-1 min-w-[220px]">
        {left}
      </div>
      {right && (
        <div className="flex flex-wrap items-center gap-2 shrink-0">
          {right}
        </div>
      )}
    </div>
  );
};