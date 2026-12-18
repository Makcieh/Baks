import Dexie, { type Table } from "dexie";
import type {
  Box,
  Item,
  Pin,
  RecentScan,
  Room,
  SyncOperation,
} from "@/types/inventory";

export interface MetaEntry {
  key: string;
  value: unknown;
}

class BaksOfflineDatabase extends Dexie {
  rooms!: Table<Room, string>;
  pins!: Table<Pin, string>;
  boxes!: Table<Box, string>;
  items!: Table<Item, string>;
  syncQueue!: Table<SyncOperation, number>;
  meta!: Table<MetaEntry, string>;
  recentScans!: Table<RecentScan, number>;

  constructor() {
    super("baks-inventory-db");
    this.version(1).stores({
      rooms: "id, sort_order, name",
      pins: "id, room_id, label, updated_at",
      boxes: "id, pin_id, qr_code, name, updated_at",
      items: "id, box_id, name, category, checked, updated_at",
      syncQueue: "++seq, opId, entity, entityId, createdAt",
      meta: "key",
      recentScans: "++id, boxId, scannedAt",
    });
  }
}

export const offlineDb = new BaksOfflineDatabase();

export async function getMeta<T>(key: string, fallback: T): Promise<T> {
  const row = await offlineDb.meta.get(key);
  return row ? (row.value as T) : fallback;
}

export async function setMeta(key: string, value: unknown): Promise<void> {
  await offlineDb.meta.put({ key, value });
}
