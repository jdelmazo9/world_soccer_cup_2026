import * as cheerio from "cheerio";
import { fetchWithRetry } from "./utils.js";
import { getTeamMeta } from "./metadata.js";

const SQUADS_URL =
  "https://en.wikipedia.org/wiki/2026_FIFA_World_Cup_squads";
const WIKI_BASE = "https://en.wikipedia.org/wiki/";

export interface ScrapedTeam {
  name: string;
  code: string;
  confederation: string;
  flagUrl: string | null;
  wikiId: string; // The id attribute value used as anchor on the squads page
}

/**
 * Scrapes the list of teams from the h3 headings on the squads page.
 * Handles both Wikipedia heading styles:
 *   Old: <h3><span class="mw-headline" id="Argentina">Argentina</span></h3>
 *   New: <h3 id="Argentina">Argentina <span class="mw-editsection">…</span></h3>
 */
export async function scrapeTeams(html?: string): Promise<ScrapedTeam[]> {
  if (!html) {
    console.log(`Fetching squads page: ${SQUADS_URL}`);
  }
  const pageHtml = html ?? (await fetchWithRetry(SQUADS_URL));
  const $ = cheerio.load(pageHtml);

  const teams: ScrapedTeam[] = [];

  $("h3").each((_i, el) => {
    const $el = $(el);

    // Get id — could be on the h3 itself (new style) or on a span inside (old style)
    const id =
      $el.attr("id") ??
      $el.find("span.mw-headline").attr("id") ??
      null;

    // Get text — strip "[edit]" and any edit-section spans
    $el.find(".mw-editsection").remove();
    const raw = $el.text().trim();

    if (!id || !raw) return;

    // Skip non-team headings
    if (/^Group\s+[A-L]$/i.test(raw)) return;
    if (/^(References|Notes|See also|External links|Contents)/i.test(raw)) return;
    if (raw.length < 2) return;

    const meta = getTeamMeta(raw);

    teams.push({
      name: raw,
      code: meta.code,
      confederation: meta.confederation,
      flagUrl: null,
      wikiId: id,
    });
  });

  console.log(`Found ${teams.length} teams on squads page.`);
  return teams;
}

/**
 * Scrapes the badge/crest image URL for a team from their Wikipedia page.
 */
export async function scrapeTeamFlag(teamName: string): Promise<string | null> {
  const wikiPage = teamName.replace(/\s+/g, "_") + "_national_football_team";
  const url = `${WIKI_BASE}${wikiPage}`;

  try {
    const html = await fetchWithRetry(url);
    const $ = cheerio.load(html);

    // Infobox on a national team page shows the team crest as its first image
    const imgSrc = $("table.infobox img").first().attr("src");
    if (!imgSrc) return null;

    return imgSrc.startsWith("//") ? `https:${imgSrc}` : imgSrc;
  } catch (err) {
    console.warn(
      `Could not scrape flag for ${teamName}:`,
      err instanceof Error ? err.message : err
    );
    return null;
  }
}
