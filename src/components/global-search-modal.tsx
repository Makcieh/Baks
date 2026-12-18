"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import { useRouter } from "next/navigation";
import { useLiveQuery } from "dexie-react-hooks";
import { ArrowRight, Package, Search, Tag, X } from "lucide-react";
import { offlineDb } from "@/lib/offline-db";
import { RoomIcon } from "./room-icon";

export function GlobalSearchModal({
  open,
  onClose,
}: {
  open: boolean;
  onClose: () => void;
}) {
  const router = useRouter();
  const inputRef = useRef<HTMLInputElement | null>(null);
  const [query, setQuery] = useState("");

  const rooms = useLiveQuery(() => offlineDb.rooms.orderBy("sort_order").toArray(), []) ?? [];
  const pins = useLiveQuery(() => offlineDb.pins.toArray(), []) ?? [];
  const boxes = useLiveQuery(() => offlineDb.boxes.toArray(), []) ?? [];
  const items = useLiveQuery(() => offlineDb.items.toArray(), []) ?? [];

  useEffect(() => {
    if (open) {
      setQuery("");
      setTimeout(() => inputRef.current?.focus(), 20);
    }
  }, [open]);

  useEffect(() => {
    if (!open) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") onClose();
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [open, onClose]);

  const maps = useMemo(() => {
    const roomById = new Map(rooms.map((r) => [r.id, r]));
    const pinById = new Map(pins.map((p) => [p.id, p]));
    const boxById = new Map(boxes.map((b) => [b.id, b]));
    return { roomById, pinById, boxById };
  }, [rooms, pins, boxes]);

  const results = useMemo(() => {
    const q = query.trim().toLowerCase();
    if (!q) {
      return {
        rooms: rooms.slice(0, 4),
        boxes: [...boxes]
          .sort((a, b) => b.updated_at.localeCompare(a.updated_at))
          .slice(0, 4),
        items: [],
      };
    }

    const matchedRooms = rooms.filter((r) => r.name.toLowerCase().includes(q));
    const matchedBoxes = boxes
      .filter((b) => {
        const pin = maps.pinById.get(b.pin_id);
        const room = pin ? maps.roomById.get(pin.room_id) : undefined;
        return (
          b.name.toLowerCase().includes(q) ||
          b.qr_code.toLowerCase().includes(q) ||
          pin?.label.toLowerCase().includes(q) ||
          room?.name.toLowerCase().includes(q)
        );
      })
      .slice(0, 8);

    const matchedItems = items
      .filter(
        (i) =>
          i.name.toLowerCase().includes(q) ||
          i.category.toLowerCase().includes(q) ||
          i.notes.toLowerCase().includes(q)
      )
      .slice(0, 12);

    return { rooms: matchedRooms, boxes: matchedBoxes, items: matchedItems };
  }, [query, rooms, boxes, items, maps]);

  if (!open) return null;

  const hasQuery = query.trim().length > 0;
  const totalCount =
    results.rooms.length + results.boxes.length + results.items.length;

  function go(href: string) {
    onClose();
    router.push(href);
  }

  return (
    <div
      className="no-print fixed inset-0 z-50 flex items-start justify-center bg-ink/35 px-3 pt-16 backdrop-blur-[2px] sm:pt-24"
      onClick={onClose}
    >
      <div
        className="card-elevated flex max-h-[75dvh] w-full max-w-xl flex-col overflow-hidden"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex items-center gap-3 border-b border-linen-border px-4 py-3.5">
          <Search className="h-4 w-4 shrink-0 text-ink-muted" />
          <input
            ref={inputRef}
            type="text"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            onKeyDown={(e) => {
              if (e.key === "Enter" && hasQuery) {
                go(`/inventory?q=${encodeURIComponent(query.trim())}`);
              }
            }}
            placeholder="Search items, box codes, rooms, or spots…"
            className="w-full bg-transparent text-sm text-ink outline-none placeholder:text-ink-muted"
          />
          {hasQuery && (
            <button
              type="button"
              onClick={() => setQuery("")}
              className="rounded-lg p-1 text-ink-muted hover:bg-linen hover:text-ink"
              aria-label="Clear search"
            >
              <X className="h-4 w-4" />
            </button>
          )}
          <kbd className="font-mono-code hidden rounded-md border border-linen-border bg-linen px-1.5 py-0.5 text-[10px] text-ink-muted sm:inline">
            ESC
          </kbd>
        </div>

        <div className="overflow-y-auto p-3">
          {totalCount === 0 ? (
            <div className="py-10 text-center">
              <p className="text-sm font-medium text-ink">
                No matches for &ldquo;{query.trim()}&rdquo;
              </p>
              <p className="mt-1 text-xs text-ink-muted">
                Searches run instantly offline across your cached inventory.
              </p>
            </div>
          ) : (
            <div className="space-y-4">
              {results.items.length > 0 && (
                <div>
                  <p className="px-2 pb-1.5 text-[11px] font-semibold uppercase tracking-wider text-ink-muted">
                    Items ({results.items.length})
                  </p>
                  <div className="space-y-1">
                    {results.items.map((item) => {
                      const box = maps.boxById.get(item.box_id);
                      const pin = box ? maps.pinById.get(box.pin_id) : undefined;
                      const room = pin ? maps.roomById.get(pin.room_id) : undefined;
                      return (
                        <button
                          key={item.id}
                          type="button"
                          onClick={() => go(`/boxes/${item.box_id}`)}
                          className="flex w-full items-center justify-between gap-3 rounded-xl px-2.5 py-2 text-left transition hover:bg-linen"
                        >
                          <div className="flex min-w-0 items-center gap-2.5">
                            <div className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg bg-cobalt-soft text-cobalt">
                              <Tag className="h-3.5 w-3.5" />
                            </div>
                            <div className="min-w-0">
                              <p className="truncate text-sm font-medium text-ink">
                                {item.name}
                              </p>
                              <p className="truncate text-xs text-ink-muted">
                                {box?.name ?? "Unknown box"}
                                {room ? ` · ${room.name}` : ""}
                                {pin ? ` · ${pin.label}` : ""}
                              </p>
                            </div>
                          </div>
                          <div className="flex shrink-0 items-center gap-2">
                            <span className="font-mono-code rounded-md bg-linen-deep px-1.5 py-0.5 text-[11px] font-medium text-ink-secondary">
                              ×{item.quantity}
                            </span>
                            {box && (
                              <span className="font-mono-code hidden text-[11px] font-semibold text-sky-accent-hover sm:inline">
                                {box.qr_code}
                              </span>
                            )}
                          </div>
                        </button>
                      );
                    })}
                  </div>
                </div>
              )}

              {results.boxes.length > 0 && (
                <div>
                  <p className="px-2 pb-1.5 text-[11px] font-semibold uppercase tracking-wider text-ink-muted">
                    {hasQuery ? `Boxes (${results.boxes.length})` : "Recent Boxes"}
                  </p>
                  <div className="space-y-1">
                    {results.boxes.map((box) => {
                      const pin = maps.pinById.get(box.pin_id);
                      const room = pin ? maps.roomById.get(pin.room_id) : undefined;
                      return (
                        <button
                          key={box.id}
                          type="button"
                          onClick={() => go(`/boxes/${box.id}`)}
                          className="flex w-full items-center justify-between gap-3 rounded-xl px-2.5 py-2 text-left transition hover:bg-linen"
                        >
                          <div className="flex min-w-0 items-center gap-2.5">
                            <div className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg bg-sky-soft text-sky-accent-hover">
                              <Package className="h-4 w-4" />
                            </div>
                            <div className="min-w-0">
                              <p className="truncate text-sm font-medium text-ink">
                                {box.name}
                              </p>
                              <p className="truncate text-xs text-ink-muted">
                                {room?.name ?? "Room"}
                                {pin ? ` · ${pin.label}` : ""}
                              </p>
                            </div>
                          </div>
                          <span className="font-mono-code shrink-0 rounded-md border border-sky-border bg-sky-soft px-2 py-0.5 text-[11px] font-semibold text-sky-accent-hover">
                            {box.qr_code}
                          </span>
                        </button>
                      );
                    })}
                  </div>
                </div>
              )}

              {results.rooms.length > 0 && (
                <div>
                  <p className="px-2 pb-1.5 text-[11px] font-semibold uppercase tracking-wider text-ink-muted">
                    {hasQuery ? `Rooms (${results.rooms.length})` : "Jump to Room"}
                  </p>
                  <div className="grid grid-cols-2 gap-1.5">
                    {results.rooms.map((room) => (
                      <button
                        key={room.id}
                        type="button"
                        onClick={() => go(`/?room=${encodeURIComponent(room.id)}`)}
                        className="flex items-center justify-between rounded-xl border border-linen-border bg-linen/50 px-3 py-2 text-left text-xs font-semibold text-ink transition hover:border-cobalt hover:bg-cobalt-soft/50"
                      >
                        <span className="flex items-center gap-2 truncate">
                          <RoomIcon name={room.icon} className="h-3.5 w-3.5 text-cobalt" />
                          <span className="truncate">{room.name}</span>
                        </span>
                        <ArrowRight className="h-3.5 w-3.5 shrink-0 text-ink-muted" />
                      </button>
                    ))}
                  </div>
                </div>
              )}
            </div>
          )}
        </div>

        {hasQuery && (
          <div className="flex items-center justify-between border-t border-linen-border bg-linen/50 px-4 py-2.5 text-xs">
            <span className="text-ink-muted">Offline instant search</span>
            <button
              type="button"
              onClick={() => go(`/inventory?q=${encodeURIComponent(query.trim())}`)}
              className="inline-flex items-center gap-1 font-semibold text-cobalt hover:underline"
            >
              See all in Inventory
              <ArrowRight className="h-3 w-3" />
            </button>
          </div>
        )}
      </div>
    </div>
  );
}
