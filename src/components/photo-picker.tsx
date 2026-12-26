"use client";

import { useEffect, useRef, useState } from "react";
import { Camera, ImagePlus, Loader2, Trash2 } from "lucide-react";
import { compressImageFile } from "@/lib/image";
import { cn } from "@/lib/format";

export function PhotoPicker({
  value,
  onChange,
  label = "Add photo",
  hint = "Saved offline & compressed automatically",
  compact = false,
  hidePreview = false,
  className,
}: {
  value: string | null;
  onChange: (next: string | null) => void;
  label?: string;
  hint?: string;
  compact?: boolean;
  hidePreview?: boolean;
  className?: string;
}) {
  const [live, setLive] = useState(false);
  const camera = useRef<HTMLInputElement>(null);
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
    <div className={cn("space-y-1.5", className)} aria-busy={busy}>
      <input
        ref={inputRef}
        aria-label={label}
        type="file"
        accept="image/*"
        onChange={handleFile}
        className="hidden"
      />

      {live ? <CameraCapture onClose={() => setLive(false)} onChange={onChange} /> : value ? (
        <div
          className={cn(
            "group relative overflow-hidden rounded-xl border border-linen-border bg-linen",
            hidePreview ? "" : compact ? "h-28" : "h-40"
          )}
        >
          {!hidePreview && <img
            src={value}
            alt="Uploaded preview"
            className="h-full w-full object-cover"
          />}
          <div className={hidePreview ? "flex items-center gap-2 p-2" : "absolute inset-x-0 bottom-0 flex items-center justify-end gap-1.5 bg-gradient-to-t from-black/60 via-black/25 to-transparent p-2"}>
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

      <input ref={camera} type="file" accept="image/*" capture="environment" className="hidden"
        aria-label={label + " with camera"} onChange={handleFile} />
      <button type="button" disabled={busy || live} className="btn small" onClick={() => {
        setError(null);
        if (typeof navigator.mediaDevices?.getUserMedia === "function") setLive(true);
        else camera.current?.click();
      }}>
        <Camera /> Take photo
      </button>
      {error && <p className="text-xs text-rose-600">{error}</p>}
    </div>
  );
}

function CameraCapture({ onChange, onClose }: { onChange: (photo: string) => void; onClose: () => void }) {
  const video = useRef<HTMLVideoElement>(null);
  const [ready, setReady] = useState(false);
  const [error, setError] = useState(false);
  useEffect(() => {
    let closed = false;
    let stream: MediaStream | undefined;
    function stop() { stream?.getTracks().forEach(track => track.stop()); }
    navigator.mediaDevices.getUserMedia({ video: { facingMode: { ideal: "environment" } }, audio: false })
      .then(media => {
        stream = media;
        if (closed || !video.current) return stop();
        video.current.srcObject = media;
        return video.current.play();
      }).catch(() => { stop(); if (!closed) setError(true); });
    return () => { closed = true; stop(); };
  }, []);

  function capture() {
    const frame = video.current;
    if (!frame?.videoWidth) return;
    const scale = Math.min(1, 960 / Math.max(frame.videoWidth, frame.videoHeight));
    const canvas = document.createElement("canvas");
    canvas.width = Math.round(frame.videoWidth * scale);
    canvas.height = Math.round(frame.videoHeight * scale);
    const ctx = canvas.getContext("2d");
    if (!ctx) return setError(true);
    ctx.drawImage(frame, 0, 0, canvas.width, canvas.height);
    onChange(canvas.toDataURL("image/jpeg", .78));
    onClose();
  }

  return <div aria-busy="true" className="space-y-2">
    {error ? <p role="alert" className="text-sm">Camera unavailable. Check permissions or cancel to upload a photo.</p> :
      <video muted playsInline ref={video} onLoadedData={() => setReady(true)} className="max-h-64 w-full rounded-xl bg-black" />}
    <button type="button" className="btn primary small" disabled={!ready || error} onClick={capture}>Capture photo</button>
    <button type="button" className="btn small ml-2" onClick={onClose}>Cancel</button>
  </div>;
}
