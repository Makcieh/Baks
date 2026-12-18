import { normalizeBoxCodePrefix } from "@/config/app";
import { buildStarterSeed } from "@/db/seed-data";
import { createId } from "./format";
import { offlineDb, setMeta } from "./offline-db";
import { refreshPendingCount, scheduleSync, syncWithServer } from "./sync";
import type {
  Box,
  Item,
  Pin,
  SyncAction,
  SyncEntity,
} from "@/types/inventory";

function makeOp(
  entity: SyncEntity,
  action: SyncAction,
  entityId: string,
  payload?: Record<string, unknown>
) {
  return {
    opId: createId("op"),
    entity,
    action,
    entityId,
    payload,
    createdAt: new Date().toISOString(),
    attempts: 0,
    lastError: null,
  };
}

export async function createPin(input: {
  room_id: string;
  label: string;
  x_percent: number;
  y_percent: number;
  spot_photo_url?: string | null;
}): Promise<Pin> {
  const pin: Pin = {
    id: createId("pin"),
    room_id: input.room_id,
    label: input.label.trim(),
    x_percent: Number(Math.max(0, Math.min(100, input.x_percent)).toFixed(2)),
    y_percent: Number(Math.max(0, Math.min(100, input.y_percent)).toFixed(2)),
    spot_photo_url: input.spot_photo_url ?? null,
    updated_at: new Date().toISOString(),
  };

  await offlineDb.transaction("rw", [offlineDb.pins, offlineDb.syncQueue], async () => {
    await offlineDb.pins.put(pin);
    await offlineDb.syncQueue.add(
      makeOp("pin", "upsert", pin.id, pin as unknown as Record<string, unknown>)
    );
  });

  await refreshPendingCount();
  scheduleSync();
  return pin;
}

export async function updatePin(
  id: string,
  patch: Partial<Pick<Pin, "label" | "x_percent" | "y_percent" | "spot_photo_url" | "room_id">>
): Promise<Pin | null> {
  let updated: Pin | null = null;
  await offlineDb.transaction("rw", [offlineDb.pins, offlineDb.syncQueue], async () => {
    const existing = await offlineDb.pins.get(id);
    if (!existing) return;
    updated = {
      ...existing,
      ...patch,
      label: patch.label !== undefined ? patch.label.trim() : existing.label,
      x_percent:
        patch.x_percent !== undefined
          ? Number(Math.max(0, Math.min(100, patch.x_percent)).toFixed(2))
          : existing.x_percent,
      y_percent:
        patch.y_percent !== undefined
          ? Number(Math.max(0, Math.min(100, patch.y_percent)).toFixed(2))
          : existing.y_percent,
      updated_at: new Date().toISOString(),
    };
    await offlineDb.pins.put(updated);
    await offlineDb.syncQueue.add(
      makeOp("pin", "upsert", updated.id, updated as unknown as Record<string, unknown>)
    );
  });

  await refreshPendingCount();
  scheduleSync();
  return updated;
}

export async function deletePin(id: string): Promise<void> {
  await offlineDb.transaction(
    "rw",
    [offlineDb.pins, offlineDb.boxes, offlineDb.items, offlineDb.syncQueue],
    async () => {
      const childBoxes = await offlineDb.boxes.where("pin_id").equals(id).toArray();
      const boxIds = childBoxes.map((b) => b.id);
      if (boxIds.length > 0) {
        await offlineDb.items.where("box_id").anyOf(boxIds).delete();
        await offlineDb.boxes.where("pin_id").equals(id).delete();
      }
      await offlineDb.pins.delete(id);
      await offlineDb.syncQueue.add(makeOp("pin", "delete", id));
    }
  );

  await refreshPendingCount();
  scheduleSync();
}

export async function createBox(input: {
  pin_id?: string;
  newPin?: {
    room_id: string;
    label: string;
    x_percent: number;
    y_percent: number;
    spot_photo_url?: string | null;
  };
  name: string;
  qr_code: string;
  thumbnail_url?: string | null;
}): Promise<{ box: Box; pinId: string }> {
  const normalizedCode = input.qr_code.trim().toUpperCase();
  const duplicate = await offlineDb.boxes
    .filter((b) => b.qr_code.toUpperCase() === normalizedCode)
    .first();
  if (duplicate) {
    throw new Error(`Box code "${normalizedCode}" is already used by "${duplicate.name}".`);
  }

  let createdBox!: Box;
  let finalPinId = input.pin_id ?? "";

  await offlineDb.transaction(
    "rw",
    [offlineDb.pins, offlineDb.boxes, offlineDb.syncQueue],
    async () => {
      const now = new Date().toISOString();
      if (input.newPin) {
        const pin: Pin = {
          id: createId("pin"),
          room_id: input.newPin.room_id,
          label: input.newPin.label.trim(),
          x_percent: Number(
            Math.max(0, Math.min(100, input.newPin.x_percent)).toFixed(2)
          ),
          y_percent: Number(
            Math.max(0, Math.min(100, input.newPin.y_percent)).toFixed(2)
          ),
          spot_photo_url: input.newPin.spot_photo_url ?? null,
          updated_at: now,
        };
        await offlineDb.pins.put(pin);
        await offlineDb.syncQueue.add(
          makeOp("pin", "upsert", pin.id, pin as unknown as Record<string, unknown>)
        );
        finalPinId = pin.id;
      }

      if (!finalPinId) {
        throw new Error("Please choose or place a storage pin on the room map.");
      }

      createdBox = {
        id: createId("box"),
        pin_id: finalPinId,
        name: input.name.trim(),
        qr_code: normalizedCode,
        thumbnail_url: input.thumbnail_url ?? null,
        updated_at: now,
      };
      await offlineDb.boxes.put(createdBox);
      await offlineDb.syncQueue.add(
        makeOp(
          "box",
          "upsert",
          createdBox.id,
          createdBox as unknown as Record<string, unknown>
        )
      );
    }
  );

  await refreshPendingCount();
  scheduleSync();
  return { box: createdBox, pinId: finalPinId };
}

export async function updateBox(
  id: string,
  patch: Partial<Pick<Box, "name" | "pin_id" | "qr_code" | "thumbnail_url">>
): Promise<Box | null> {
  if (patch.qr_code !== undefined) {
    const normalized = patch.qr_code.trim().toUpperCase();
    const duplicate = await offlineDb.boxes
      .filter((b) => b.id !== id && b.qr_code.toUpperCase() === normalized)
      .first();
    if (duplicate) {
      throw new Error(`Box code "${normalized}" is already used by "${duplicate.name}".`);
    }
  }

  let updated: Box | null = null;
  await offlineDb.transaction("rw", [offlineDb.boxes, offlineDb.syncQueue], async () => {
    const existing = await offlineDb.boxes.get(id);
    if (!existing) return;
    updated = {
      ...existing,
      ...patch,
      name: patch.name !== undefined ? patch.name.trim() : existing.name,
      qr_code:
        patch.qr_code !== undefined
          ? patch.qr_code.trim().toUpperCase()
          : existing.qr_code,
      updated_at: new Date().toISOString(),
    };
    await offlineDb.boxes.put(updated);
    await offlineDb.syncQueue.add(
      makeOp("box", "upsert", updated.id, updated as unknown as Record<string, unknown>)
    );
  });

  await refreshPendingCount();
  scheduleSync();
  return updated;
}

export async function deleteBox(id: string): Promise<void> {
  await offlineDb.transaction(
    "rw",
    [offlineDb.boxes, offlineDb.items, offlineDb.syncQueue],
    async () => {
      await offlineDb.items.where("box_id").equals(id).delete();
      await offlineDb.boxes.delete(id);
      await offlineDb.syncQueue.add(makeOp("box", "delete", id));
    }
  );

  await refreshPendingCount();
  scheduleSync();
}

export async function deleteBoxes(ids: string[]): Promise<void> {
  if (ids.length === 0) return;
  await offlineDb.transaction(
    "rw",
    [offlineDb.boxes, offlineDb.items, offlineDb.syncQueue],
    async () => {
      await offlineDb.items.where("box_id").anyOf(ids).delete();
      await offlineDb.boxes.bulkDelete(ids);
      for (const id of ids) {
        await offlineDb.syncQueue.add(makeOp("box", "delete", id));
      }
    }
  );

  await refreshPendingCount();
  scheduleSync();
}

export async function createItem(input: {
  box_id: string;
  name: string;
  category: string;
  quantity: number;
  photo_url?: string | null;
  notes?: string;
}): Promise<Item> {
  const now = new Date().toISOString();
  const item: Item = {
    id: createId("item"),
    box_id: input.box_id,
    name: input.name.trim(),
    category: input.category.trim() || "Misc",
    quantity: Math.max(1, Math.round(input.quantity || 1)),
    photo_url: input.photo_url ?? null,
    notes: (input.notes ?? "").trim(),
    checked: false,
    updated_at: now,
  };

  await offlineDb.transaction(
    "rw",
    [offlineDb.items, offlineDb.boxes, offlineDb.syncQueue],
    async () => {
      await offlineDb.items.put(item);
      await offlineDb.syncQueue.add(
        makeOp("item", "upsert", item.id, item as unknown as Record<string, unknown>)
      );
      const box = await offlineDb.boxes.get(item.box_id);
      if (box) {
        const touched = { ...box, updated_at: now };
        await offlineDb.boxes.put(touched);
        await offlineDb.syncQueue.add(
          makeOp("box", "upsert", touched.id, touched as unknown as Record<string, unknown>)
        );
      }
    }
  );

  await refreshPendingCount();
  scheduleSync();
  return item;
}

export async function updateItem(
  id: string,
  patch: Partial<
    Pick<Item, "box_id" | "name" | "category" | "quantity" | "photo_url" | "notes" | "checked">
  >
): Promise<Item | null> {
  let updated: Item | null = null;
  await offlineDb.transaction(
    "rw",
    [offlineDb.items, offlineDb.boxes, offlineDb.syncQueue],
    async () => {
      const existing = await offlineDb.items.get(id);
      if (!existing) return;
      const now = new Date().toISOString();
      updated = {
        ...existing,
        ...patch,
        name: patch.name !== undefined ? patch.name.trim() : existing.name,
        category:
          patch.category !== undefined
            ? patch.category.trim() || "Misc"
            : existing.category,
        quantity:
          patch.quantity !== undefined
            ? Math.max(1, Math.round(patch.quantity))
            : existing.quantity,
        notes: patch.notes !== undefined ? patch.notes.trim() : existing.notes,
        updated_at: now,
      };
      await offlineDb.items.put(updated);
      await offlineDb.syncQueue.add(
        makeOp(
          "item",
          "upsert",
          updated.id,
          updated as unknown as Record<string, unknown>
        )
      );
      const box = await offlineDb.boxes.get(updated.box_id);
      if (box) {
        const touched = { ...box, updated_at: now };
        await offlineDb.boxes.put(touched);
        await offlineDb.syncQueue.add(
          makeOp("box", "upsert", touched.id, touched as unknown as Record<string, unknown>)
        );
      }
    }
  );

  await refreshPendingCount();
  scheduleSync();
  return updated;
}

export async function deleteItem(id: string): Promise<void> {
  await offlineDb.transaction(
    "rw",
    [offlineDb.items, offlineDb.boxes, offlineDb.syncQueue],
    async () => {
      const existing = await offlineDb.items.get(id);
      await offlineDb.items.delete(id);
      await offlineDb.syncQueue.add(makeOp("item", "delete", id));
      if (existing) {
        const box = await offlineDb.boxes.get(existing.box_id);
        if (box) {
          const touched = { ...box, updated_at: new Date().toISOString() };
          await offlineDb.boxes.put(touched);
          await offlineDb.syncQueue.add(
            makeOp(
              "box",
              "upsert",
              touched.id,
              touched as unknown as Record<string, unknown>
            )
          );
        }
      }
    }
  );

  await refreshPendingCount();
  scheduleSync();
}

export async function applyPrefixToExistingBoxes(
  oldPrefixInput: string,
  newPrefixInput: string
): Promise<number> {
  const oldPrefix = normalizeBoxCodePrefix(oldPrefixInput);
  const newPrefix = normalizeBoxCodePrefix(newPrefixInput);
  if (oldPrefix === newPrefix) return 0;

  let count = 0;
  const matcher = new RegExp(`^${oldPrefix}-`, "i");
  await offlineDb.transaction("rw", [offlineDb.boxes, offlineDb.syncQueue], async () => {
    const allBoxes = await offlineDb.boxes.toArray();
    const now = new Date().toISOString();
    for (const box of allBoxes) {
      if (matcher.test(box.qr_code)) {
        const updated: Box = {
          ...box,
          qr_code: box.qr_code.replace(matcher, `${newPrefix}-`).toUpperCase(),
          updated_at: now,
        };
        await offlineDb.boxes.put(updated);
        await offlineDb.syncQueue.add(
          makeOp("box", "upsert", updated.id, updated as unknown as Record<string, unknown>)
        );
        count += 1;
      }
    }
  });

  if (count > 0) {
    await refreshPendingCount();
    scheduleSync();
  }
  return count;
}

export async function pushAllLocalToNeon(): Promise<void> {
  await offlineDb.transaction(
    "rw",
    [
      offlineDb.rooms,
      offlineDb.pins,
      offlineDb.boxes,
      offlineDb.items,
      offlineDb.syncQueue,
    ],
    async () => {
      const [allRooms, allPins, allBoxes, allItems] = await Promise.all([
        offlineDb.rooms.toArray(),
        offlineDb.pins.toArray(),
        offlineDb.boxes.toArray(),
        offlineDb.items.toArray(),
      ]);
      await offlineDb.syncQueue.clear();
      for (const r of allRooms) {
        await offlineDb.syncQueue.add(
          makeOp("room", "upsert", r.id, r as unknown as Record<string, unknown>)
        );
      }
      for (const p of allPins) {
        await offlineDb.syncQueue.add(
          makeOp("pin", "upsert", p.id, p as unknown as Record<string, unknown>)
        );
      }
      for (const b of allBoxes) {
        await offlineDb.syncQueue.add(
          makeOp("box", "upsert", b.id, b as unknown as Record<string, unknown>)
        );
      }
      for (const i of allItems) {
        await offlineDb.syncQueue.add(
          makeOp("item", "upsert", i.id, i as unknown as Record<string, unknown>)
        );
      }
    }
  );
  await refreshPendingCount();
  await syncWithServer();
}

export async function resetLocalDemoData(prefix: string): Promise<void> {
  const seed = buildStarterSeed(prefix);
  await offlineDb.transaction(
    "rw",
    [
      offlineDb.rooms,
      offlineDb.pins,
      offlineDb.boxes,
      offlineDb.items,
      offlineDb.syncQueue,
      offlineDb.recentScans,
      offlineDb.meta,
    ],
    async () => {
      await Promise.all([
        offlineDb.rooms.clear(),
        offlineDb.pins.clear(),
        offlineDb.boxes.clear(),
        offlineDb.items.clear(),
        offlineDb.syncQueue.clear(),
        offlineDb.recentScans.clear(),
      ]);
      await offlineDb.rooms.bulkPut(seed.rooms);
      await offlineDb.pins.bulkPut(seed.pins);
      await offlineDb.boxes.bulkPut(seed.boxes);
      await offlineDb.items.bulkPut(seed.items);
    }
  );
  await setMeta("initialized", true);
  await setMeta("hasLocalDemoSeed", true);
  await refreshPendingCount();
}

export async function recordRecentScan(entry: {
  boxId: string;
  qrCode: string;
  boxName: string;
  roomName: string;
}): Promise<void> {
  await offlineDb.transaction("rw", offlineDb.recentScans, async () => {
    const existing = await offlineDb.recentScans
      .where("boxId")
      .equals(entry.boxId)
      .toArray();
    for (const row of existing) {
      if (row.id !== undefined) await offlineDb.recentScans.delete(row.id);
    }
    await offlineDb.recentScans.add({
      ...entry,
      scannedAt: new Date().toISOString(),
    });
    const all = await offlineDb.recentScans.orderBy("scannedAt").reverse().toArray();
    if (all.length > 12) {
      const overflow = all
        .slice(12)
        .map((r) => r.id)
        .filter((id): id is number => id !== undefined);
      if (overflow.length > 0) await offlineDb.recentScans.bulkDelete(overflow);
    }
  });
}

export async function exportInventoryJson(): Promise<string> {
  const [rooms, pins, boxes, items] = await Promise.all([
    offlineDb.rooms.orderBy("sort_order").toArray(),
    offlineDb.pins.toArray(),
    offlineDb.boxes.toArray(),
    offlineDb.items.toArray(),
  ]);
  return JSON.stringify(
    {
      exportedAt: new Date().toISOString(),
      version: 1,
      rooms,
      pins,
      boxes,
      items,
    },
    null,
    2
  );
}
