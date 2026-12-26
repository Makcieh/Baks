"use client";

import { createContext, Suspense, useContext, type ReactNode } from "react";
import { useLiveQuery } from "dexie-react-hooks";
import { LoaderCircle } from "lucide-react";
import { offlineDb as db } from "@/lib/offline-db";
import { indexInventory, type Inventory } from "@/lib/inventory";
import { useSync } from "./providers";

const InventoryContext = createContext<Inventory | null>(null);

export function useInventory() {
  const data = useContext(InventoryContext);
  if (!data) throw new Error("Inventory provider missing");
  return data;
}

function Loading() {
  return <p role="status" className="flex items-center justify-center gap-2 py-24 text-sm text-ink-secondary">
    <LoaderCircle className="size-4 animate-spin" /> Loading inventory…
  </p>;
}

export function InventoryProvider({ children }: { children: ReactNode }) {
  const { ready } = useSync();
  const data = useLiveQuery(async () => {
    if (!ready) return null;
    return db.transaction("r", [db.rooms, db.pins, db.boxes, db.items], async () => {
      const [rooms, pins, boxes, items] = await Promise.all([
        db.rooms.orderBy("sort_order").toArray(),
        db.pins.orderBy("updated_at").reverse().toArray(),
        db.boxes.orderBy("updated_at").reverse().toArray(),
        db.items.orderBy("name").toArray(),
      ]);
      return indexInventory({ rooms, pins, boxes, items });
    });
  }, [ready]);

  if (!data) return <Loading />;
  return (
    <InventoryContext.Provider value={data}>
      <Suspense fallback={<Loading />}>{children}</Suspense>
    </InventoryContext.Provider>
  );
}
