"use client";

import { useState } from "react";
import { useLiveQuery } from "dexie-react-hooks";
import { ArchiveRestore, Upload } from "lucide-react";
import { readBackup, type Backup } from "@/lib/backup";
import { restoreBackup, restoreRemoved, type Removed } from "@/lib/repository";
import { offlineDb } from "@/lib/offline-db";
import { useInventory } from "./inventory-provider";
import { FormError, useAction } from "./ui";

export function Recovery() {
  const [backup, setBackup] = useState<Backup | null>(null);
  const [overwrite, setOverwrite] = useState(false);
  const { busy, error, run } = useAction();
  const { boxById, items } = useInventory();
  const removed = useLiveQuery(async () => {
    const rows = await offlineDb.meta.where("key").startsWith("removed-").toArray();
    return rows.map(row => ({ key: row.key, ...row.value as Removed }))
      .sort((a,b) => b.removedAt.localeCompare(a.removedAt));
  }, [], []);
  const ids = new Set(items.map(i => i.id));
  return <div className="space-y-3">
    <label className="btn small relative cursor-pointer overflow-hidden focus-within:ring-2">
      <Upload /> Import backup
      <input type="file" accept="application/json,.json" disabled={busy} className="absolute inset-0 w-full cursor-pointer opacity-0"
        onChange={e => {
          const file = e.target.files?.[0];
          e.target.value = "";
          if (!file) return;
          setBackup(null);
          setOverwrite(false);
          void run(async () => setBackup(readBackup(await file.text())));
        }} />
    </label>
    {backup && <section className="space-y-3 rounded-xl bg-linen p-3 text-sm">
      <h4 className="font-semibold">Review backup</h4>
      <p>{new Date(backup.exportedAt).toLocaleDateString()} &middot; {backup.boxes.length} boxes &middot; {backup.items.length} items</p>
      <p className="text-xs">{backup.boxes.filter(b => boxById.has(b.id)).length} boxes and {backup.items.filter(i => ids.has(i.id)).length} items already exist. By default only missing records are added.</p>
      <label className="flex items-start gap-2 text-xs">
        <input type="checkbox" checked={overwrite} onChange={e => setOverwrite(e.target.checked)} />
        Replace matching records, including areas, locations and colors
      </label>
      <p className="text-xs">Other records stay unchanged. Restored changes will sync if cloud access is enabled.</p>
      <button className="btn small primary" disabled={busy} onClick={() => run(async () => {
        await restoreBackup(backup, overwrite);
        setBackup(null);
      }, "Backup restored")}>Restore backup</button>
      <button className="btn small ml-2" disabled={busy} onClick={() => setBackup(null)}>Cancel</button>
    </section>}
    <details>
      <summary className="cursor-pointer text-sm font-semibold">Recently removed ({removed.length})</summary>
      <p className="my-2 text-xs text-ink-secondary">Kept on this device until you restore or permanently delete them. Removed records are excluded from backups.</p>
      {removed.map(row => {
        const name = row.box?.name ?? row.items[0]?.name;
        return <div key={row.key} className="space-y-2 border-t border-linen-border py-3">
          <p className="text-sm font-semibold">{name}</p>
          <p className="text-xs text-ink-secondary">{row.box ? "Box with " + row.items.length + " items" : "Item"} &middot; {new Date(row.removedAt).toLocaleDateString()}</p>
          <div className="flex flex-wrap gap-2">
            <button className="btn small" aria-label={"Restore " + name} disabled={busy}
              onClick={() => run(() => restoreRemoved(row.key), "Restored")}><ArchiveRestore /> Restore</button>
            <button className="btn small text-rose-700" disabled={busy} onClick={() => {
              if (window.confirm("Permanently delete " + name + "? This cannot be undone.")) {
                void run(async () => { await offlineDb.meta.delete(row.key); }, "Permanently deleted");
              }
            }}>Delete forever</button>
          </div>
        </div>;
      })}
    </details>
    <FormError error={error} />
  </div>;
}
