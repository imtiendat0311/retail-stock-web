"use client";

import React, { useMemo } from "react";
import { encodeBarcodeBits } from "@/lib/barcode";

interface BarcodeSvgProps {
  value: string;
  height?: number;
  width?: number;
  showText?: boolean;
  className?: string;
}

export function BarcodeSvg({
  value,
  height = 38,
  width = 1.4,
  showText = true,
  className = "",
}: BarcodeSvgProps) {
  const encoded = useMemo(() => encodeBarcodeBits(value), [value]);
  const totalWidth = encoded.bits.length * width;
  const textHeight = showText ? 12 : 0;

  return (
    <svg
      xmlns="http://www.w3.org/2000/svg"
      viewBox={`0 0 ${totalWidth} ${height + textHeight}`}
      className={className}
      style={{ maxWidth: "100%", height: "auto" }}
      role="img"
      aria-label={`Barcode ${encoded.display}`}
    >
      <rect x={0} y={0} width={totalWidth} height={height + textHeight} fill="#fff" />
      {Array.from(encoded.bits).map((bit, i) =>
        bit === "1" ? (
          <rect
            key={i}
            x={i * width}
            y={0}
            width={width}
            height={height}
            fill="#000"
          />
        ) : null
      )}
      {showText && (
        <text
          x={totalWidth / 2}
          y={height + 10}
          textAnchor="middle"
          fontSize="9.5"
          fontFamily="monospace"
          fontWeight="600"
          fill="#000"
        >
          {encoded.display}
        </text>
      )}
    </svg>
  );
}
