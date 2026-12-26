import { eq } from "drizzle-orm";
import { NextResponse } from "next/server";
import { serializePin } from "@/db";
import { pins } from "@/db/schema";
import { jsonError, requireDb } from "@/lib/api-helpers";
import { pinUpdateSchema } from "@/lib/validation";

export const dynamic = "force-dynamic";

type RouteContext = { params: Promise<{ id: string }> };

export async function GET(_request: Request, context: RouteContext) {
  const { db, response } = await requireDb();
  if (!db) return response;
  const { id } = await context.params;

  const [row] = await db.select().from(pins).where(eq(pins.id, id));
  if (!row) return jsonError("Pin not found", 404);
  return NextResponse.json({ pin: serializePin(row) });
}

export async function PATCH(request: Request, context: RouteContext) {
  const { db, response } = await requireDb();
  if (!db) return response;
  const { id } = await context.params;

  const body = await request.json().catch(() => null);
  const parsed = pinUpdateSchema.safeParse(body);
  if (!parsed.success) {
    return jsonError("Invalid pin update payload", 400, parsed.error.flatten());
  }

  const [row] = await db
    .update(pins)
    .set({
      ...parsed.data,
      updated_at: new Date(),
    })
    .where(eq(pins.id, id))
    .returning();

  if (!row) return jsonError("Pin not found", 404);
  return NextResponse.json({ pin: serializePin(row) });
}

export async function DELETE(_request: Request, context: RouteContext) {
  const { db, response } = await requireDb();
  if (!db) return response;
  const { id } = await context.params;

  await db.delete(pins).where(eq(pins.id, id));
  return NextResponse.json({ deleted: true, id });
}
