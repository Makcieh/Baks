"use client";

import { useEffect, useState } from "react";
import { generateQrDataUrl } from "@/lib/qr";
import { cn } from "@/lib/format";

export function QrCodeImage({
  value,
  size = 240,
  className,
  alt = "QR code",
}: {
  value: string;
  size?: number;
  className?: string;
  alt?: string;
}) {
  const [src, setSrc] = useState<string | null>(null);

  useEffect(() => {
    let active = true;
    if (!value) {
      setSrc(null);
      return;
    }
    generateQrDataUrl(value, Math.max(160, size))
      .then((url) => {
        if (active) setSrc(url);
      })
      .catch(() => {
        if (active) setSrc(null);
      });
    return () => {
      active = false;
    };
  }, [value, size]);

  if (!src) {
    return (
      <div
        className={cn(
          "aspect-square animate-pulse rounded-lg bg-linen-deep",
          className
        )}
        aria-label="Generating QR code"
      />
    );
  }

  return (
    // eslint-disable-next-line @next/next/no-img-element
    <img
      src={src}
      alt={alt}
      className={cn("aspect-square h-auto w-full object-contain", className)}
      style={{ imageRendering: "pixelated" }}
    />
  );
}
