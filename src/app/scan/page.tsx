"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useEffect, useRef, useState } from "react";
import { useLiveQuery } from "dexie-react-hooks";
import { Camera, ImageUp, ScanLine } from "lucide-react";
import { Html5Qrcode, Html5QrcodeSupportedFormats } from "html5-qrcode";
import { extractBoxCodeFromScan } from "@/config/app";
import { useInventory } from "@/components/inventory-provider";
import { FormError } from "@/components/ui";
import { boxHref } from "@/lib/inventory";
import { formatRelativeTime } from "@/lib/format";
import { offlineDb } from "@/lib/offline-db";

function createReader() {
  return new Html5Qrcode("qr-reader", { formatsToSupport: [Html5QrcodeSupportedFormats.QR_CODE], verbose: false });
}

export default function ScanPage() {
  const router = useRouter();
  const data = useInventory();
  const [code, setCode] = useState("");
  const [error, setError] = useState("");
  const [status, setStatus] = useState<"idle" | "starting" | "camera" | "file">("idle");
  const upload = useRef<HTMLInputElement>(null);
  const camera = useRef<Html5Qrcode | null>(null);
  const mounted = useRef(false);
  const recent = useLiveQuery(() => offlineDb.recentScans.orderBy("scannedAt").reverse().toArray(), []);
  const history = recent?.filter(scan => data.boxById.has(scan.boxId)) ?? [];

  useEffect(() => {
    mounted.current = true;
    return () => {
      mounted.current = false;
      if (camera.current?.isScanning) void camera.current.stop().catch(() => {});
    };
  }, []);

  function lookup(value: string) {
    const query = extractBoxCodeFromScan(value);
    const box = data.findBox(query);
    setCode(query);
    if (!box) {
      setError("No box matches that code on this device. Check the code or sync your inventory.");
      return;
    }
    setError("");
    router.push(`/b/${encodeURIComponent(box.qr_code)}`);
  }

  async function stop() {
    const reader = camera.current;
    camera.current = null;
    if (reader?.isScanning) await reader.stop().catch(() => {});
    setStatus("idle");
  }

  async function start() {
    setError("");
    setStatus("starting");
    try {
      const reader = createReader();
      if (!mounted.current) return;
      camera.current = reader;
      await reader.start({ facingMode: "environment" }, { fps: 8 }, text => {
        if (camera.current === reader && mounted.current) {
          void stop().then(() => { if (mounted.current) lookup(text); });
        }
      }, undefined);
      if (!mounted.current) {
        if (reader.isScanning) await reader.stop();
      } else if (camera.current === reader) setStatus("camera");
    } catch {
      setStatus("idle");
      setError("Camera unavailable. Allow camera access over HTTPS or localhost, upload a photo, or enter the box code.");
    }
  }

  async function scanFile(file: File) {
    setStatus("file");
    setError("");
    try {
      const reader = createReader();
      const text = await reader.scanFile(file, false);
      if (mounted.current) lookup(text);
    } catch {
      setError("Couldn’t read a QR code. Try a sharper image or enter the code below.");
    } finally {
      setStatus("idle");
    }
  }

  return (
    <div className="mx-auto max-w-3xl space-y-6 py-2">
      <h1 className="page-title">Scan a box</h1>
      <section className="card-elevated space-y-5 p-5 sm:p-7">
        <div className="relative grid min-h-56 place-items-center overflow-hidden rounded-2xl bg-ink">
          <div id="qr-reader" className="w-full" />
          {status !== "camera" && <div className="pointer-events-none absolute flex flex-col items-center gap-4 text-white">
            <ScanLine className="size-16 text-sky-300" strokeWidth={1.2} />
            <p className="text-sm">{status === "starting" ? "Starting camera…" : status === "file" ? "Reading image…" : "Scan the QR label on your box"}</p>
          </div>}
        </div>
        <div className="flex flex-wrap justify-center gap-3">
          {status === "camera"
            ? <button className="btn" onClick={stop}>Stop camera</button>
            : <button className="btn primary" onClick={start} disabled={status !== "idle"}><Camera /> Start camera</button>}
          <input hidden type="file" accept="image/*" ref={upload} onChange={e => {
            const file = e.target.files?.[0];
            e.target.value = "";
            if (file) void scanFile(file);
          }} />
          <button className="btn" onClick={() => upload.current?.click()} disabled={status !== "idle"}><ImageUp /> Upload image</button>
        </div>
        <form className="flex items-end gap-2 border-t border-linen-border pt-5" onSubmit={e => {
          e.preventDefault();
          lookup(code);
        }}>
          <label className="field flex-1">Box code or link
            <input required value={code} placeholder="Enter a box code or link" onChange={e => { setCode(e.target.value); setError(""); }} />
          </label>
          <button className="btn primary min-h-11">Open box</button>
        </form>
        <FormError error={error} />
      </section>
      <section className="card-elevated p-5 sm:p-7">
        <h2 className="mb-3 text-lg font-bold">Recent scans</h2>
        {!history.length && <p className="text-sm text-ink-secondary">Boxes you scan will appear here.</p>}
        {history.map(scan => {
          const box = data.boxById.get(scan.boxId)!;
          return <Link key={scan.id} className="flex items-center justify-between gap-4 border-t border-linen-border py-3 text-sm hover:text-cobalt" href={boxHref(box)}>
            <span><strong>{box.name}</strong><span className="mt-1 block text-xs text-ink-secondary">{box.qr_code} · {data.location(box).label}</span></span>
            <span className="shrink-0 text-xs text-ink-secondary">{formatRelativeTime(scan.scannedAt)}</span>
          </Link>;
        })}
      </section>
    </div>
  );
}
