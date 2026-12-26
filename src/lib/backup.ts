import { z } from "zod";
import { boxPayloadSchema, itemPayloadSchema, pinPayloadSchema, roomPayloadSchema } from "./validation";

const required = { id: z.string().trim().min(1).max(120), updated_at: z.string().datetime({ offset: true }) };
const backup = z.object({
  version: z.union([z.literal(1), z.literal(2), z.literal(3)]),
  exportedAt: z.string().datetime({ offset: true }),
  customColors: z.array(z.object({ name: z.string().trim().min(1).max(32), hex: z.string().regex(/^#[a-f0-9]{6}$/i) })).default([]),
  rooms: z.array(roomPayloadSchema),
  pins: z.array(pinPayloadSchema.extend(required)),
  boxes: z.array(boxPayloadSchema.extend(required)),
  items: z.array(itemPayloadSchema.extend(required)),
});
export type Backup = z.infer<typeof backup>;

export function readBackup(text: string): Backup {
  let parsed;
  try { parsed = backup.safeParse(JSON.parse(text)); }
  catch { throw new Error("Choose a JSON backup exported from Baks."); }
  if (!parsed.success) throw new Error("Invalid or unsupported backup. Check " + parsed.error.issues[0].path.join(".") + ".");
  const data = parsed.data;
  function unique(values: string[]) {
    const ids = new Set(values);
    if (ids.size !== values.length) throw new Error("The backup contains duplicate IDs, codes or color names.");
    return ids;
  }
  const rooms = unique(data.rooms.map(row => row.id));
  const pins = unique(data.pins.map(row => row.id));
  const boxes = unique(data.boxes.map(row => row.id));
  unique(data.items.map(row => row.id));
  unique(data.boxes.map(row => row.qr_code));
  unique(data.customColors.map(row => row.name.toLowerCase()));
  if (data.pins.some(row => !rooms.has(row.room_id)) || data.boxes.some(row => !pins.has(row.pin_id)) ||
    data.items.some(row => !boxes.has(row.box_id) || (row.tracking?.loan?.quantity ?? 0) > row.quantity)) {
    throw new Error("The backup has missing locations, missing boxes or invalid quantities.");
  }
  return data;
}
