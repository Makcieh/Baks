import { desc, eq } from "drizzle-orm";
import { NextResponse } from "next/server";
import { serializeItem } from "@/db";
import { boxes, items } from "@/db/schema";
import { isPgForeignKeyViolation, jsonError, requireDb } from "@/lib/api-helpers";
import { itemPayloadSchema } from "@/lib/validation";

export const dynamic = "force-dynamic";

export async function GET(request: Request) {
  const { db, response } = await requireDb();
  if (!db) return response;

  const { searchParams } = new URL(request.url);
  const boxId = searchParams.get("boxId");

  const rows = boxId
    ? await db
        .select()
        .from(items)
        .where(eq(items.box_id, boxId))
        .orderBy(desc(items.updated_at))
    : await db.select().from(items).orderBy(desc(items.updated_at));

  return NextResponse.json({ items: rows.map(serializeItem) });
}

export async function POST(request: Request) {
  const { db, response } = await requireDb();
  if (!db) return response;

  const body = await request.json().catch(() => null);
  const parsed = itemPayloadSchema.safeParse(body);
  if (!parsed.success) {
    return jsonError("Invalid item payload", 400, parsed.error.flatten());
  }

  const id = parsed.data.id ?? `item-${crypto.randomUUID()}`;
  const now = parsed.data.updated_at;
  try {
    const [row] = await db
      .insert(items)
      .values({
        id,
        box_id: parsed.data.box_id,
        name: parsed.data.name,
        category: parsed.data.category,
        quantity: parsed.data.quantity,
        photo_url: parsed.data.photo_url,
        notes: parsed.data.notes,
        tracking: parsed.data.tracking,
        checked: parsed.data.checked,
        updated_at: now,
      })
      .returning();

    await db
      .update(boxes)
      .set({ updated_at: now })
      .where(eq(boxes.id, parsed.data.box_id));

    return NextResponse.json({ item: serializeItem(row) }, { status: 201 });
  } catch (err) {
    if (isPgForeignKeyViolation(err)) {
      return jsonError("Referenced box does not exist", 404);
    }
    return jsonError(err instanceof Error ? err.message : "Failed to create item", 500);
  }
}
