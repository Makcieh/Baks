"use client";

import { useEffect, useRef, useState } from "react";
import { Minus, Plus, Star, BookOpen, Cable, FileText, Gamepad2, Lamp, Monitor, Shirt, Snowflake, Utensils, Wrench, Bed, ArrowRightLeft, ChevronLeft, ChevronRight, GalleryHorizontal, List, Package, Pencil, Trash2 } from "lucide-react";
import type { Item } from "@/types/inventory";
import { deleteItem, updateItem } from "@/lib/repository";
import { dueText } from "@/lib/tracking";
import { useToday } from "./tracking";
import { useInventory } from "./inventory-provider";
import { ConfirmDelete, Dialog, FormError, useAction } from "./ui";

const categoryIcons: Record<string, typeof Package> = {
  Books: BookOpen, Cables: Cable, Documents: FileText, Gaming: Gamepad2, Decor: Lamp, Electronics: Monitor,
  Clothing: Shirt, Seasonal: Snowflake, Kitchen: Utensils, Tools: Wrench, Linens: Bed,
};

export function ItemDeck({ items, target, edit }: { items: Item[]; target: string | null; edit: (item: Item, lend?: boolean) => void }) {
  const today = useToday();
  const { boxes } = useInventory();
  const [selected, select] = useState(target);
  const [list, setList] = useState(false);
  const [open, setOpen] = useState(false);
  const [action, setAction] = useState<"remove" | "move" | null>(null);
  const [drag, setDrag] = useState(0);
  const actions = useRef<HTMLDivElement>(null);
  useEffect(() => {
    if (open) actions.current?.scrollIntoView({ block: "nearest" });
  }, [open]);
  const start = useRef<number | null>(null);
  const moved = useRef(false);
  const { busy, error, run } = useAction();
  const index = Math.max(0, items.findIndex(i => i.id === selected));
  const item = items[index];
  if (!item) return null;
  const Icon = Object.hasOwn(categoryIcons, item.category) ? categoryIcons[item.category] : Package;
  const { favorite, loan, expires } = item.tracking ?? {};
  function change(patch: Pick<Partial<Item>, "tracking" | "quantity">) {
    void run(async () => {
      if (!await updateItem(item.id, patch)) throw new Error("This item no longer exists.");
    });
  }
  const others = boxes.filter(b => b.id !== item.box_id);
  function go(n: number) {
    select(items[(n + items.length) % items.length].id);
    setOpen(false);
  }
  function check(row: Item) {
    return <input type="checkbox" disabled={busy} aria-label={"Check " + row.name} checked={row.checked}
      onChange={() => run(async () => { await updateItem(row.id, { checked: !row.checked }); })} />;
  }
  function close() { setAction(null); setOpen(false); }
  return <div className="space-y-3">
    <div className="flex items-center justify-between">
      <button className="btn small" onClick={() => { setList(!list); setOpen(false); }}>
        {list ? <><GalleryHorizontal /> Cards</> : <><List /> List</>}
      </button>
      {!list && <button className="icon-btn" aria-label="Favorite item" aria-pressed={!!favorite} disabled={busy}
        onClick={() => change({ tracking: { ...item.tracking, favorite: !favorite } })}>
        <Star className={favorite ? "fill-amber-400 text-amber-700" : ""} />
      </button>}
      {!list && <div className="flex items-center gap-3 text-xs font-semibold text-ink-secondary">
        <button className="icon-btn" disabled={items.length < 2} aria-label="Previous item" onClick={() => go(index - 1)}><ChevronLeft /></button>
        {index + 1} of {items.length}
        <button className="icon-btn" disabled={items.length < 2} aria-label="Next item" onClick={() => go(index + 1)}><ChevronRight /></button>
      </div>}
    </div>
    <FormError error={error} />
    {list ? items.map(row => <div key={row.id} className="flex items-center gap-3 border-t border-linen-border py-3">
      {check(row)}
      <button className="flex min-w-0 flex-1 items-center gap-3 text-left text-sm" onClick={() => { select(row.id); setList(false); setOpen(true); }}>
        {row.photo_url && <img src={row.photo_url} alt="" className="size-11 rounded-lg object-cover" />}
        <span className="flex-1 font-semibold">{row.name}<span className="block text-xs font-normal">{row.category}</span></span>
        &times; {row.quantity}
      </button>
    </div>) : <>
      <div className="overflow-hidden rounded-3xl bg-linen">
        <button type="button" aria-label={"Actions for " + item.name} aria-expanded={open}
          className="block w-full touch-pan-y rounded-3xl border border-linen-border bg-white text-left select-none focus-visible:-outline-offset-4"
          style={{ transform: "translateX(" + drag + "px) rotate(" + drag / 30 + "deg)", transition: drag ? "none" : "transform 200ms ease-out" }}
          onPointerDown={e => {
            if (!e.isPrimary || e.button !== 0) return;
            moved.current = false;
            start.current = e.clientX;
            e.currentTarget.setPointerCapture(e.pointerId);
          }}
          onPointerMove={e => {
            if (start.current === null || !e.isPrimary) return;
            const dx = e.clientX - start.current;
            if (Math.abs(dx) > 8) moved.current = true;
            if (items.length > 1) setDrag(dx * .65);
          }}
          onPointerCancel={() => { start.current = null; setDrag(0); }}
          onPointerUp={e => {
            if (start.current === null || !e.isPrimary) return;
            const dx = e.clientX - start.current;
            start.current = null;
            setDrag(0);
            if (Math.abs(dx) > 45 && items.length > 1) { moved.current = true; go(index + (dx < 0 ? 1 : -1)); }
          }}
          onClick={e => { if (!e.detail || !moved.current) setOpen(!open); }}
          onKeyDown={e => {
            if (e.key === "ArrowRight" || e.key === "ArrowLeft") { e.preventDefault(); go(index + (e.key === "ArrowRight" ? 1 : -1)); }
          }}>
          <span key={item.id} className="block" aria-live="polite">
            <span className="relative grid h-[clamp(8rem,17dvh,13rem)] has-[img]:h-[clamp(11rem,26dvh,21rem)] place-items-center overflow-hidden rounded-t-3xl bg-gradient-to-br from-[#ebefde] to-[#ccdecd]">
              {item.photo_url ? <img src={item.photo_url} draggable={false} alt={item.name} className="absolute size-full object-contain" /> :
                <span className="grid size-24 place-items-center rounded-full bg-white/55 text-cobalt"><Icon size={54} strokeWidth={1.2} /></span>}

            </span>
            <span className="block p-4">
              <span className="text-xs font-semibold text-cobalt">{item.category}</span>
              <span className="mt-1 block font-display text-2xl leading-tight">{item.name}</span>
              {loan && <span className="mt-2 block text-sm font-medium text-cobalt">On loan to {loan.borrower} ({loan.quantity}) {loan.due && dueText(loan.due, today)}</span>}
              {expires && <span className="mt-1 block text-sm font-medium text-amber-800">{dueText(expires, today, true)}</span>}
              {item.notes && <span className="mt-2 block text-sm whitespace-pre-wrap text-ink-secondary">{item.notes}</span>}
            </span>
          </span>
        </button>
      </div>
      <div className="flex flex-wrap items-center justify-between gap-2 text-xs text-ink-secondary">
        <label className="flex items-center gap-2 font-semibold">{check(item)} Checked</label>
        <div className="flex items-center rounded-full border border-linen-border bg-white">
          <button className="icon-btn" aria-label="Decrease quantity" disabled={busy || item.quantity <= Math.max(1, loan?.quantity ?? 0)}
            onClick={() => change({ quantity: item.quantity - 1 })}><Minus /></button>
          <span aria-live="polite" className="font-semibold">Qty {item.quantity}</span>
          <button className="icon-btn" aria-label="Increase quantity" disabled={busy || item.quantity >= 99999}
            onClick={() => change({ quantity: item.quantity + 1 })}><Plus /></button>
        </div>
        <button className="py-1" onClick={() => setOpen(!open)}>{open ? "Hide actions" : items.length > 1 ? "Swipe to browse / Tap for actions" : "Tap for actions"}</button>
      </div>
      {open && <div ref={actions} className="flex scroll-mb-28 flex-wrap gap-2">
        <button className="btn small px-2" aria-label={"Edit " + item.name} onClick={() => edit(item)}><Pencil /> Edit</button>
        <button className="btn small px-2" onClick={() => setAction("move")}><ArrowRightLeft /> Move</button>
        {!loan && <button className="btn small" onClick={() => edit(item, true)}>Lend</button>}
        {loan && <button className="btn small" disabled={busy} onClick={() => change({ tracking: { ...item.tracking, loan: undefined } })}>Mark returned</button>}
        <button className="btn small px-2 text-rose-700" onClick={() => setAction("remove")}><Trash2 /> Remove</button>
      </div>}
      {action === "remove" && <ConfirmDelete name={item.name} detail="This removes the item from your inventory." onClose={close}
        onDelete={async () => { await deleteItem(item.id); close(); }} />}
      {action === "move" && <Dialog title="Move item" onClose={close}>
        {!others.length ? <p>Create another box first to move this item.</p> :
          <form className="space-y-4" onSubmit={e => {
            e.preventDefault();
            const box_id = String(new FormData(e.currentTarget).get("destination"));
            void run(async () => {
              if (!await updateItem(item.id, { box_id })) throw new Error("Item no longer exists.");
              close();
            }, "Item moved");
          }}>
            <label className="field">Move {item.name} to
              <select name="destination" required defaultValue="">
                <option value="" disabled>Choose a box</option>
                {others.map(b => <option key={b.id} value={b.id}>{b.name} &middot; {b.qr_code}</option>)}
              </select>
            </label>
            <FormError error={error} />
            <button className="btn primary" disabled={busy}>Move item</button>
          </form>}
      </Dialog>}
    </>}
  </div>;
}
