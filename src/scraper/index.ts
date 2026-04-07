import { db, schema } from "../db/index.js";
import { seedConfederations } from "../db/seed.js";
import { scrapeTeams, scrapeTeamFlag } from "./teams.js";
import { scrapePlayers, scrapePlayerPhoto } from "./players.js";
import { fetchWithRetry, delay } from "./utils.js";

const SQUADS_URL = "https://en.wikipedia.org/wiki/2026_FIFA_World_Cup_squads";

interface RunOptions {
  /** Scrape player headshots from individual Wikipedia pages (slow, ~1s per player). Default: false */
  withPhotos?: boolean;
  /** Scrape team flag/crest images. Default: true */
  withFlags?: boolean;
}

export async function runScraper(opts: RunOptions = {}): Promise<void> {
  const { withPhotos = false, withFlags = true } = opts;

  console.log("╔══════════════════════════════════════════╗");
  console.log("║   World Cup 2026 Scraper                 ║");
  console.log("╚══════════════════════════════════════════╝\n");
  console.log(`Options: withPhotos=${withPhotos}, withFlags=${withFlags}\n`);

  // ── Step 1: Confederations ─────────────────────────────────
  await seedConfederations();

  // ── Step 2: Fetch the squads page once (shared by team + player scrapers) ──
  console.log("\nFetching squads page...");
  const squadsHtml = await fetchWithRetry(SQUADS_URL);
  console.log("Squads page loaded.\n");

  // ── Step 3: Scrape team list (reuse the already-fetched HTML) ──
  console.log("── Scraping teams ──────────────────────────");
  const scrapedTeams = await scrapeTeams(squadsHtml);

  // Build confederation name → id map
  const confRows = await db.select().from(schema.confederations);
  const confMap = new Map(confRows.map((c) => [c.name, c.id]));

  // Upsert teams
  const teamWikiIds: Array<{ dbId: number; wikiId: string; name: string }> = [];

  for (const team of scrapedTeams) {
    const confederationId = confMap.get(team.confederation);
    if (!confederationId) {
      console.warn(
        `  Unknown confederation "${team.confederation}" for ${team.name} — skipping.`
      );
      continue;
    }

    // Scrape flag if requested
    let flagUrl: string | null = null;
    if (withFlags) {
      process.stdout.write(`  Flag: ${team.name}... `);
      flagUrl = await scrapeTeamFlag(team.name);
      console.log(flagUrl ? "✓" : "–");
      await delay();
    }

    const [row] = await db
      .insert(schema.teams)
      .values({
        name: team.name,
        code: team.code,
        confederationId,
        flagUrl,
        group: null, // groups will be assigned after the draw
      })
      .onConflictDoUpdate({
        target: schema.teams.code,
        set: {
          name: team.name,
          confederationId,
          flagUrl: flagUrl ?? undefined,
        },
      })
      .returning({ id: schema.teams.id });

    teamWikiIds.push({ dbId: row.id, wikiId: team.wikiId, name: team.name });
    console.log(`  ✓ Upserted team: ${team.name} (${team.code})`);
  }

  console.log(`\nTeams done: ${teamWikiIds.length} upserted.\n`);

  // ── Step 4: Scrape players for each team ─────────────────────
  console.log("── Scraping players ────────────────────────");

  let totalPlayers = 0;

  for (const { dbId, wikiId, name } of teamWikiIds) {
    console.log(`\nTeam: ${name}`);

    const players = await scrapePlayers(dbId, wikiId, squadsHtml);

    if (players.length === 0) {
      console.log("  No players found (squad not yet published?).");
      continue;
    }

    for (const player of players) {
      // Optionally fetch player photo
      let photoUrl: string | null = null;
      if (withPhotos && player.playerWikiPath) {
        photoUrl = await scrapePlayerPhoto(player.playerWikiPath);
        await delay();
      }

      await db
        .insert(schema.players)
        .values({
          teamId: dbId,
          fullName: player.fullName,
          photoUrl,
          position: player.position,
          number: player.number,
          birthDate: player.birthDate,
          clubTeam: player.clubTeam,
        })
        .onConflictDoUpdate({
          target: [schema.players.teamId, schema.players.fullName],
          set: {
            position: player.position ?? undefined,
            number: player.number ?? undefined,
            birthDate: player.birthDate ?? undefined,
            clubTeam: player.clubTeam ?? undefined,
            photoUrl: photoUrl ?? undefined,
          },
        });

      totalPlayers++;
    }

    console.log(`  ✓ Upserted ${players.length} players.`);
  }

  console.log(`\n╔══════════════════════════════════════════╗`);
  console.log(`║  Done! ${String(teamWikiIds.length).padEnd(3)} teams, ${String(totalPlayers).padEnd(4)} players        ║`);
  console.log(`╚══════════════════════════════════════════╝\n`);

  if (!withPhotos) {
    console.log(
      "ℹ  Photos were skipped. Run with --photos flag to scrape headshots:"
    );
    console.log("   npm run scrape -- --photos\n");
  }
}
