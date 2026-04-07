/**
 * Diagnostic script — run this first to inspect the raw Wikipedia HTML
 * and confirm what selectors actually work before running the full scraper.
 *
 * Usage: npm run diagnose
 *
 * What it does:
 *  1. Fetches the squads page and saves it to data/squads-page.html
 *  2. Tries both old and new Wikipedia heading selectors and reports which works
 *  3. Prints the first team's heading + first 3 player rows so you can verify columns
 */

import { writeFileSync } from "fs";
import * as cheerio from "cheerio";
import { fetchWithRetry } from "../src/scraper/utils.js";

const SQUADS_URL = "https://en.wikipedia.org/wiki/2026_FIFA_World_Cup_squads";

console.log("Fetching squads page...");
const html = await fetchWithRetry(SQUADS_URL);

// Save raw HTML for manual inspection
writeFileSync("data/squads-page.html", html, "utf-8");
console.log("Saved to data/squads-page.html\n");

const $ = cheerio.load(html);

// ── 1. Detect heading structure ──────────────────────────────

// Old Wikipedia structure: <h3><span class="mw-headline" id="Argentina">
const oldStyleHeadings = $("h3 span.mw-headline");
// New Wikipedia/Parsoid structure: <h3 id="Argentina"> (id on the element itself)
const newStyleHeadings = $("h3[id]");

console.log(`Old-style headings (h3 > span.mw-headline): ${oldStyleHeadings.length}`);
console.log(`New-style headings (h3[id]):                ${newStyleHeadings.length}`);

// Pick whichever found more results
const usingNewStyle = newStyleHeadings.length > oldStyleHeadings.length;
console.log(`\nUsing: ${usingNewStyle ? "NEW style (h3[id])" : "OLD style (h3 > span.mw-headline)"}\n`);

// ── 2. List first 5 team headings found ─────────────────────

console.log("── First 5 h3 headings on the page ────────");
$("h3").slice(0, 10).each((_i, el) => {
  const id = $(el).attr("id") ?? $(el).find("span.mw-headline").attr("id") ?? "(no id)";
  const text = $(el).text().replace(/\[edit\]/g, "").trim();
  console.log(`  id="${id}"  text="${text}"`);
});

// ── 3. Find first squad table and dump structure ─────────────

console.log("\n── First squad wikitable ───────────────────");
const firstTable = $("table.wikitable").first();
if (!firstTable.length) {
  console.log("  ⚠ No table.wikitable found on page!");
} else {
  // Print header row
  const headers: string[] = [];
  firstTable.find("thead tr th, tbody tr:first-child th").each((_i, th) => {
    headers.push(`[${$(th).attr("colspan") ?? "1"}] ${$(th).text().trim()}`);
  });
  console.log("  Headers:", headers.join(" | "));

  // Print first 3 data rows
  console.log("  First 3 player rows:");
  firstTable.find("tbody tr").slice(0, 3).each((_i, row) => {
    const cells: string[] = [];
    $(row).find("td").each((_j, td) => {
      const text = $(td).text().replace(/\s+/g, " ").trim().substring(0, 30);
      cells.push(`"${text}"`);
    });
    if (cells.length > 0) console.log("   ", cells.join(" | "));
  });
}

console.log("\nDone. Check data/squads-page.html for full HTML.\n");
