import { ilike, or } from "drizzle-orm";
import { NextResponse } from "next/server";
import { serializeBox, serializeItem, serializeRoom } from "@/db";
import { boxes, items, rooms } from "@/db/schema";
import { requireDb } from "@/lib/api-helpers";

export const dynamic = "force-dynamic";

export async function GET(request: Request) {
  const { db, response } = await requireDb();
  if (!db) return response;

  const { searchParams } = new URL(request.url);
  const q = (searchParams.get("q") ?? "").trim();
  if (!q) {
    return NextResponse.json({ rooms: [], boxes: [], items: [] });
  }

  const pattern = `%${q}%`;
  const [roomRows, boxRows, itemRows] = await Promise.all([
    db.select().from(rooms).where(ilike(rooms.name, pattern)).limit(10),
    db
      .select()
      .from(boxes)
      .where(or(ilike(boxes.name, pattern), ilike(boxes.qr_code, pattern)))
      .limit(25),
    db
      .select()
      .from(items)
      .where(
        or(
          ilike(items.name, pattern),
          ilike(items.category, pattern),
          ilike(items.notes, pattern)
        )
      )
      .limit(40),
  ]);

  return NextResponse.json({
    rooms: roomRows.map(serializeRoom),
    boxes: boxRows.map(serializeBox),
    items: itemRows.map(serializeItem),
  });
}
