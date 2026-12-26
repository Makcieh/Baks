import { readBackup } from "../src/lib/backup";
import { daysUntil, localDay, storedUnits } from "../src/lib/tracking";
import "fake-indexeddb/auto";
import assert from "node:assert/strict";
import { after, beforeEach, test } from "node:test";
import { buildQrPayload, extractBoxCodeFromScan, generateNextBoxCode } from "../src/config/app";
import { buildStarterSeed } from "../src/db/seed-data";
import { indexInventory } from "../src/lib/inventory";
import { offlineDb as db, setMeta } from "../src/lib/offline-db";
import { applyPrefixToExistingBoxes, createBox, createItem, deleteItem, deleteBox, exportInventoryJson, restoreBackup, restoreRemoved, updateItem, deletePin, removeLegacySamples, updateBox } from "../src/lib/repository";
import { boxPayloadSchema } from "../src/lib/validation";
import { syncWithServer } from "../src/lib/sync";

async function resetLocalDemoData(prefix: string): Promise<void> {
  const seed = buildStarterSeed(prefix);
  await db.transaction(
    "rw",
    [
      db.rooms,
      db.pins,
      db.boxes,
      db.items,
      db.syncQueue,
      db.recentScans,
      db.meta,
    ],
    async () => {
      await Promise.all([
        db.meta.clear(),
        db.rooms.clear(),
        db.pins.clear(),
        db.boxes.clear(),
        db.items.clear(),
        db.syncQueue.clear(),
        db.recentScans.clear(),
      ]);
      await db.rooms.bulkPut(seed.rooms);
      await db.pins.bulkPut(seed.pins);
      await db.boxes.bulkPut(seed.boxes);
      await db.items.bulkPut(seed.items);
    }
  );
  await setMeta("initialized", true);
  await setMeta("hasLocalDemoSeed", true);

}

beforeEach(async () => { await resetLocalDemoData("BAKS"); });
after(() => db.close());

test("labels resolve both compact codes and encoded web links", () => {
  const data = indexInventory(buildStarterSeed("Home"));
  assert.equal(data.findBox(" home-bed-04 ")?.id, "box-bed-04");
  const code = "HOME-BED 07";
  assert.equal(extractBoxCodeFromScan(buildQrPayload(code, "url", "https://example.test/")), code);
  assert.equal(generateNextBoxCode("HOME-", "bedroom", "Bedroom", data.boxes.map(b => b.qr_code)), "HOME-BED-07");
  for (const box of data.boxes) assert.ok(data.location(box).room);
  for (const item of data.items) assert.ok(data.boxById.has(item.box_id));
});

test("two simultaneous saves cannot claim one code or leave an extra pin", async () => {
  const input = {
    name: "Gear", qr_code: "custom-1",
    newPin: { room_id: "bedroom", label: "Drawer", x_percent: 25, y_percent: 65 },
  };
  const count = await db.pins.count();
  const results = await Promise.allSettled([createBox(input), createBox({ ...input, qr_code: " CUSTOM-1 " })]);
  assert.equal(results.filter(r => r.status === "fulfilled").length, 1);
  assert.equal(await db.pins.count(), count + 1);
  assert.equal(await db.boxes.where("qr_code").equals("CUSTOM-1").count(), 1);
});

test("prefix changes roll back on a collision", async () => {
  await createBox({ pin_id: "pin-bed-under", name: "Custom", qr_code: "NEW-BED-06" });
  await assert.rejects(applyPrefixToExistingBoxes("BAKS", "NEW"), /already used/);
  assert.equal((await db.boxes.get("box-bed-01"))?.qr_code, "BAKS-BED-01");
});

test("removing a pin cascades to its boxes and contents, but leaves other pins intact", async () => {
  await deletePin("pin-bed-under");
  assert.equal(await db.boxes.get("box-bed-04"), undefined);
  assert.equal(await db.items.where("box_id").equals("box-bed-04").count(), 0);
  assert.ok(await db.boxes.get("box-bed-01"));
  await assert.rejects(createItem({ box_id: "box-bed-04", name: "Cord", category: "Cables", quantity: 1 }), /no longer exists/);
});

test("remove samples preserves personal boxes, edited samples and their locations", async () => {
  const own = await createBox({ name: "Personal", pin_id: "pin-bed-under", qr_code: "HOME-009" });
  await updateBox("box-bed-01", { name: "My sweaters" });
  await removeLegacySamples();
  assert.equal(await db.boxes.count(), 2);
  assert.ok(await db.boxes.get(own.box.id));
  assert.equal((await db.boxes.get("box-bed-01"))?.name, "My sweaters");
  assert.ok(await db.pins.get("pin-bed-under"));
  assert.equal(await db.rooms.count(), 1);
});

test("restoring a box and a standalone item preserves loans and IDs", async () => {
  const item = await createItem({ box_id: "box-bed-04", name: "Kit", category: "Tools", quantity: 3,
    tracking: { loan: { borrower: "Ali", quantity: 2, due: "2027-01-01" } } });
  assert.equal(storedUnits([item]), 1);
  await assert.rejects(updateItem(item.id, { quantity: 1 }), /on loan/);
  await deleteItem(item.id);
  const removed = await db.meta.where("key").startsWith("removed-").first();
  await deleteBox(item.box_id);
  const keys = await db.meta.where("key").startsWith("removed-").primaryKeys();
  await assert.rejects(restoreRemoved(removed!.key), /original box/);
  await restoreRemoved(keys.find(k => k !== removed!.key)!);
  await restoreRemoved(removed!.key);
  assert.deepEqual(await db.items.get(item.id), item);
  assert.equal(await db.items.where("box_id").equals(item.box_id).count(), 6);
});

test("backup merge, replacement and rollback are atomic", async () => {
  const data = readBackup(await exportInventoryJson());
  const row = data.boxes[0];
  await updateBox(row.id, { name: "Edited" });
  await restoreBackup(data);
  assert.equal((await db.boxes.get(row.id))?.name, "Edited");
  await restoreBackup(data, true);
  assert.equal((await db.boxes.get(row.id))?.name, row.name);
  data.rooms.push({ ...data.rooms[0], id: "room-extra" });
  data.boxes.push({ ...row, id: "duplicate" });
  await assert.rejects(restoreBackup(data), /already used/);
  assert.equal(await db.rooms.get("room-extra"), undefined);
  assert.throws(() => readBackup(JSON.stringify(data)), /duplicate/);
  assert.throws(() => readBackup("{}"), /Invalid/);
});

test("reminder dates use local calendar days across year boundaries", () => {
  assert.equal(daysUntil("2027-01-01", localDay(new Date(2026, 11, 31, 23, 55))), 1);
});

test("queued edits stay local without an enabled signed-in database", async t => {
  await setMeta("hasLocalDemoSeed", false);
  await updateBox("box-bed-01", { name: "Private box" });
  const nav = Object.getOwnPropertyDescriptor(globalThis, "navigator");
  Object.defineProperty(globalThis, "navigator", { value: { onLine: true }, configurable: true });
  Object.defineProperty(globalThis, "window", { value: {}, configurable: true });
  t.after(() => {
    Reflect.deleteProperty(globalThis, "window");
    if (nav) Object.defineProperty(globalThis, "navigator", nav);
    else Reflect.deleteProperty(globalThis, "navigator");
  });
  for (const configured of [false, true]) {
    const calls: string[] = [];
    const mock = t.mock.method(globalThis, "fetch", async (url: string) => {
      calls.push(url);
      return Response.json({ configured, enabled: configured, connected: false });
    });
    assert.equal((await syncWithServer()).mode, "local-only");
    assert.deepEqual(calls, ["/api/session"]);
    assert.equal(await db.syncQueue.count(), 1);
    mock.mock.restore();
  }
});

test("a server-side QR conflict keeps the local edit queued until a correction succeeds", async t => {
  const snapshot = buildStarterSeed("BAKS");
  await setMeta("hasLocalDemoSeed", false);
  await updateBox("box-bed-01", { qr_code: "CONFLICT" });
  const nav = Object.getOwnPropertyDescriptor(globalThis, "navigator");
  Object.defineProperty(globalThis, "navigator", { value: { onLine: true }, configurable: true });
  Object.defineProperty(globalThis, "window", { value: {}, configurable: true });
  t.after(() => {
    Reflect.deleteProperty(globalThis, "window");
    if (nav) Object.defineProperty(globalThis, "navigator", nav);
    else Reflect.deleteProperty(globalThis, "navigator");
  });
  t.mock.method(globalThis, "fetch", async (url: string, options: RequestInit) => {
    if (url === "/api/session") return Response.json({ configured: true, enabled: true, connected: true });
    if (url === "/api/bootstrap") return Response.json({ configured: true, snapshot });
    const { operations } = JSON.parse(String(options.body));
    const appliedOpIds = [];
    const failed = [];
    for (const op of operations) {
      if (op.payload.qr_code === "CONFLICT") failed.push({ opId: op.opId, permanent: true, error: "Duplicate QR" });
      else {
        appliedOpIds.push(op.opId);
        snapshot.boxes = snapshot.boxes.map(b => b.id === op.entityId ? op.payload : b);
      }
    }
    return Response.json({ appliedOpIds, failed });
  });
  const state = await syncWithServer();
  assert.equal(state.mode, "error");
  assert.equal(state.pendingCount, 1);
  assert.equal((await db.boxes.get("box-bed-01"))?.qr_code, "CONFLICT");
  Reflect.deleteProperty(globalThis, "window");
  const profile = {
    kind: "basket", color: "Plum", size: "Large", locationPhoto: "data:image/jpeg;base64,AAAA", marker: { x: 25, y: 45 },
  } as const;
  await updateBox("box-bed-01", { qr_code: "CORRECTED", profile });
  Object.defineProperty(globalThis, "window", { value: {}, configurable: true });
  assert.equal((await syncWithServer()).mode, "synced");
  assert.equal(await db.syncQueue.count(), 0);
  const box = await db.boxes.get("box-bed-01");
  assert.deepEqual(boxPayloadSchema.parse(box).profile, profile);
  assert.equal(boxPayloadSchema.safeParse({ ...box, profile: { ...profile, marker: { x: 101, y: 1 } } }).success, false);
  assert.equal((await db.boxes.get("box-bed-01"))?.qr_code, "CORRECTED");
});
