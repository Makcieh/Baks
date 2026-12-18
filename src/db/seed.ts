import { config } from "dotenv";

config({ path: ".env.local" });
config({ path: ".env" });

import { getDb } from "./index";
import { boxes, items, pins, rooms } from "./schema";
import { buildStarterSeed } from "./seed-data";

async function main() {
  const db = getDb();
  if (!db) {
    console.error(
      "DATABASE_URL is not set. Add your Neon Postgres connection string to .env.local first."
    );
    process.exit(1);
  }

  const seed = buildStarterSeed();

  console.log("Seeding default rooms...");
  await db.insert(rooms).values(seed.rooms).onConflictDoNothing();

  console.log(`Seeding ${seed.pins.length} starter pins...`);
  await db
    .insert(pins)
    .values(
      seed.pins.map((p) => ({
        ...p,
        updated_at: new Date(p.updated_at),
      }))
    )
    .onConflictDoNothing();

  console.log(`Seeding ${seed.boxes.length} starter boxes...`);
  await db
    .insert(boxes)
    .values(
      seed.boxes.map((b) => ({
        ...b,
        updated_at: new Date(b.updated_at),
      }))
    )
    .onConflictDoNothing();

  console.log(`Seeding ${seed.items.length} starter items...`);
  await db
    .insert(items)
    .values(
      seed.items.map((i) => ({
        ...i,
        updated_at: new Date(i.updated_at),
      }))
    )
    .onConflictDoNothing();

  console.log("Seed complete.");
}

main().catch((err) => {
  console.error("Seed failed:", err);
  process.exit(1);
});
