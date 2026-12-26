"use client";

import { useState } from "react";
import { Trash2 } from "lucide-react";
import { ITEM_CATEGORIES } from "@/config/app";
import { createItem, deleteItem, updateItem } from "@/lib/repository";
import type { Box, Item } from "@/types/inventory";
import { PhotoPicker } from "./photo-picker";
import { ConfirmDelete, Dialog, FormError, SaveButton, useAction } from "./ui";

export function ItemForm({ box, item, onClose, lend }: { lend?: boolean; box: Box; item?: Item; onClose: () => void }) {
  const [lent, setLent] = useState(Boolean(lend || item?.tracking?.loan));
  const [photo, setPhoto] = useState(item?.photo_url ?? null);
  const [deleting, setDeleting] = useState(false);
  const { error, busy, run } = useAction();

  if (item && deleting) return <ConfirmDelete name={item.name} detail="" onClose={() => setDeleting(false)}
    onDelete={async () => { await deleteItem(item.id); onClose(); }} />;

  async function save(form: FormData) {
    const name = String(form.get("name")).trim();
    if (!name) throw new Error("Enter an item name.");
    const fields = {
      name, category: String(form.get("category")), quantity: Number(form.get("quantity")),
      notes: String(form.get("notes")), photo_url: photo,
      tracking: {
        ...item?.tracking,
        expires: String(form.get("expires") || "") || undefined,
        loan: lent ? {
          borrower: String(form.get("borrower")).trim(), quantity: Number(form.get("lentCount")),
          due: String(form.get("due") || "") || undefined,
        } : undefined,
      },
    };
    if (lent && !fields.tracking.loan?.borrower) throw new Error("Enter a borrower name.");
    if (item) {
      if (!await updateItem(item.id, fields)) throw new Error("This item no longer exists.");
    } else await createItem({ ...fields, box_id: box.id });
    onClose();
  }

  return (
    <Dialog title={lend ? "Lend item" : item ? "Edit item" : "Add item"} onClose={onClose}>
      <form className="space-y-4" onSubmit={e => {
        e.preventDefault();
        if (e.currentTarget.querySelector('[aria-busy="true"]')) return;
        const form = new FormData(e.currentTarget);
        void run(() => save(form), item ? "Item updated" : "Item added");
      }}>
        <label className="field">Item name
          <input autoFocus={!lend} name="name" required maxLength={160} defaultValue={item?.name} placeholder="e.g. USB charger" />
        </label>
        <div className="grid grid-cols-[1fr_7rem] gap-3">
          <label className="field">Category
            <select name="category" defaultValue={item?.category ?? "Misc"}>
              {Array.from(new Set([...ITEM_CATEGORIES, item?.category ?? "Misc"])).map(c => <option key={c}>{c}</option>)}
            </select>
          </label>
          <label className="field">Quantity
            <input type="number" required min={1} max={99999} step={1} name="quantity" defaultValue={item?.quantity ?? 1} />
          </label>
        </div>
        <label className="field">Expiration date (optional)
          <input type="date" name="expires" defaultValue={item?.tracking?.expires} />
        </label>
        <label className="flex items-center gap-2 text-sm font-semibold">
          <input type="checkbox" checked={lent} onChange={e => setLent(e.target.checked)} /> On loan
        </label>
        {lent && <div className="space-y-3 rounded-xl bg-linen p-3">
          <label className="field">Borrower
            <input autoFocus={lend} name="borrower" required maxLength={100} defaultValue={item?.tracking?.loan?.borrower} />
          </label>
          <label className="field">Units lent
            <input type="number" name="lentCount" required min={1} max={99999} defaultValue={item?.tracking?.loan?.quantity ?? 1} />
          </label>
          <label className="field">Return date (optional)
            <input type="date" name="due" defaultValue={item?.tracking?.loan?.due} />
          </label>
        </div>}
        <label className="field">Notes
          <textarea name="notes" maxLength={2000} defaultValue={item?.notes} />
        </label>
        <PhotoPicker compact label="Add item photo" value={photo} onChange={setPhoto} />
        <FormError error={error} />
        <div className="flex justify-end gap-2">
          {item && <button type="button" className="icon-btn mr-auto text-rose-700" aria-label="Delete item" onClick={() => setDeleting(true)}><Trash2 /></button>}
          <button type="button" className="btn" onClick={onClose}>Cancel</button>
          <SaveButton busy={busy}>Save item</SaveButton>
        </div>
      </form>
    </Dialog>
  );
}
