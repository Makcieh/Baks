"use client";

import { useState } from "react";
import { useLiveQuery } from "dexie-react-hooks";
import { Pencil, Plus } from "lucide-react";
import { getMeta } from "@/lib/offline-db";
import { colors, palette, type Swatch } from "@/lib/box-style";
import { saveArea, saveColor } from "@/lib/repository";
import { useInventory } from "./inventory-provider";
import { FormError, useAction } from "./ui";
import type { Room } from "@/types/inventory";

export function usePalette() {
  const { boxes } = useInventory();
  const saved = useLiveQuery(() => getMeta<Swatch[]>("colors", []), [], []);
  return palette(boxes, saved);
}

export function Organizer({ type, area, color, onSaved, cancel }: {
  type: "area" | "color"; area?: Room; color?: Swatch;
  onSaved: (result: Room | Swatch) => void; cancel?: () => void;
}) {
  const [name, setName] = useState(area?.name ?? color?.name ?? "");
  const [hex, setHex] = useState(color?.hex ?? "#438f85");
  const { busy, error, run } = useAction();
  function save() {
    void run(async () => {
      const result = type === "area" ? await saveArea(name, area?.id) : await saveColor({ name, hex }, color?.name);
      onSaved(result);
      setName("");
    }, type === "area" ? "Area saved" : "Color saved");
  }
  return <div className="space-y-2 rounded-xl bg-linen p-3" onKeyDown={e => {
    if (e.key === "Enter" && (e.target as HTMLInputElement).type === "text") { e.preventDefault(); save(); }
  }}>
    <div className="flex items-end gap-2">
      {type === "color" && <input aria-label="Pick color" type="color" value={hex} onChange={e => setHex(e.target.value)} className="size-11 shrink-0 cursor-pointer" />}
      <label className="field flex-1">{type === "area" ? "Area name" : "Color name"}
        <input type="text" value={name} onChange={e => setName(e.target.value)}
          placeholder={type === "area" ? "e.g. Storage loft" : "e.g. Sea glass"} maxLength={type === "area" ? 80 : 32} />
      </label>
    </div>
    <FormError error={error} />
    <div className="flex gap-2">
      <button type="button" className="btn primary small" disabled={busy || !name.trim()} onClick={save}>
        {area || color ? "Save changes" : type === "area" ? "Save area" : "Save color"}
      </button>
      {cancel && <button type="button" className="btn small" onClick={cancel}>Cancel</button>}
    </div>
  </div>;
}

export function OrganizerSettings({ type }: { type: "area" | "color" }) {
  const { rooms } = useInventory();
  const choices = usePalette();
  const [editing, setEditing] = useState<string | null>(null);
  const rows = type === "area" ? rooms.map(r => ({ id: r.id, name: r.name, hex: "" })) :
    [...choices].filter(([name]) => !Object.hasOwn(colors, name)).map(([name, hex]) => ({ id: name, name, hex }));
  const close = () => setEditing(null);
  return <details className="border-b border-linen-border py-4">
    <summary className="cursor-pointer text-sm font-bold">{type === "area" ? "Areas" : "Custom colors"} ({rows.length})</summary>
    <p className="my-3 text-xs text-ink-secondary">Renaming updates all matching boxes and keeps their QR codes.</p>
    {rows.map(row => editing === row.id ?
      <Organizer key={row.id} type={type} area={rooms.find(r => r.id === row.id)} color={row.hex ? row : undefined} onSaved={close} cancel={close} /> :
      <button key={row.id} className="flex w-full items-center gap-2 py-2 text-left text-sm" onClick={() => setEditing(row.id)} aria-label={"Rename " + row.name}>
        {row.hex && <span className="size-5 rounded-full border border-linen-border" style={{ background: row.hex }} />}
        {row.name}<Pencil className="ml-auto size-4 shrink-0" />
      </button>)}
    {editing === "" ? <Organizer type={type} onSaved={close} cancel={close} /> :
      <button className="btn small mt-2" onClick={() => setEditing("")}><Plus /> Add {type}</button>}
  </details>;
}
