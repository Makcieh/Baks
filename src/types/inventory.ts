import type { Profile } from "@/lib/box-style";
export interface Room {
  id: string;
  name: string;
  icon: string;
  diorama_image_url: string;
  sort_order: number;
}

export interface Pin {
  id: string;
  room_id: string;
  label: string;
  x_percent: number;
  y_percent: number;
  spot_photo_url: string | null;
  updated_at: string;
}

export interface Box {
  id: string;
  pin_id: string;
  name: string;
  qr_code: string;
  profile?: Profile | null;
  thumbnail_url: string | null;
  updated_at: string;
}

export interface Tracking {
  favorite?: boolean;
  expires?: string;
  loan?: { borrower: string; due?: string; quantity: number };
}

export interface Item {
  tracking?: Tracking | null;
  id: string;
  box_id: string;
  name: string;
  category: string;
  quantity: number;
  photo_url: string | null;
  notes: string;
  checked: boolean;
  updated_at: string;
}

export interface InventorySnapshot {
  rooms: Room[];
  pins: Pin[];
  boxes: Box[];
  items: Item[];
}

export type SyncEntity = "room" | "pin" | "box" | "item";
export type SyncAction = "upsert" | "delete";

export interface SyncOperation {
  seq?: number;
  opId: string;
  entity: SyncEntity;
  action: SyncAction;
  entityId: string;
  payload?: Record<string, unknown>;
  createdAt: string;
  attempts: number;
  lastError?: string | null;
}

export type SyncMode =
  | "idle"
  | "syncing"
  | "synced"
  | "offline"
  | "local-only"
  | "error";

export interface SyncState {
  mode: SyncMode;
  pendingCount: number;
  lastSyncedAt: string | null;
  lastError: string | null;
  databaseConfigured: boolean | null;
}

export interface RecentScan {
  id?: number;
  boxId: string;
  qrCode: string;
  boxName: string;
  roomName: string;
  scannedAt: string;
}

export interface BoxWithMeta extends Box {
  pin?: Pin;
  room?: Room;
  itemCount: number;
  totalUnits: number;
  checkedCount: number;
}

export interface PinWithMeta extends Pin {
  room?: Room;
  boxes: Box[];
  boxCount: number;
  itemCount: number;
}
