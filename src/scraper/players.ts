import * as cheerio from "cheerio";
import { fetchWithRetry } from "./utils.js";

const SQUADS_URL =
  "https://en.wikipedia.org/wiki/2026_FIFA_World_Cup_squads";
const WIKI_BASE = "https://en.wikipedia.org";

export interface ScrapedPlayer {
  fullName: string;
  position: "GK" | "DF" | "MF" | "FW" | null;
  number: number | null;
  birthDate: string | null; // ISO: YYYY-MM-DD
  clubTeam: string | null;
  photoUrl: string | null;
  playerWikiPath: string | null;
}

/**
 * Scrapes all players for a given team from the squads page.
 *
 * `wikiId` must match the id attribute on the team's h3 heading.
 * Handles both old and new Wikipedia heading styles.
 */
export async function scrapePlayers(
  _teamId: number,
  wikiId: string,
  html?: string
): Promise<ScrapedPlayer[]> {
  const pageHtml = html ?? (await fetchWithRetry(SQUADS_URL));
  const $ = cheerio.load(pageHtml);

  // Find the h3 whose id matches — either on the element or a span inside
  const heading = $("h3").filter((_i, el) => {
    return (
      $(el).attr("id") === wikiId ||
      $(el).find("span.mw-headline").attr("id") === wikiId
    );
  });

  if (!heading.length) {
    console.warn(`  No heading found for wikiId: "${wikiId}"`);
    return [];
  }

  // Walk forward from the heading to find the first wikitable
  let table: cheerio.Cheerio<cheerio.Element> | null = null;
  let cursor = heading.next();
  while (cursor.length) {
    if (cursor.is("table.wikitable")) { table = cursor; break; }
    if (cursor.is("h2, h3")) break; // next team section
    cursor = cursor.next();
  }

  if (!table) {
    console.warn(`  No squad table found for: "${wikiId}"`);
    return [];
  }

  // ── Detect column layout from the header row ─────────────────
  // Wikipedia squad tables have these columns (order can vary slightly):
  //   #  |  Pos.  |  Player (colspan=2: flag + name)  |  Date of birth (age)  |  Caps  |  Club
  const colMap = detectColumns($, table);

  const players: ScrapedPlayer[] = [];

  table.find("tbody tr").each((_i, row) => {
    const $row = $(row);

    // Skip sub-header rows (e.g. rows with all-th cells)
    if ($row.find("td").length === 0) return;

    const cells = $row.find("td").toArray();
    if (cells.length < 4) return;

    const get = (idx: number | null) =>
      idx !== null && idx < cells.length ? $(cells[idx]) : null;

    // Number
    const numCell = get(colMap.number);
    const number = numCell
      ? parseInt(numCell.text().trim(), 10) || null
      : null;

    // Position
    const posCell = get(colMap.position);
    const position = posCell ? parsePosition(posCell.text().trim()) : null;

    // Name — the name cell may be preceded by a flag icon cell
    const nameCell = get(colMap.name);
    if (!nameCell) return;
    const nameLink = nameCell.find("a").first();
    const fullName = nameLink.text().trim() || nameCell.text().trim();
    const playerWikiPath = nameLink.attr("href") ?? null;

    if (!fullName) return;

    // Date of birth
    const dobCell = get(colMap.dob);
    const birthDate = dobCell ? parseBirthDate(dobCell.text()) : null;

    // Club
    const clubCell = get(colMap.club);
    const clubTeam = clubCell
      ? (clubCell.find("a").first().text().trim() || clubCell.text().trim()) || null
      : null;

    players.push({
      fullName,
      position,
      number,
      birthDate,
      clubTeam,
      photoUrl: null,
      playerWikiPath,
    });
  });

  return players;
}

/**
 * Reads the header row of a squad table and returns the index of each
 * relevant column in the *td* cells of data rows.
 *
 * The "Player" header has colspan=2 (flag + name), so we account for
 * that when mapping header index → td cell index.
 */
interface ColMap {
  number: number | null;
  position: number | null;
  name: number | null; // the *name* td (after the flag td)
  dob: number | null;
  club: number | null;
}

function detectColumns(
  $: cheerio.CheerioAPI,
  table: cheerio.Cheerio<cheerio.Element>
): ColMap {
  const map: ColMap = { number: null, position: null, name: null, dob: null, club: null };

  // Collect header cells, tracking real td-column offsets (accounting for colspan)
  const headers: Array<{ text: string; tdOffset: number }> = [];
  let tdOffset = 0;

  table.find("thead tr th, tbody tr:first-child th").each((_i, th) => {
    const text = $(th).text().trim().toLowerCase();
    const span = parseInt($(th).attr("colspan") ?? "1", 10);
    headers.push({ text, tdOffset });
    tdOffset += span;
  });

  for (const { text, tdOffset: offset } of headers) {
    if (/^#$/.test(text) || text === "no." || text === "no") {
      map.number = offset;
    } else if (/^pos/.test(text)) {
      map.position = offset;
    } else if (/^player/.test(text)) {
      // "Player" colspan=2 → first td is flag, second is name
      map.name = offset + 1;
    } else if (/date of birth|dob|born/.test(text)) {
      map.dob = offset;
    } else if (/^club/.test(text)) {
      map.club = offset;
    }
  }

  // Fallback: if header detection failed, use typical Wikipedia column order
  if (map.number === null) map.number = 0;
  if (map.position === null) map.position = 1;
  if (map.name === null) map.name = 3;   // flag at 2, name at 3
  if (map.dob === null) map.dob = 4;
  if (map.club === null) map.club = 6;

  return map;
}

/**
 * Fetches a player's Wikipedia page and extracts their headshot.
 */
export async function scrapePlayerPhoto(
  wikiPath: string
): Promise<string | null> {
  const url = `${WIKI_BASE}${wikiPath}`;
  try {
    const html = await fetchWithRetry(url);
    const $ = cheerio.load(html);

    const src = $("table.infobox img, .infobox-image img").first().attr("src");
    if (!src) return null;

    const normalized = src.startsWith("//") ? `https:${src}` : src;
    // Strip thumbnail size suffix to get best-resolution URL
    return normalized.replace(/\/thumb(\/[^/]+\/[^/]+)\/[^/]+$/, "$1");
  } catch (err) {
    console.warn(
      `  Could not scrape photo for ${wikiPath}:`,
      err instanceof Error ? err.message : err
    );
    return null;
  }
}

// ── Helpers ────────────────────────────────────────────────────

function parsePosition(raw: string): "GK" | "DF" | "MF" | "FW" | null {
  const u = raw.toUpperCase().trim();
  if (u === "GK") return "GK";
  if (u === "DF" || u === "DEF" || u === "D") return "DF";
  if (u === "MF" || u === "MID" || u === "M") return "MF";
  if (u === "FW" || u === "ATT" || u === "F") return "FW";
  return null;
}

function parseBirthDate(raw: string): string | null {
  // Hidden machine-readable span: (YYYY-MM-DD)
  const iso = raw.match(/\((\d{4}-\d{2}-\d{2})\)/);
  if (iso) return iso[1];

  // "DD Month YYYY" fallback
  const long = raw.match(/(\d{1,2})\s+([A-Za-z]+)\s+(\d{4})/);
  if (long) {
    const month = MONTH_MAP[long[2].toLowerCase()];
    if (month) return `${long[3]}-${month}-${long[1].padStart(2, "0")}`;
  }

  return null;
}

const MONTH_MAP: Record<string, string> = {
  january: "01", february: "02", march: "03", april: "04",
  may: "05", june: "06", july: "07", august: "08",
  september: "09", october: "10", november: "11", december: "12",
};
