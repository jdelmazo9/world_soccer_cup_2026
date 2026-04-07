/**
 * Standalone script to back-fill player photo URLs.
 * Useful for running photos separately after the main scrape,
 * or for refreshing photos without re-scraping all player data.
 *
 * Usage: npm run scrape:photos
 */

import { eq, isNull } from "drizzle-orm";
import { db, schema } from "../src/db/index.js";
import { scrapePlayerPhoto } from "../src/scraper/players.js";
import { delay } from "../src/scraper/utils.js";

console.log("╔══════════════════════════════════════════╗");
console.log("║   Photo Scraper                          ║");
console.log("╚══════════════════════════════════════════╝\n");

// Fetch all players that have no photo yet but have a Wikipedia path
// The playerWikiPath is not stored in the DB, so we derive it from the name
// by fetching via Wikipedia search.
//
// Strategy: build the likely wiki path from the player name and try it.
// Wikipedia article titles for players are usually "First_Last" with redirects handling variations.

const players = await db
  .select({ id: schema.players.id, fullName: schema.players.fullName })
  .from(schema.players)
  .where(isNull(schema.players.photoUrl));

console.log(`Found ${players.length} players without photos.\n`);

let updated = 0;
let failed = 0;

for (const player of players) {
  // Build a best-guess Wikipedia path from the player's full name
  const wikiPath = "/wiki/" + player.fullName.replace(/\s+/g, "_");

  process.stdout.write(`  ${player.fullName}... `);
  const photoUrl = await scrapePlayerPhoto(wikiPath);

  if (photoUrl) {
    await db
      .update(schema.players)
      .set({ photoUrl })
      .where(eq(schema.players.id, player.id));
    console.log("✓");
    updated++;
  } else {
    console.log("–");
    failed++;
  }

  await delay();
}

console.log(`\nDone: ${updated} photos added, ${failed} not found.\n`);
process.exit(0);
