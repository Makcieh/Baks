import { description, styleOf } from "./box-style";
import type { Box, InventorySnapshot, Item, Pin, Room } from "@/types/inventory";

function groupBy<T>(rows: T[], key: (row: T) => string) {
  const groups = new Map<string, T[]>();
  for (const row of rows) {
    const id = key(row);
    const group = groups.get(id);
    if (group) group.push(row);
    else groups.set(id, [row]);
  }
  return groups;
}

export function indexInventory(snapshot: InventorySnapshot) {
  const { rooms, pins, boxes, items } = snapshot;
  const roomById = new Map(rooms.map(room => [room.id, room]));
  const pinById = new Map(pins.map(pin => [pin.id, pin]));
  const boxById = new Map(boxes.map(box => [box.id, box]));
  const itemsByBox = groupBy(items, item => item.box_id);
  const boxesByPin = groupBy(boxes, box => box.pin_id);
  const pinsByRoom = groupBy(pins, pin => pin.room_id);

  function location(box: Box) {
    const pin = pinById.get(box.pin_id);
    const room = pin && roomById.get(pin.room_id);
    return { pin, room, label: [room?.name, pin?.label].filter(Boolean).join(" · ") };
  }

  return {
    ...snapshot, roomById, pinById, boxById, location,
    pinsIn: (room: Room) => pinsByRoom.get(room.id) ?? [],
    boxesAt: (pin: Pin) => boxesByPin.get(pin.id) ?? [],
    contents: (box: Box) => itemsByBox.get(box.id) ?? [],
    findBox: (code: string) => boxes.find(box => box.qr_code.toUpperCase() === code.trim().toUpperCase()) ?? boxById.get(code),
  };
}

export type Inventory = ReturnType<typeof indexInventory>;

export function matchesItem(item: Item, query: string) {
  return [item.name, item.category, item.notes, item.tracking?.loan?.borrower ?? ""].some(value => value.toLowerCase().includes(query));
}

export function matchesBox(box: Box, location: string, query: string) {
  const fields = [box.name, box.qr_code, location, description(styleOf(box))].join(" ").toLowerCase();
  return query.trim().toLowerCase().split(/\s+/).every(word => fields.includes(word));
}

export function roomHref(room: Room, pin?: Pin) {
  const params = new URLSearchParams({ room: room.id });
  if (pin) params.set("pin", pin.id);
  return `/?${params}`;
}

export function boxHref(box: Box) {
  return `/boxes/${encodeURIComponent(box.id)}`;
}
