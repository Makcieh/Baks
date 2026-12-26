import { eq } from "drizzle-orm";
import { NextResponse } from "next/server";
import { boxes, items, pins, rooms } from "@/db/schema";
import {
  isPgForeignKeyViolation,
  isPgUniqueViolation,
  jsonError,
  requireDb,
} from "@/lib/api-helpers";
import {
  boxPayloadSchema,
  itemPayloadSchema,
  pinPayloadSchema,
  roomPayloadSchema,
  syncRequestSchema,
} from "@/lib/validation";

export const dynamic = "force-dynamic";

export async function POST(request: Request) {
  const { db, response } = await requireDb();
  if (!db) return response;

  let body: unknown;
  try {
    body = await request.json();
  } catch {
    return jsonError("Invalid JSON request body", 400);
  }

  const parsed = syncRequestSchema.safeParse(body);
  if (!parsed.success) {
    return jsonError("Invalid sync payload", 400, parsed.error.flatten());
  }


  const appliedOpIds: string[] = [];
  const failed: Array<{ opId: string; error: string; permanent?: boolean }> = [];

  for (const op of parsed.data.operations) {
    try {
      if (op.entity === "room") {
        if (op.action === "delete") {
          await db.delete(rooms).where(eq(rooms.id, op.entityId));
        } else {
          const data = roomPayloadSchema.parse({
            ...op.payload,
            id: op.entityId,
          });
          await db
            .insert(rooms)
            .values(data)
            .onConflictDoUpdate({
              target: rooms.id,
              set: {
                name: data.name,
                icon: data.icon,
                diorama_image_url: data.diorama_image_url,
                sort_order: data.sort_order,
              },
            });
        }
      } else if (op.entity === "pin") {
        if (op.action === "delete") {
          await db.delete(pins).where(eq(pins.id, op.entityId));
        } else {
          const data = pinPayloadSchema.parse({
            ...op.payload,
            id: op.entityId,
          });
          await db
            .insert(pins)
            .values({
              id: op.entityId,
              room_id: data.room_id,
              label: data.label,
              x_percent: data.x_percent,
              y_percent: data.y_percent,
              spot_photo_url: data.spot_photo_url,
              updated_at: data.updated_at,
            })
            .onConflictDoUpdate({
              target: pins.id,
              set: {
                room_id: data.room_id,
                label: data.label,
                x_percent: data.x_percent,
                y_percent: data.y_percent,
                spot_photo_url: data.spot_photo_url,
                updated_at: data.updated_at,
              },
            });
        }
      } else if (op.entity === "box") {
        if (op.action === "delete") {
          await db.delete(boxes).where(eq(boxes.id, op.entityId));
        } else {
          const data = boxPayloadSchema.parse({
            ...op.payload,
            id: op.entityId,
          });
          await db
            .insert(boxes)
            .values({
              id: op.entityId,
              pin_id: data.pin_id,
              name: data.name,
              qr_code: data.qr_code,
              profile: data.profile,
              thumbnail_url: data.thumbnail_url,
              updated_at: data.updated_at,
            })
            .onConflictDoUpdate({
              target: boxes.id,
              set: {
                pin_id: data.pin_id,
                name: data.name,
                qr_code: data.qr_code,
                profile: data.profile,
                thumbnail_url: data.thumbnail_url,
                updated_at: data.updated_at,
              },
            });
        }
      } else if (op.entity === "item") {
        if (op.action === "delete") {
          await db.delete(items).where(eq(items.id, op.entityId));
        } else {
          const data = itemPayloadSchema.parse({
            ...op.payload,
            id: op.entityId,
          });
          await db
            .insert(items)
            .values({
              id: op.entityId,
              box_id: data.box_id,
              name: data.name,
              category: data.category,
              quantity: data.quantity,
              photo_url: data.photo_url,
              notes: data.notes,
              tracking: data.tracking,
              checked: data.checked,
              updated_at: data.updated_at,
            })
            .onConflictDoUpdate({
              target: items.id,
              set: {
                box_id: data.box_id,
                name: data.name,
                category: data.category,
                quantity: data.quantity,
                photo_url: data.photo_url,
                notes: data.notes,
                tracking: data.tracking,
                checked: data.checked,
                updated_at: data.updated_at,
              },
            });
        }
      }
      appliedOpIds.push(op.opId);
    } catch (err) {
      if (isPgUniqueViolation(err)) {
        failed.push({
          opId: op.opId,
          error: "Duplicate QR code conflict with another box.",
          permanent: true,
        });
      } else if (isPgForeignKeyViolation(err)) {
        failed.push({
          opId: op.opId,
          error: "Parent room, pin, or box does not exist on the server yet.",
          permanent: false,
        });
      } else {
        failed.push({
          opId: op.opId,
          error: err instanceof Error ? err.message : "Operation failed",
          permanent: false,
        });
      }
    }
  }

  return NextResponse.json({
    configured: true,
    appliedOpIds,
    failed,
  });
}
