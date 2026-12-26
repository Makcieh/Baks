"use client";

import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import { useEffect, useRef, useState } from "react";
import { Download, MapPin, Pencil, Plus, Printer, Trash2 } from "lucide-react";
import { buildQrPayload } from "@/config/app";
import { Capacity, FavoriteBox } from "./tracking";
import { ItemDeck } from "./item-deck";
import { pluralize } from "@/lib/format";
import { boxHref } from "@/lib/inventory";
import { downloadBoxQrPng } from "@/lib/qr";
import { deleteBox, recordRecentScan } from "@/lib/repository";
import type { Item } from "@/types/inventory";
import { description } from "@/lib/box-style";
import { LocationPhoto } from "./box-appearance";
import { BoxForm } from "./box-form";
import { useInventory } from "./inventory-provider";
import { ItemForm } from "./item-form";
import { useAppConfig, useSync } from "./providers";
import { QrCodeImage } from "./qr-code-image";
import { BackLink, ConfirmDelete, Dialog, FormError, useAction } from "./ui";

export function BoxDetails({ id, code }: { id?: string; code?: string }) {
  const data = useInventory();
  const { config } = useAppConfig();
  const { syncState } = useSync();
  const router = useRouter();
  const target = useSearchParams().get("item");
  const [editing, setEditing] = useState<"edit" | "delete" | "new" | Item | null>(null);
  const [lend, setLend] = useState(false);
  const [includeLocation, setIncludeLocation] = useState(true);
  const [mode, setMode] = useState<"code" | "url">(config.appUrl ? "url" : "code");
  const { error, busy, run } = useAction();
  const box = code ? data.findBox(code) : data.boxById.get(id ?? "");
  const { room, label, pin } = box ? data.location(box) : {};
  const recorded = useRef<string | null>(null);

  useEffect(() => {
    if (!code || !box || recorded.current === box.id) return;
    recorded.current = box.id;
    void recordRecentScan({
      boxId: box.id, boxName: box.name, qrCode: box.qr_code, roomName: room?.name ?? "",
    });
  }, [code, box, room]);



  if (!box) return (
    <section className="card-elevated mx-auto max-w-lg p-7">
      <BackLink href="/inventory">Inventory</BackLink>
      {syncState.mode === "syncing" || syncState.mode === "idle" ? <p>Looking up box…</p> : (
        <>
          <h1 className="page-title">Box not found</h1>
          <p className="my-4 text-ink-secondary">{code ? `“${code}”` : "This box"} isn’t in this device’s inventory. Check the code or sync your inventory.</p>
          <Link href="/scan" className="btn">Scan another code</Link>
        </>
      )}
    </section>
  );

  const locationPhoto = box.profile?.locationPhoto || pin?.spot_photo_url;
  const albumUrl = "/?box=" + encodeURIComponent(box.id);
  const items = data.contents(box);
  const payload = buildQrPayload(box.qr_code, mode, config.appUrl);
  const close = () => { setEditing(null); setLend(false); };
  return (
    <div className="mx-auto max-w-5xl py-2">
      <BackLink href={albumUrl}>My boxes</BackLink>
      <div className="mb-6 flex flex-wrap items-start justify-between gap-4">
        <div className="min-w-0">
          <h1 className="page-title">{box.name}</h1>
          {room && <Link href={albumUrl} className="mt-2 inline-flex items-center gap-1.5 text-sm font-medium text-cobalt hover:underline">
            <MapPin className="size-4 shrink-0" /> {label}
          </Link>}
        </div>
        <div className="flex items-center gap-2">
          <FavoriteBox box={box} />
          <button className="btn" onClick={() => setEditing("edit")}><Pencil /> Edit box</button>
          <button className="icon-btn hover:text-rose-700" aria-label="Delete box" onClick={() => setEditing("delete")}><Trash2 /></button>
        </div>
      </div>
      <FormError error={error} />
      <div className="grid items-start gap-5 md:grid-cols-[minmax(0,1fr)_18rem]">
        <section className="card-elevated min-w-0 p-4 sm:p-6">
          <div className="flex flex-wrap items-center justify-between gap-3 pb-5">
            <div>
              <h2 className="text-lg font-bold">Contents</h2>
              <p className="mt-1 text-xs text-ink-secondary">
                {items.filter(i => i.checked).length} of {items.length} checked · {pluralize(items.reduce((n,i) => n + i.quantity, 0), "unit")}
              </p>
            </div>
            <button className="btn primary" onClick={() => setEditing("new")}><Plus /> Add item</button>
          </div>
          <Capacity box={box} items={items} />
          {!items.length && <p className="rounded-xl bg-linen p-6 text-center text-sm text-ink-secondary">This box is empty. Add your first item above.</p>}
          <ItemDeck key={box.id + target} items={items} target={target} edit={(item, lending) => { setLend(!!lending); setEditing(item); }} />
        </section>
        <aside className="card-elevated flex min-w-0 flex-col items-center gap-4 p-5">
          {box.profile && <p className="text-sm font-medium">{description(box.profile)}</p>}
          {locationPhoto && <LocationPhoto src={locationPhoto} marker={box.profile?.marker ?? null} />}
          {box.thumbnail_url && <img className="max-h-52 w-full rounded-xl object-contain" alt={box.name} src={box.thumbnail_url} />}
          <h2 className="font-mono-code text-center text-sm font-semibold text-cobalt">{box.qr_code}</h2>
          <div className="w-40"><QrCodeImage key={payload} value={payload} /></div>
          <select aria-label="QR format" className="input" value={mode} onChange={e => setMode(e.target.value === "url" ? "url" : "code")}>
            <option value="code">Box code</option><option value="url">Web URL</option>
          </select>
          {mode === "url" && <p className="text-xs text-ink-secondary">{payload}</p>}
          <button className="btn w-full" onClick={() => run(() => navigator.clipboard.writeText(payload), "Copied to clipboard")}>
            {mode === "url" ? "Copy QR link" : "Copy box code"}
          </button>
          <label className="flex items-center gap-2 text-xs">
            <input type="checkbox" checked={includeLocation} onChange={e => setIncludeLocation(e.target.checked)} />
            Include location on QR label
          </label>
          <button className="btn w-full" disabled={busy} onClick={() => run(() => downloadBoxQrPng({
            payload, appName: config.appName, boxName: box.name, qrCode: box.qr_code, locationLabel: includeLocation ? label ?? "" : "",
          }))}><Download /> Download PNG</button>
          <Link className="btn w-full" href={`/labels?box=${encodeURIComponent(box.id)}&mode=${mode}&location=${includeLocation ? 1 : 0}`}><Printer /> Print label</Link>
        </aside>
      </div>
      {editing === "edit" && <Dialog title="Edit box" onClose={close}>
        <BoxForm box={box} onSave={updated => { close(); if (code) router.replace(boxHref(updated)); }} />
      </Dialog>}
      {editing === "delete" && <ConfirmDelete name={box.name} detail={items.length ? "Items inside will move with the box." : ""}
        onClose={close} onDelete={async () => { await deleteBox(box.id); router.replace("/inventory"); }} />}
      {(editing === "new" || (editing && typeof editing === "object")) && (
        <ItemForm lend={lend} box={box} item={editing === "new" ? undefined : editing} onClose={close} />
      )}
    </div>
  );
}
