import { asc } from "drizzle-orm";
import { NextResponse } from "next/server";
import { ensureDefaultRooms, serializeRoom } from "@/db";
import { rooms } from "@/db/schema";
import { jsonError, requireDb } from "@/lib/api-helpers";
import { roomPayloadSchema } from "@/lib/validation";

export const dynamic = "force-dynamic";

export async function GET() {
  const { db, response } = requireDb();
  if (!db) return response;

  await ensureDefaultRooms(db);
  const rows = await db
    .select()
    .from(rooms)
    .orderBy(asc(rooms.sort_order), asc(rooms.name));
  return NextResponse.json({ rooms: rows.map(serializeRoom) });
}

export async function POST(request: Request) {
  const { db, response } = requireDb();
  if (!db) return response;

  const body = await request.json().catch(() => null);
  const parsed = roomPayloadSchema.safeParse(body);
  if (!parsed.success) {
    return jsonError("Invalid room payload", 400, parsed.error.flatten());
  }

  const [row] = await db
    .insert(rooms)
    .values(parsed.data)
    .onConflictDoUpdate({
      target: rooms.id,
      set: {
        name: parsed.data.name,
        icon: parsed.data.icon,
        diorama_image_url: parsed.data.diorama_image_url,
        sort_order: parsed.data.sort_order,
      },
    })
    .returning();

  return NextResponse.json({ room: serializeRoom(row) }, { status: 201 });
}
