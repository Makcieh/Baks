import { neon } from "@neondatabase/serverless";
import { drizzle, type NeonHttpDatabase } from "drizzle-orm/neon-http";
import * as schema from "./schema";
import { DEFAULT_ROOMS } from "./seed-data";
import type { Box, Item, Pin, Room } from "@/types/inventory";

export type AppDatabase = NeonHttpDatabase<typeof schema>;

const globalForDb = globalThis as unknown as {
  __baksDb?: AppDatabase;
  __baksDbUrl?: string;
};

export function isDatabaseConfigured(): boolean {
  return Boolean(process.env.DATABASE_URL?.trim());
}

export function getDb(): AppDatabase | null {
  const url = process.env.DATABASE_URL?.trim();
  if (!url) return null;

  if (globalForDb.__baksDb && globalForDb.__baksDbUrl === url) {
    return globalForDb.__baksDb;
  }

  const sql = neon(url);
  const db = drizzle(sql, { schema });
  globalForDb.__baksDb = db;
  globalForDb.__baksDbUrl = url;
  return db;
}

export async function ensureDefaultRooms(db: AppDatabase): Promise<void> {
  await db.insert(schema.rooms).values(DEFAULT_ROOMS).onConflictDoNothing();
}

export function serializeRoom(row: schema.RoomRow): Room {
  return {
    id: row.id,
    name: row.name,
    icon: row.icon,
    diorama_image_url: row.diorama_image_url,
    sort_order: row.sort_order,
  };
}

export function serializePin(row: schema.PinRow): Pin {
  return {
    id: row.id,
    room_id: row.room_id,
    label: row.label,
    x_percent: row.x_percent,
    y_percent: row.y_percent,
    spot_photo_url: row.spot_photo_url ?? null,
    updated_at:
      row.updated_at instanceof Date
        ? row.updated_at.toISOString()
        : String(row.updated_at),
  };
}

export function serializeBox(row: schema.BoxRow): Box {
  return {
    id: row.id,
    pin_id: row.pin_id,
    name: row.name,
    qr_code: row.qr_code,
    thumbnail_url: row.thumbnail_url ?? null,
    updated_at:
      row.updated_at instanceof Date
        ? row.updated_at.toISOString()
        : String(row.updated_at),
  };
}

export function serializeItem(row: schema.ItemRow): Item {
  return {
    id: row.id,
    box_id: row.box_id,
    name: row.name,
    category: row.category,
    quantity: row.quantity,
    photo_url: row.photo_url ?? null,
    notes: row.notes,
    checked: row.checked,
    updated_at:
      row.updated_at instanceof Date
        ? row.updated_at.toISOString()
        : String(row.updated_at),
  };
}
