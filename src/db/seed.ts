import { db, schema } from "./index.js";

const CONFEDERATIONS = [
  { name: "AFC", fullName: "Asian Football Confederation" },
  { name: "CAF", fullName: "Confederation of African Football" },
  { name: "CONCACAF", fullName: "Confederation of North, Central America and Caribbean Association Football" },
  { name: "CONMEBOL", fullName: "South American Football Confederation" },
  { name: "OFC", fullName: "Oceania Football Confederation" },
  { name: "UEFA", fullName: "Union of European Football Associations" },
];

export async function seedConfederations() {
  console.log("Seeding confederations...");

  for (const conf of CONFEDERATIONS) {
    await db
      .insert(schema.confederations)
      .values(conf)
      .onConflictDoNothing();
  }

  console.log(`Seeded ${CONFEDERATIONS.length} confederations.`);
}

// Run directly with: npx tsx src/db/seed.ts
if (import.meta.url === `file://${process.argv[1]}`) {
  await seedConfederations();
  process.exit(0);
}
