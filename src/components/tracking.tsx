"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { Bell, ChevronDown, Star, Users } from "lucide-react";
import type { Box, Item } from "@/types/inventory";
import { styleOf } from "@/lib/box-style";
import { boxHref } from "@/lib/inventory";
import { updateBox } from "@/lib/repository";
import { daysUntil, dueText, localDay, storedUnits } from "@/lib/tracking";
import { useInventory } from "./inventory-provider";
import { useToast } from "./providers";

export function useToday() {
  const [today, setToday] = useState(() => localDay());
  useEffect(() => {
    const refresh = () => setToday(localDay());
    const timer = setInterval(refresh, 60000);
    document.addEventListener("visibilitychange", refresh);
    return () => { clearInterval(timer); document.removeEventListener("visibilitychange", refresh); };
  }, []);
  return today;
}

export function FavoriteBox({ box }: { box: Box }) {
  const { toast } = useToast();
  const favorite = Boolean(box.profile?.favorite);
  return <button className="icon-btn rounded-full border-linen-border bg-white" aria-label="Favorite box" aria-pressed={favorite}
    onClick={async () => {
      try { await updateBox(box.id, { profile: { ...styleOf(box), favorite: !favorite } }); }
      catch { toast({ tone: "error", title: "Could not update favorites" }); }
    }}>
    <Star className={favorite ? "fill-amber-400 text-amber-700" : ""} />
  </button>;
}

export function Capacity({ box, items }: { box: Box; items: Item[] }) {
  const max = box.profile?.capacity;
  if (!max) return null;
  const count = storedUnits(items);
  const state = count > max ? "Over capacity" : count === max ? "Full" : count ? "Partly full" : "Empty";
  return <div className="my-3 text-xs text-ink-secondary">
    <div className="mb-1 flex justify-between"><span>{state}</span><span>{count} / {max} units</span></div>
    <div className="h-2 overflow-hidden rounded-full bg-linen-deep">
      <div className={count >= max ? "h-full bg-amber-600" : "h-full bg-cobalt"} style={{width: Math.min(100, count / max * 100) + "%"}} />
    </div>
  </div>;
}

type Entry = { href: string; name: string; note: string; urgent?: boolean };

export function Shortcuts() {
  const { boxes, items, boxById } = useInventory();
  const today = useToday();
  const [active, setActive] = useState("");
  const favorites: Entry[] = boxes.filter(b => b.profile?.favorite).map(b => ({ href: boxHref(b), name: b.name, note: b.qr_code }));
  const loans: Entry[] = [];
  const reminders: Entry[] = [];
  const sorted = items.filter(i => i.tracking).sort((a,b) => {
    const next = (row: Item) => [row.tracking?.loan?.due, row.tracking?.expires].filter(Boolean).sort()[0] ?? "9999";
    return next(a).localeCompare(next(b));
  });
  for (const item of sorted) {
    const box = boxById.get(item.box_id);
    if (!box) continue;
    const link = { href: boxHref(box) + "?item=" + encodeURIComponent(item.id), name: item.name };
    const { favorite, loan, expires } = item.tracking!;
    if (favorite) favorites.push({ ...link, note: box.name });
    if (loan) {
      const row = { ...link, note: loan.borrower + " (" + loan.quantity + ")" + (loan.due ? " / " + dueText(loan.due, today) : ""),
        urgent: !!loan.due && daysUntil(loan.due, today) <= 0 };
      loans.push(row);
      if (loan.due && daysUntil(loan.due, today) <= 7) reminders.push(row);
    }
    if (expires && daysUntil(expires, today) <= 7) reminders.push({ ...link, note: box.name + " / " + dueText(expires, today, true), urgent: daysUntil(expires, today) <= 0 });
  }
  const groups = [
    { name: "Reminders", icon: Bell, rows: reminders },
    { name: "On loan", icon: Users, rows: loans },
    { name: "Favorites", icon: Star, rows: favorites },
  ].filter(g => g.rows.length);
  const panel = groups.find(g => g.name === active);
  if (!groups.length) return null;
  return <section aria-label="Shortcuts" className="mb-4 space-y-2">
    <div className="flex flex-wrap gap-2">
      {groups.map(({ name, icon: Icon, rows }) => <button key={name} aria-expanded={active === name}
        className={"btn small " + (name === active ? "primary" : name === "Reminders" ? "border-amber-300 bg-amber-50 text-amber-900" : "")}
        onClick={() => setActive(name === active ? "" : name)}>
        <Icon /> {name} ({rows.length}) <ChevronDown />
      </button>)}
    </div>
    {panel && <div className="max-h-60 divide-y divide-linen-border overflow-y-auto rounded-2xl border border-linen-border bg-[#fffef8] px-4">
      {panel.rows.map((row, i) => <Link key={row.href + i} href={row.href} className="block py-3 text-sm font-semibold hover:underline">
        {row.name}<span className={"block text-xs font-medium " + (row.urgent ? "text-rose-700" : "text-ink-secondary")}>{row.note}</span>
      </Link>)}
    </div>}
  </section>;
}
