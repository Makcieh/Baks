import type { Tracking } from "@/types/inventory";
import type { Profile } from "@/lib/box-style";
import {
  jsonb,
  boolean,
  doublePrecision,
  index,
  integer,
  pgTable,
  text,
  timestamp,
} from "drizzle-orm/pg-core";

export const rooms = pgTable("rooms", {
  id: text("id").primaryKey(),
  name: text("name").notNull(),
  icon: text("icon").notNull(),
  diorama_image_url: text("diorama_image_url").notNull(),
  sort_order: integer("sort_order").notNull().default(0),
});

export const pins = pgTable(
  "pins",
  {
    id: text("id").primaryKey(),
    room_id: text("room_id")
      .notNull()
      .references(() => rooms.id, { onDelete: "cascade" }),
    label: text("label").notNull(),
    x_percent: doublePrecision("x_percent").notNull(),
    y_percent: doublePrecision("y_percent").notNull(),
    spot_photo_url: text("spot_photo_url"),
    updated_at: timestamp("updated_at", { withTimezone: true })
      .defaultNow()
      .notNull(),
  },
  (table) => [index("pins_room_id_idx").on(table.room_id)]
);

export const boxes = pgTable(
  "boxes",
  {
    id: text("id").primaryKey(),
    pin_id: text("pin_id")
      .notNull()
      .references(() => pins.id, { onDelete: "cascade" }),
    name: text("name").notNull(),
    qr_code: text("qr_code").notNull().unique(),
    profile: jsonb("profile").$type<Profile>(),
    thumbnail_url: text("thumbnail_url"),
    updated_at: timestamp("updated_at", { withTimezone: true })
      .defaultNow()
      .notNull(),
  },
  (table) => [
    index("boxes_pin_id_idx").on(table.pin_id),
    index("boxes_qr_code_idx").on(table.qr_code),
  ]
);

export const items = pgTable(
  "items",
  {
    id: text("id").primaryKey(),
    box_id: text("box_id")
      .notNull()
      .references(() => boxes.id, { onDelete: "cascade" }),
    name: text("name").notNull(),
    category: text("category").notNull().default("Misc"),
    quantity: integer("quantity").notNull().default(1),
    photo_url: text("photo_url"),
    notes: text("notes").notNull().default(""),
    tracking: jsonb("tracking").$type<Tracking>(),
    checked: boolean("checked").notNull().default(false),
    updated_at: timestamp("updated_at", { withTimezone: true })
      .defaultNow()
      .notNull(),
  },
  (table) => [index("items_box_id_idx").on(table.box_id)]
);

export type RoomRow = typeof rooms.$inferSelect;
export type PinRow = typeof pins.$inferSelect;
export type BoxRow = typeof boxes.$inferSelect;
export type ItemRow = typeof items.$inferSelect;
