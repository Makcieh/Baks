"use client";

import { useState } from "react";
import { Copy, Share2 } from "lucide-react";
import { QrCodeImage } from "./qr-code-image";

export function ShareApp() {
  const [status, setStatus] = useState("");
  const [open, setOpen] = useState(false);
  const url = window.location.origin + "/";

  async function share(copy: boolean) {
    setStatus("");
    try {
      if (copy) {
        await navigator.clipboard.writeText(url);
        setStatus("Link copied");
      } else {
        await navigator.share({ title: "Baks", url });
      }
    } catch (error) {
      if (error instanceof Error && error.name === "AbortError") return;
      setStatus("Select the link above to copy it manually.");
    }
  }

  return <details onToggle={e => setOpen(e.currentTarget.open)} className="border-b border-linen-border py-4">
    <summary className="cursor-pointer text-sm font-bold">Share app</summary>
    {open && <div className="mt-3 space-y-3 text-center">
      <p className="text-xs text-ink-secondary">Share the app link only. Your boxes, photos and backup stay out of the link.</p>
      <div className="mx-auto w-40 overflow-hidden rounded-xl border border-linen-border">
        <QrCodeImage value={url} size={360} alt="Scan to open Baks" />
      </div>
      <input className="input text-center" readOnly value={url} aria-label="App link" onFocus={e => e.target.select()} />
      <div className="flex flex-wrap justify-center gap-2">
        {typeof navigator.share === "function" && <button className="btn primary small" onClick={() => share(false)}><Share2 /> Share link</button>}
        <button className="btn small" onClick={() => share(true)}><Copy /> Copy link</button>
      </div>
      <p role="status" className="text-xs text-cobalt">{status}</p>
    </div>}
  </details>;
}
