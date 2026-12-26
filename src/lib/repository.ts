import type { Backup } from "./backup";
import { palette, colors, type Swatch } from "./box-style";
import { normalizeBoxCodePrefix } from "@/config/app";
import { createId } from "./format";
import { getMeta, offlineDb, setMeta } from "./offline-db";
import { getSyncState, refreshPendingCount, scheduleSync, syncWithServer } from "./sync";
import type {
  Box,
  Room,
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

// Keep the duplicate check and the write in the same IndexedDB transaction.
async function checkCode(code: string, id?: string) {
  if (!code || code.length > 64 || code === "." || code === "..") {
    throw new Error("Enter a valid QR code of up to 64 characters.");
  }
  const duplicate = await offlineDb.boxes
    .filter(b => b.id !== id && b.qr_code.toUpperCase() === code)
    .first();
  if (duplicate) throw new Error(`Box code "${code}" is already used by "${duplicate.name}".`);
}

async function enqueue(op: ReturnType<typeof makeOp>) {
  // In local mode, keep just the latest version, especially for photos.
  if (getSyncState().databaseConfigured === false) {
    await offlineDb.syncQueue.where("entityId").equals(op.entityId)
      .filter(row => row.entity === op.entity).delete();
  }
  await offlineDb.syncQueue.add(op);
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
    await enqueue(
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
    await enqueue(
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
      await enqueue(makeOp("pin", "delete", id));
    }
  );

  await refreshPendingCount();
  scheduleSync();
}

async function insertLocation(spot: NonNullable<Parameters<typeof createBox>[0]["newPin"]>, now: string) {
  const pin: Pin = {
    id: createId("pin"),
    room_id: spot.room_id,
    label: spot.label.trim(),
    x_percent: Number(
      Math.max(0, Math.min(100, spot.x_percent)).toFixed(2)
    ),
    y_percent: Number(
      Math.max(0, Math.min(100, spot.y_percent)).toFixed(2)
    ),
    spot_photo_url: spot.spot_photo_url ?? null,
    updated_at: now,
  };
  await offlineDb.pins.put(pin);
  await enqueue(
    makeOp("pin", "upsert", pin.id, pin as unknown as Record<string, unknown>)
  );
  return pin.id;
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
  profile?: Box["profile"];
  thumbnail_url?: string | null;
}): Promise<{ box: Box; pinId: string }> {
  const normalizedCode = input.qr_code.trim().toUpperCase();
  let createdBox!: Box;
  let finalPinId = input.pin_id ?? "";

  await offlineDb.transaction(
    "rw",
    [offlineDb.pins, offlineDb.boxes, offlineDb.syncQueue],
    async () => {
      const now = new Date().toISOString();
      await checkCode(normalizedCode);
      if (input.newPin) {
        finalPinId = await insertLocation(input.newPin, now);
      }

      if (!finalPinId || !(await offlineDb.pins.get(finalPinId))) {
        throw new Error("Choose a storage location.");
      }

      createdBox = {
        id: createId("box"),
        pin_id: finalPinId,
        name: input.name.trim(),
        qr_code: normalizedCode,
        profile: input.profile,
        thumbnail_url: input.thumbnail_url ?? null,
        updated_at: now,
      };
      await offlineDb.boxes.put(createdBox);
      await enqueue(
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
  patch: Partial<Pick<Box, "name" | "pin_id" | "qr_code" | "thumbnail_url" | "profile">>,
  newPin?: Parameters<typeof createBox>[0]["newPin"]
): Promise<Box | null> {
  let updated: Box | null = null;
  await offlineDb.transaction("rw", [offlineDb.pins, offlineDb.boxes, offlineDb.syncQueue], async () => {
    const existing = await offlineDb.boxes.get(id);
    if (!existing) return;
    if (patch.qr_code !== undefined) await checkCode(patch.qr_code.trim().toUpperCase(), id);
    if (newPin) patch = { ...patch, pin_id: await insertLocation(newPin, new Date().toISOString()) };
    if (patch.pin_id !== undefined && !(await offlineDb.pins.get(patch.pin_id))) {
      throw new Error("This storage pin no longer exists.");
    }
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
    await enqueue(
      makeOp("box", "upsert", updated.id, updated as unknown as Record<string, unknown>)
    );
  });

  await refreshPendingCount();
  scheduleSync();
  return updated;
}

export type Removed = { removedAt: string; box?: Box; items: Item[] };

async function archive(items: Item[], box?: Box) {
  const entry: Removed = { items, box, removedAt: new Date().toISOString() };
  await setMeta(createId("removed"), entry);
}

export async function deleteBox(id: string): Promise<void> {
  return deleteBoxes([id]);
}

export async function deleteBoxes(ids: string[]): Promise<void> {
  if (ids.length === 0) return;
  await offlineDb.transaction(
    "rw",
    [offlineDb.boxes, offlineDb.items, offlineDb.syncQueue, offlineDb.meta],
    async () => {
      for (const box of await offlineDb.boxes.where("id").anyOf(ids).toArray()) {
        const contents = await offlineDb.items.where("box_id").equals(box.id).toArray();
        await archive(contents, box);
        if (contents.length) await offlineDb.syncQueue.where("entityId").anyOf(contents.map(i => i.id))
          .filter(op => op.entity === "item" && op.action === "upsert" && op.payload?.box_id === box.id).delete();
      }
      await offlineDb.items.where("box_id").anyOf(ids).delete();
      await offlineDb.boxes.bulkDelete(ids);
      for (const id of ids) {
        await enqueue(makeOp("box", "delete", id));
      }
    }
  );

  await refreshPendingCount();
  scheduleSync();
}

function validateQuantity(item: Item) {
  if (!Number.isInteger(item.quantity) || item.quantity < 1 || item.quantity > 99999) throw new Error("Quantity must be between 1 and 99,999.");
  if ((item.tracking?.loan?.quantity ?? 0) > item.quantity) throw new Error("Quantity cannot be less than the number on loan.");
}

export async function createItem(input: {
  box_id: string;
  name: string;
  category: string;
  quantity: number;
  photo_url?: string | null;
  notes?: string;
  tracking?: Item["tracking"];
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
    tracking: input.tracking,
    checked: false,
    updated_at: now,
  };

  await offlineDb.transaction(
    "rw",
    [offlineDb.items, offlineDb.boxes, offlineDb.syncQueue],
    async () => {
      if (!(await offlineDb.boxes.get(item.box_id))) throw new Error("This box no longer exists.");
      validateQuantity(item);
      await offlineDb.items.put(item);
      await enqueue(
        makeOp("item", "upsert", item.id, item as unknown as Record<string, unknown>)
      );
      const box = await offlineDb.boxes.get(item.box_id);
      if (box) {
        const touched = { ...box, updated_at: now };
        await offlineDb.boxes.put(touched);
        await enqueue(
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
    Pick<Item, "box_id" | "name" | "category" | "quantity" | "photo_url" | "notes" | "checked" | "tracking">
  >
): Promise<Item | null> {
  let updated: Item | null = null;
  await offlineDb.transaction(
    "rw",
    [offlineDb.items, offlineDb.boxes, offlineDb.syncQueue],
    async () => {
      if (patch.box_id && !(await offlineDb.boxes.get(patch.box_id))) throw new Error("This box no longer exists.");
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
      validateQuantity(updated);
      await offlineDb.items.put(updated);
      await enqueue(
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
        await enqueue(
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
    [offlineDb.items, offlineDb.boxes, offlineDb.syncQueue, offlineDb.meta],
    async () => {
      const existing = await offlineDb.items.get(id);
      if (!existing) return;
      await archive([existing]);
      await offlineDb.items.delete(id);
      await enqueue(makeOp("item", "delete", id));
      if (existing) {
        const box = await offlineDb.boxes.get(existing.box_id);
        if (box) {
          const touched = { ...box, updated_at: new Date().toISOString() };
          await offlineDb.boxes.put(touched);
          await enqueue(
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
        await checkCode(updated.qr_code, box.id);
        await offlineDb.boxes.put(updated);
        await enqueue(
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
  if (!getSyncState().databaseConfigured || getSyncState().mode === "syncing") {
    throw new Error("Connect to Neon and wait for sync to finish first.");
  }
  await offlineDb.transaction(
    "rw",
    [
      offlineDb.rooms,
      offlineDb.pins,
      offlineDb.boxes,
      offlineDb.items,
      offlineDb.syncQueue,
      offlineDb.meta,
    ],
    async () => {
      const [allRooms, allPins, allBoxes, allItems] = await Promise.all([
        offlineDb.rooms.toArray(),
        offlineDb.pins.toArray(),
        offlineDb.boxes.toArray(),
        offlineDb.items.toArray(),
      ]);
      if (await getMeta("hasLocalDemoSeed", false)) await offlineDb.syncQueue.clear();
      else await offlineDb.syncQueue.filter(op => op.action === "upsert").delete();
      await setMeta("hasLocalDemoSeed", false);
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
  const result = await syncWithServer();
  if (result.mode !== "synced") throw new Error(result.lastError ?? "Snapshot queued for sync.");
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
  return offlineDb.transaction("r", [offlineDb.rooms, offlineDb.pins, offlineDb.boxes, offlineDb.items, offlineDb.meta], async () => {
    const [rooms, pins, boxes, items] = await Promise.all([
      offlineDb.rooms.orderBy("sort_order").toArray(),
      offlineDb.pins.toArray(),
      offlineDb.boxes.toArray(),
      offlineDb.items.toArray(),
    ]);
    return JSON.stringify(
      {
        exportedAt: new Date().toISOString(),
        version: 3,
        customColors: await getMeta<Swatch[]>("colors", []),
        rooms,
        pins,
        boxes,
        items,
      },
      null,
      2
    );
  });
}

export async function saveArea(value: string, id?: string) {
  const name = value.trim();
  if (!name || name.length > 80) throw new Error("Enter an area name up to 80 characters.");
  const area = await offlineDb.transaction("rw", offlineDb.rooms, offlineDb.syncQueue, async () => {
    const rooms = await offlineDb.rooms.toArray();
    const existing = rooms.find(r => r.id === id);
    if (id && !existing) throw new Error("Area no longer exists.");
    if (rooms.some(r => r.id !== id && r.name.toLowerCase() === name.toLowerCase())) throw new Error("This area already exists.");
    const row: Room = existing ? { ...existing, name } : {
      id: createId("room"), name, icon: "package", diorama_image_url: "/icon.svg", sort_order: Math.min(1000, rooms.length),
    };
    await offlineDb.rooms.put(row);
    await enqueue(makeOp("room", "upsert", row.id, { ...row }));
    return row;
  });
  await refreshPendingCount();
  scheduleSync();
  return area;
}

export async function saveColor(input: Swatch, previous?: string) {
  const name = input.name.trim();
  const hex = input.hex;
  if (!name || name.length > 32 || !/^#[a-f0-9]{6}$/i.test(hex)) throw new Error("Choose a color and enter a name.");
  await offlineDb.transaction("rw", offlineDb.boxes, offlineDb.meta, offlineDb.syncQueue, async () => {
    const saved = await getMeta<Swatch[]>("colors", []);
    const boxes = await offlineDb.boxes.toArray();
    const available = palette(boxes, saved);
    if (previous && (Object.hasOwn(colors, previous) || !available.has(previous))) throw new Error("Select a custom color.");
    if ([...available.keys()].some(key => key !== previous && key.toLowerCase() === name.toLowerCase())) throw new Error("This color name is taken.");
    await setMeta("colors", [...saved.filter(c => c.name !== previous), { name, hex }]);
    if (previous) for (const box of boxes) {
      if (box.profile?.color !== previous) continue;
      const updated = { ...box, profile: { ...box.profile, color: name, hex }, updated_at: new Date().toISOString() };
      await offlineDb.boxes.put(updated);
      await enqueue(makeOp("box", "upsert", box.id, updated));
    }
  });
  await refreshPendingCount();
  scheduleSync();
  return { name, hex };
}

export async function removeLegacySamples() {
  const db = offlineDb;
  // Only identifiers are needed to clean up earlier local installations.
  const seed = {
    rooms: ["bedroom","living-room","attic","gaming-room","kitchen-pantry","garage-workshop","home-office"].map(id => ({ id })),
    pins: ["pin-bed-under","pin-bed-wardrobe","pin-bed-shelf","pin-liv-console","pin-liv-bookcase","pin-att-rack","pin-att-chest","pin-gam-desk","pin-gam-cubes","pin-kit-pantry","pin-kit-island","pin-gar-bench","pin-gar-rack","pin-off-archive","pin-off-pedestal"].map(id => ({ id })),
    boxes: ["box-bed-04","box-bed-05","box-bed-06","box-bed-01","box-bed-02","box-bed-03","box-liv-01","box-liv-02","box-att-01","box-att-02","box-att-03","box-gam-01","box-gam-02","box-kit-01","box-kit-02","box-gar-01","box-gar-02","box-off-01","box-off-02"].map(id => ({ id })),
    items: ["item-1","item-2","item-3","item-4","item-5","item-6","item-7","item-8","item-9","item-10","item-11","item-12","item-13","item-14","item-15","item-16","item-17","item-18","item-19","item-20","item-21","item-22","item-23","item-24","item-25","item-26","item-27","item-28","item-29","item-30","item-31","item-32"].map(id => ({ id })),
  };
  await db.transaction("rw", [db.rooms, db.pins, db.boxes, db.items, db.meta, db.syncQueue, db.recentScans], async () => {
    if (getSyncState().databaseConfigured || getSyncState().mode === "syncing") throw new Error("Samples are only available locally.");
    if (!await getMeta("hasLocalDemoSeed", false)) throw new Error("No local samples found.");
    const changed = new Set((await db.syncQueue.toArray()).map(op => op.entityId));
    const archived = await db.meta.where("key").startsWith("removed-").toArray();
    for (const row of archived) {
      const entry = row.value as Removed;
      if (entry.box) changed.add(entry.box.pin_id);
      for (const item of entry.items) changed.add(item.box_id);
    }
    const original = new Set(seed.items.map(i => i.id));
    const protectedBoxes = new Set((await db.items.toArray()).filter(i => changed.has(i.id) || !original.has(i.id)).map(i => i.box_id));
    for (const box of seed.boxes) {
      if (changed.has(box.id) || protectedBoxes.has(box.id)) continue;
      await db.items.where("box_id").equals(box.id).delete();
      await db.recentScans.where("boxId").equals(box.id).delete();
      await db.boxes.delete(box.id);
    }
    for (const p of seed.pins) {
      if (!changed.has(p.id) && !await db.boxes.where("pin_id").equals(p.id).count()) await db.pins.delete(p.id);
    }
    for (const r of seed.rooms) {
      if (!changed.has(r.id) && !await db.pins.where("room_id").equals(r.id).count()) await db.rooms.delete(r.id);
    }
    // Retained examples can still reference starter records that need a full snapshot before sync.
    if (!await db.rooms.count()) await setMeta("hasLocalDemoSeed", false);
    await setMeta("samplesRemoved", true);
  });
}

async function queueRestored(kind: SyncEntity, row: Room | Pin | Box | Item) {
  await offlineDb.syncQueue.where("entityId").equals(row.id).filter(op => op.entity === kind).delete();
  await enqueue(makeOp(kind, "upsert", row.id, { ...row }));
}

export async function restoreRemoved(key: string) {
  const db = offlineDb;
  await db.transaction("rw", [db.meta, db.pins, db.boxes, db.items, db.syncQueue], async () => {
    if (!key.startsWith("removed-")) throw new Error("Invalid record.");
    const entry = await getMeta<Removed | null>(key, null);
    if (!entry) throw new Error("This record is no longer in Recently removed.");
    const { box, items } = entry;
    if (box) {
      if (!await db.pins.get(box.pin_id)) throw new Error("The original storage location is missing.");
      if (await db.boxes.get(box.id)) throw new Error("This box already exists.");
      await checkCode(box.qr_code);
      await db.boxes.add(box);
      await queueRestored("box", box);
    }
    for (const item of items) {
      if (!await db.boxes.get(item.box_id)) throw new Error("Restore the original box first.");
      if (await db.items.get(item.id)) throw new Error("This item already exists.");
      await db.items.add(item);
      await queueRestored("item", item);
    }
    await db.meta.delete(key);
  });
  await refreshPendingCount();
  scheduleSync();
}

export async function restoreBackup(data: Backup, overwrite = false) {
  const db = offlineDb;
  await db.transaction("rw", [db.rooms, db.pins, db.boxes, db.items, db.meta, db.syncQueue], async () => {
    const existing = await getMeta<Swatch[]>("colors", []);
    const palette = new Map(existing.map(c => [c.name.toLowerCase(), c]));
    for (const c of data.customColors) {
      const key = c.name.toLowerCase();
      if (overwrite || !palette.has(key)) palette.set(key, c);
    }
    await setMeta("colors", [...palette.values()]);
    for (const row of data.rooms) {
      if (!overwrite && await db.rooms.get(row.id)) continue;
      await db.rooms.put(row);
      await queueRestored("room", row);
    }
    for (const row of data.pins) {
      if (!overwrite && await db.pins.get(row.id)) continue;
      await db.pins.put(row);
      await queueRestored("pin", row);
    }
    for (const row of data.boxes) {
      if (!overwrite && await db.boxes.get(row.id)) continue;
      await checkCode(row.qr_code, row.id);
      await db.boxes.put(row);
      await queueRestored("box", row);
    }
    for (const row of data.items) {
      if (!overwrite && await db.items.get(row.id)) continue;
      validateQuantity(row);
      await db.items.put(row);
      await queueRestored("item", row);
    }
  });
  await refreshPendingCount();
  scheduleSync();
}
