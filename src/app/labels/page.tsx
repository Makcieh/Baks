"use client";

import { useSearchParams } from "next/navigation";
import { useRef, useState } from "react";
import { Printer } from "lucide-react";
import { useInventory } from "@/components/inventory-provider";
import { useAppConfig } from "@/components/providers";
import { QrCodeImage } from "@/components/qr-code-image";
import { buildQrPayload } from "@/config/app";
import { pluralize } from "@/lib/format";
import { description } from "@/lib/box-style";
import { matchesBox } from "@/lib/inventory";

export default function LabelsPage() {
  const params = useSearchParams();
  return <LabelSheets key={params.toString()} initialBox={params.get("box")} initialMode={params.get("mode")} />;
}

function LabelSheets({ initialBox, initialMode }: { initialBox: string | null; initialMode: string | null }) {
  const { boxes, location } = useInventory();
  const { config } = useAppConfig();
  const [mode, setMode] = useState<"url" | "code">(initialMode === "url" || (!initialMode && config.appUrl) ? "url" : "code");
  const [selected, setSelected] = useState(new Set(initialBox ? [initialBox] : boxes.map(b => b.id)));
  const params = useSearchParams();
  const [showLocation, setShowLocation] = useState(params.get("location") !== "0");
  const [query, setQuery] = useState("");
  const [error, setError] = useState("");
  const preview = useRef<HTMLDivElement>(null);
  const shown = boxes.filter(b => matchesBox(b, location(b).label, query.trim().toLowerCase()));
  const chosen = boxes.filter(b => selected.has(b.id));
  const allShown = shown.length > 0 && shown.every(b => selected.has(b.id));

  function toggle(ids: string[], add: boolean) {
    const next = new Set(selected);
    for (const id of ids) {
      if (add) next.add(id);
      else next.delete(id);
    }
    setSelected(next);
    setError("");
  }

  async function print() {
    const images = Array.from(preview.current?.querySelectorAll("img") ?? []);
    try {
      if (images.length !== chosen.length) throw new Error();
      await Promise.all(images.map(img => img.decode()));
      setError("");
      window.print();
    } catch {
      setError("Some QR images aren’t ready. Check the format and try again.");
    }
  }

  return (
    <div className="labels-layout mx-auto grid max-w-6xl items-start gap-6 py-2 lg:grid-cols-[21rem_minmax(0,1fr)]">
      <div className="no-print space-y-5 lg:sticky lg:top-24">
        <h1 className="page-title">Print labels</h1>
        <section className="card-elevated space-y-4 p-5">
          <label className="field">QR format
            <select value={mode} onChange={e => setMode(e.target.value === "url" ? "url" : "code")}>
              <option value="code">Box code</option><option value="url">Web URL</option>
            </select>
          </label>
          <p className="text-xs text-ink-secondary">
            {mode === "url" ? `Links open on ${config.appUrl || window.location.origin}. The scanning device needs access to the same inventory.` : "Use the in-app scanner to look up these codes."}
          </p>
          <label className="flex items-center gap-2 text-sm">
            <input type="checkbox" checked={showLocation} onChange={e => setShowLocation(e.target.checked)} />
            Include storage locations
          </label>
          <input type="search" aria-label="Filter boxes" className="input" placeholder="Filter boxes…" value={query} onChange={e => setQuery(e.target.value)} />
          <label className="flex items-center gap-3 text-sm font-semibold">
            <input type="checkbox" disabled={!shown.length} checked={allShown} onChange={e => toggle(shown.map(b => b.id), e.target.checked)} />
            Select all {query && "matching "}boxes
          </label>
          <div className="max-h-[32dvh] divide-y divide-linen-border overflow-y-auto border-y border-linen-border">
            {!shown.length && <p className="py-3 text-sm text-ink-secondary">No boxes found.</p>}
            {shown.map(box => (
              <label key={box.id} className="flex cursor-pointer items-center gap-3 py-2 text-sm">
                <input type="checkbox" checked={selected.has(box.id)} onChange={e => toggle([box.id], e.target.checked)} />
                <span className="min-w-0 truncate">{box.name}
                  <span className="font-mono-code block truncate text-[11px] text-ink-secondary">{box.qr_code}</span>
                </span>
              </label>
            ))}
          </div>
          <button disabled={!chosen.length} onClick={print} className="btn primary w-full"><Printer /> Print / Save PDF</button>
          {error && <p role="alert" className="text-sm text-rose-700">{error}</p>}
        </section>
      </div>
      <section className="min-w-0 space-y-5">
        <div className="no-print text-sm text-ink-secondary">
          <h2 className="text-base font-bold text-ink">{pluralize(chosen.length, "label")} selected</h2>
          <p className="mt-1">Eight labels per sheet. Print on A4 or US Letter at 100% scale.</p>
        </div>
        {!chosen.length && <p className="card-subtle p-8 text-center text-sm">Select boxes to preview their labels.</p>}
        <div ref={preview} className="label-preview">
          {Array.from({ length: Math.ceil(chosen.length / 8) }, (_, page) => (
            <div className="print-sheet mb-5 grid rounded-xl bg-white p-4 shadow-sm sm:grid-cols-2" key={page}>
              {chosen.slice(page * 8, page * 8 + 8).map(box => (
                <article key={box.id} className="sticker flex min-w-0 items-center gap-3 border border-dashed border-linen-border-strong p-3 sm:aspect-[1.55]">
                  <div className="w-[39%] shrink-0">
                    <QrCodeImage key={mode} size={440} value={buildQrPayload(box.qr_code, mode, config.appUrl)} alt={`QR for ${box.name}`} />
                  </div>
                  <div className="min-w-0 space-y-1.5 leading-tight">
                    <p className="font-mono-code text-xs font-bold text-cobalt">{box.qr_code}</p>
                    <h3 className="line-clamp-3 text-sm font-bold">{box.name}</h3>
                    {box.profile && <p className="line-clamp-2 text-xs">{description(box.profile)}</p>}
                    {showLocation && <p className="line-clamp-2 text-xs text-ink-secondary">{location(box).label}</p>}
                  </div>
                </article>
              ))}
            </div>
          ))}
        </div>
      </section>
    </div>
  );
}
