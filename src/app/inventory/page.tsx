"use client";

import Link from "next/link";
import { useSearchParams } from "next/navigation";
import { useState } from "react";
import { Search, X } from "lucide-react";
import { useInventory } from "@/components/inventory-provider";
import { usePalette } from "@/components/organizers";
import { BoxRow } from "@/components/ui";
import { types, sizes, styleOf } from "@/lib/box-style";
import { pluralize } from "@/lib/format";
import { boxHref, matchesBox, matchesItem } from "@/lib/inventory";

export default function InventoryPage() {
  const query = useSearchParams().get("q") ?? "";
  return <InventoryList key={query} initialQuery={query} />;
}

function InventoryList({ initialQuery }: { initialQuery: string }) {
  const { rooms, boxes, items, contents, location } = useInventory();
  const [query, setQuery] = useState(initialQuery);
  const [room, setRoom] = useState("");
  const [category, setCategory] = useState("");
  const choices = usePalette();
  const [kind, setKind] = useState("");
  const [color, setColor] = useState("");
  const [size, setSize] = useState("");
  const [order, setOrder] = useState("recent");
  const q = query.trim().toLowerCase();
  const categories = Array.from(new Set(items.map(item => item.category))).sort();
  const results = boxes.flatMap(box => {
    const place = location(box);
    if (room && place.room?.id !== room) return [];
    const profile = styleOf(box);
    if ((kind && profile.kind !== kind) || (size && profile.size !== size) || (color && profile.color !== color)) return [];
    const boxMatch = matchesBox(box, place.label, q);
    const matches = contents(box).filter(item =>
      (!category || item.category === category) && (boxMatch || matchesItem(item, q)));
    return (boxMatch && !category) || matches.length ? [{ box, matches }] : [];
  });
  if (order === "color") results.sort((a, b) => styleOf(a.box).color.localeCompare(styleOf(b.box).color) || a.box.name.localeCompare(b.box.name));
  if (order === "name") results.sort((a, b) => a.box.name.localeCompare(b.box.name));
  if (order === "code") results.sort((a, b) => a.box.qr_code.localeCompare(b.box.qr_code));

  return (
    <section className="mx-auto max-w-6xl space-y-6 py-2">
      <div>
        <h1 className="page-title">Inventory</h1>
        <p role="status" className="mt-2 text-sm text-ink-secondary">
          {pluralize(results.length, "box", "boxes")} · {pluralize(results.reduce((n, row) => n + row.matches.length, 0), "item")}
        </p>
      </div>
      <div className="grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-[1fr_13rem_11rem_11rem]">
        <div className="relative col-span-full lg:col-auto">
          <Search className="pointer-events-none absolute left-3 top-3.5 size-4 text-ink-muted" />
          <input type="search" aria-label="Filter inventory" className="input pl-10" placeholder="Find by name, color, type, size or location..."
            value={query} onChange={e => setQuery(e.target.value)} />
        </div>
        <select className="input" value={room} aria-label="Filter by area" onChange={e => setRoom(e.target.value)}>
          <option value="">All areas</option>
          {rooms.map(r => <option key={r.id} value={r.id}>{r.name}</option>)}
        </select>
        <select className="input" value={category} aria-label="Filter by category" onChange={e => setCategory(e.target.value)}>
          <option value="">All categories</option>
          {categories.map(c => <option key={c}>{c}</option>)}
        </select>
        <select className="input col-span-full sm:col-auto" value={order} aria-label="Sort by" onChange={e => setOrder(e.target.value)}>
          <option value="recent">Recently updated</option>
          <option value="name">Box name</option>
          <option value="color">Color name</option>
          <option value="code">QR code</option>
        </select>
      </div>
      <div className="grid grid-cols-3 gap-2">
        <select className="input" aria-label="Filter by type" value={kind} onChange={e => setKind(e.target.value)}>
          <option value="">All types</option>
          {Object.entries(types).map(([id, name]) => <option key={id} value={id}>{name}</option>)}
        </select>
        <select className="input" aria-label="Filter by color" value={color} onChange={e => setColor(e.target.value)}>
          <option value="">All colors</option>
          {[...choices.keys()].map(name => <option key={name}>{name}</option>)}
        </select>
        <select className="input" aria-label="Filter by size" value={size} onChange={e => setSize(e.target.value)}>
          <option value="">All sizes</option>
          {sizes.map(name => <option key={name}>{name}</option>)}
        </select>
      </div>
      {(q || room || category || kind || color || size) && <button className="btn small" onClick={() => {
        setQuery(""); setRoom(""); setCategory(""); setKind(""); setColor(""); setSize("");
      }}><X /> Clear filters</button>}
      {!results.length && <div className="card-subtle py-16 text-center text-ink-secondary">
        {boxes.length ? "No boxes or items match these filters." : "Create a box to start your inventory."}
      </div>}
      <div className="grid items-start gap-4 md:grid-cols-2 xl:grid-cols-3">
        {results.map(({ box, matches }) => (
          <article key={box.id} className="card-elevated min-w-0 p-2">
            <BoxRow box={box} showLocation />
            {(q || category) && matches.length > 0 && (
              <div className="border-t border-linen-border pt-1">
                {matches.map(item => <Link key={item.id} className="flex gap-2 rounded-lg px-3 py-2 text-sm hover:bg-linen"
                  href={`${boxHref(box)}?item=${encodeURIComponent(item.id)}`}>
                  <span className="flex-1">{item.name}</span>
                  <span className="text-ink-secondary">× {item.quantity}</span>
                </Link>)}
              </div>
            )}
          </article>
        ))}
      </div>
    </section>
  );
}
