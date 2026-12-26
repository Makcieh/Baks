import { types, sizes } from "./box-style";
import { z } from "zod";

const MAX_DATA_URL_LENGTH = 2_500_000;

export function isSafeImageUrl(value: string): boolean {
  const trimmed = value.trim();
  if (!trimmed) return true;
  if (trimmed.startsWith("/")) return true;
  if (/^https?:\/\//i.test(trimmed)) return true;
  if (
    /^data:image\/(png|jpeg|jpg|webp|gif|avif);base64,/i.test(trimmed) &&
    trimmed.length <= MAX_DATA_URL_LENGTH
  ) {
    return true;
  }
  return false;
}

export const optionalImageUrlSchema = z
  .string()
  .nullable()
  .optional()
  .transform((v) => {
    if (v === undefined || v === null) return null;
    const t = v.trim();
    return t.length > 0 ? t : null;
  })
  .refine((v) => v === null || isSafeImageUrl(v), {
    message: "Image must be a relative path, http(s) URL, or image data URL",
  });

export const isoDateSchema = z
  .string()
  .optional()
  .transform((v) => {
    if (!v) return new Date();
    const d = new Date(v);
    return Number.isNaN(d.getTime()) ? new Date() : d;
  });

export const roomPayloadSchema = z.object({
  id: z.string().trim().min(1).max(120),
  name: z.string().trim().min(1).max(80),
  icon: z.string().trim().min(1).max(60),
  diorama_image_url: z
    .string()
    .trim()
    .min(1)
    .refine((v) => isSafeImageUrl(v), "Invalid diorama image URL"),
  sort_order: z.number().int().min(0).max(1000).optional().default(0),
});

export const pinPayloadSchema = z.object({
  id: z.string().trim().min(1).max(120).optional(),
  room_id: z.string().trim().min(1).max(120),
  label: z.string().trim().min(1).max(100),
  x_percent: z.number().finite().min(0).max(100),
  y_percent: z.number().finite().min(0).max(100),
  spot_photo_url: optionalImageUrlSchema,
  updated_at: isoDateSchema,
});

export const pinUpdateSchema = pinPayloadSchema.partial().omit({ id: true });

export const boxPayloadSchema = z.object({
  id: z.string().trim().min(1).max(120).optional(),
  pin_id: z.string().trim().min(1).max(120),
  name: z.string().trim().min(1).max(120),
  qr_code: z
    .string()
    .trim()
    .min(1)
    .max(64)
    .transform((v) => v.toUpperCase()),
  profile: z.object({
    capacity: z.number().int().min(1).max(999999).optional(),
    favorite: z.boolean().optional(),
    kind: z.enum(Object.keys(types) as [keyof typeof types, ...(keyof typeof types)[]]),
    color: z.string().trim().min(1).max(32),
    hex: z.string().regex(/^#[a-f0-9]{6}$/i).optional(),
    size: z.enum(sizes),
    locationPhoto: optionalImageUrlSchema,
    marker: z.object({ x: z.number().min(0).max(100), y: z.number().min(0).max(100) }).nullable(),
  }).nullable().optional(),
  thumbnail_url: optionalImageUrlSchema,
  updated_at: isoDateSchema,
});

export const boxUpdateSchema = boxPayloadSchema.partial().omit({ id: true });

export const itemPayloadSchema = z.object({
  id: z.string().trim().min(1).max(120).optional(),
  box_id: z.string().trim().min(1).max(120),
  name: z.string().trim().min(1).max(160),
  category: z.string().trim().min(1).max(60).optional().default("Misc"),
  quantity: z.number().int().min(1).max(99999).optional().default(1),
  photo_url: optionalImageUrlSchema,
  notes: z.string().max(2000).optional().default(""),
  tracking: z.object({
    favorite: z.boolean().optional(),
    expires: z.string().date().optional(),
    loan: z.object({
      borrower: z.string().trim().min(1).max(100),
      due: z.string().date().optional(),
      quantity: z.number().int().min(1).max(99999),
    }).optional(),
  }).nullable().optional(),
  checked: z.boolean().optional().default(false),
  updated_at: isoDateSchema,
});

export const itemUpdateSchema = itemPayloadSchema.partial().omit({ id: true });

export const syncOperationSchema = z.object({
  opId: z.string().trim().min(1).max(120),
  entity: z.enum(["room", "pin", "box", "item"]),
  action: z.enum(["upsert", "delete"]),
  entityId: z.string().trim().min(1).max(120),
  payload: z.record(z.string(), z.unknown()).optional(),
  createdAt: z.string().optional(),
});

export const syncRequestSchema = z.object({
  operations: z.array(syncOperationSchema).max(500),
});
