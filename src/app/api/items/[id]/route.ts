import { eq } from "drizzle-orm";
import { NextResponse } from "next/server";
import { serializeItem } from "@/db";
import { boxes, items } from "@/db/schema";
import { jsonError, requireDb } from "@/lib/api-helpers";
import { itemUpdateSchema } from "@/lib/validation";

export const dynamic = "force-dynamic";

type RouteContext = { params: Promise<{ id: string }> };

export async function GET(_request: Request, context: RouteContext) {
  const { db, response } = await requireDb();
  if (!db) return response;
  const { id } = await context.params;

  const [row] = await db.select().from(items).where(eq(items.id, id));
  if (!row) return jsonError("Item not found", 404);
  return NextResponse.json({ item: serializeItem(row) });
}

export async function PATCH(request: Request, context: RouteContext) {
  const { db, response } = await requireDb();
  if (!db) return response;
  const { id } = await context.params;

  const body = await request.json().catch(() => null);
  const parsed = itemUpdateSchema.safeParse(body);
  if (!parsed.success) {
    return jsonError("Invalid item update payload", 400, parsed.error.flatten());
  }

  const now = new Date();
  const [row] = await db
    .update(items)
    .set({
      ...parsed.data,
      updated_at: now,
    })
    .where(eq(items.id, id))
    .returning();

  if (!row) return jsonError("Item not found", 404);

  await db.update(boxes).set({ updated_at: now }).where(eq(boxes.id, row.box_id));
  return NextResponse.json({ item: serializeItem(row) });
}

export async function DELETE(_request: Request, context: RouteContext) {
  const { db, response } = await requireDb();
  if (!db) return response;
  const { id } = await context.params;

  const [existing] = await db.select().from(items).where(eq(items.id, id));
  await db.delete(items).where(eq(items.id, id));
  if (existing) {
    await db
      .update(boxes)
      .set({ updated_at: new Date() })
      .where(eq(boxes.id, existing.box_id));
  }
  return NextResponse.json({ deleted: true, id });
}
