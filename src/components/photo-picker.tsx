"use client";

import { useRef, useState } from "react";
import { Camera, ImagePlus, Loader2, Trash2 } from "lucide-react";
import { compressImageFile } from "@/lib/image";
import { cn } from "@/lib/format";

export function PhotoPicker({
  value,
  onChange,
  label = "Add photo",
  hint = "Saved offline & compressed automatically",
  compact = false,
  className,
}: {
  value: string | null;
  onChange: (next: string | null) => void;
  label?: string;
  hint?: string;
  compact?: boolean;
  className?: string;
}) {
  const inputRef = useRef<HTMLInputElement | null>(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function handleFile(e: React.ChangeEvent<HTMLInputElement>) {
    const file = e.target.files?.[0];
    e.target.value = "";
    if (!file) return;
    setBusy(true);
    setError(null);
    try {
      const compressed = await compressImageFile(file);
      onChange(compressed);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Could not process photo.");
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className={cn("space-y-1.5", className)}>
      <input
        ref={inputRef}
        type="file"
        accept="image/*"
        onChange={handleFile}
        className="hidden"
      />

      {value ? (
        <div
          className={cn(
            "group relative overflow-hidden rounded-xl border border-linen-border bg-linen",
            compact ? "h-28" : "h-40"
          )}
        >
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img
            src={value}
            alt="Uploaded preview"
            className="h-full w-full object-cover"
          />
          <div className="absolute inset-x-0 bottom-0 flex items-center justify-end gap-1.5 bg-gradient-to-t from-black/60 via-black/25 to-transparent p-2">
            <button
              type="button"
              onClick={() => inputRef.current?.click()}
              disabled={busy}
              className="inline-flex items-center gap-1 rounded-lg bg-white/95 px-2.5 py-1 text-xs font-medium text-ink shadow-sm hover:bg-white"
            >
              <Camera className="h-3.5 w-3.5" />
              Replace
            </button>
            <button
              type="button"
              onClick={() => onChange(null)}
              disabled={busy}
              className="inline-flex items-center gap-1 rounded-lg bg-white/95 px-2 py-1 text-xs font-medium text-rose-600 shadow-sm hover:bg-white"
              aria-label="Remove photo"
            >
              <Trash2 className="h-3.5 w-3.5" />
            </button>
          </div>
        </div>
      ) : (
        <button
          type="button"
          onClick={() => inputRef.current?.click()}
          disabled={busy}
          className={cn(
            "flex w-full items-center justify-center gap-2.5 rounded-xl border border-dashed border-linen-border-strong bg-linen/60 text-left transition hover:border-cobalt hover:bg-cobalt-soft/40",
            compact ? "px-3 py-3" : "flex-col px-4 py-6 text-center"
          )}
        >
          {busy ? (
            <Loader2 className="h-5 w-5 animate-spin text-cobalt" />
          ) : (
            <div className="flex h-9 w-9 items-center justify-center rounded-full bg-white text-cobalt shadow-xs ring-1 ring-linen-border">
              <ImagePlus className="h-4 w-4" />
            </div>
          )}
          <div>
            <p className="text-xs font-semibold text-ink">
              {busy ? "Compressing photo…" : label}
            </p>
            {!compact && (
              <p className="mt-0.5 text-[11px] text-ink-muted">{hint}</p>
            )}
          </div>
        </button>
      )}

      {error && <p className="text-xs text-rose-600">{error}</p>}
    </div>
  );
}
