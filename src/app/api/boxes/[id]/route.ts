import { desc, eq } from "drizzle-orm";
import { NextResponse } from "next/server";
import {
  serializeBox,
  serializeItem,
  serializePin,
  serializeRoom,
} from "@/db";
import { boxes, items, pins, rooms } from "@/db/schema";
import { isPgUniqueViolation, jsonError, requireDb } from "@/lib/api-helpers";
import { boxUpdateSchema } from "@/lib/validation";

export const dynamic = "force-dynamic";

type RouteContext = { params: Promise<{ id: string }> };

export async function GET(_request: Request, context: RouteContext) {
  const { db, response } = await requireDb();
  if (!db) return response;
  const { id } = await context.params;

  const [boxRow] = await db.select().from(boxes).where(eq(boxes.id, id));
  if (!boxRow) return jsonError("Box not found", 404);

  const [[pinRow], itemRows] = await Promise.all([
    db.select().from(pins).where(eq(pins.id, boxRow.pin_id)),
    db
      .select()
      .from(items)
      .where(eq(items.box_id, id))
      .orderBy(desc(items.updated_at)),
  ]);

  const [roomRow] = pinRow
    ? await db.select().from(rooms).where(eq(rooms.id, pinRow.room_id))
    : [];

  return NextResponse.json({
    box: serializeBox(boxRow),
    pin: pinRow ? serializePin(pinRow) : null,
    room: roomRow ? serializeRoom(roomRow) : null,
    items: itemRows.map(serializeItem),
  });
}

export async function PATCH(request: Request, context: RouteContext) {
  const { db, response } = await requireDb();
  if (!db) return response;
  const { id } = await context.params;

  const body = await request.json().catch(() => null);
  const parsed = boxUpdateSchema.safeParse(body);
  if (!parsed.success) {
    return jsonError("Invalid box update payload", 400, parsed.error.flatten());
  }

  try {
    const [row] = await db
      .update(boxes)
      .set({
        ...parsed.data,
        updated_at: new Date(),
      })
      .where(eq(boxes.id, id))
      .returning();

    if (!row) return jsonError("Box not found", 404);
    return NextResponse.json({ box: serializeBox(row) });
  } catch (err) {
    if (isPgUniqueViolation(err)) {
      return jsonError("A box with that QR code already exists", 409);
    }
    return jsonError(err instanceof Error ? err.message : "Failed to update box", 500);
  }
}

export async function DELETE(_request: Request, context: RouteContext) {
  const { db, response } = await requireDb();
  if (!db) return response;
  const { id } = await context.params;

  await db.delete(boxes).where(eq(boxes.id, id));
  return NextResponse.json({ deleted: true, id });
}
