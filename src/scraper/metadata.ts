/**
 * Static metadata for all 48 2026 World Cup teams.
 *
 * Keys match the country name exactly as it appears on the Wikipedia squads page.
 * This gives us FIFA codes and confederations reliably without extra scraping.
 */

export interface TeamMeta {
  code: string;
  confederation: string; // Matches confederation.name in DB (AFC, CAF, CONCACAF, CONMEBOL, OFC, UEFA)
}

export const TEAM_METADATA: Record<string, TeamMeta> = {
  // ── UEFA (16) ─────────────────────────────────────────────────
  Albania:        { code: "ALB", confederation: "UEFA" },
  Austria:        { code: "AUT", confederation: "UEFA" },
  Croatia:        { code: "CRO", confederation: "UEFA" },
  Denmark:        { code: "DEN", confederation: "UEFA" },
  England:        { code: "ENG", confederation: "UEFA" },
  France:         { code: "FRA", confederation: "UEFA" },
  Germany:        { code: "GER", confederation: "UEFA" },
  Hungary:        { code: "HUN", confederation: "UEFA" },
  Netherlands:    { code: "NED", confederation: "UEFA" },
  Portugal:       { code: "POR", confederation: "UEFA" },
  Romania:        { code: "ROU", confederation: "UEFA" },
  Scotland:       { code: "SCO", confederation: "UEFA" },
  Serbia:         { code: "SRB", confederation: "UEFA" },
  Slovakia:       { code: "SVK", confederation: "UEFA" },
  Spain:          { code: "ESP", confederation: "UEFA" },
  Switzerland:    { code: "SUI", confederation: "UEFA" },
  Turkey:         { code: "TUR", confederation: "UEFA" },
  Ukraine:        { code: "UKR", confederation: "UEFA" },

  // ── CONMEBOL (6) ──────────────────────────────────────────────
  Argentina:      { code: "ARG", confederation: "CONMEBOL" },
  Brazil:         { code: "BRA", confederation: "CONMEBOL" },
  Colombia:       { code: "COL", confederation: "CONMEBOL" },
  Ecuador:        { code: "ECU", confederation: "CONMEBOL" },
  Paraguay:       { code: "PAR", confederation: "CONMEBOL" },
  Uruguay:        { code: "URU", confederation: "CONMEBOL" },
  Venezuela:      { code: "VEN", confederation: "CONMEBOL" },

  // ── CONCACAF (6 + 3 hosts) ────────────────────────────────────
  Canada:         { code: "CAN", confederation: "CONCACAF" },
  "Costa Rica":   { code: "CRC", confederation: "CONCACAF" },
  Cuba:           { code: "CUB", confederation: "CONCACAF" },
  Honduras:       { code: "HON", confederation: "CONCACAF" },
  Jamaica:        { code: "JAM", confederation: "CONCACAF" },
  Mexico:         { code: "MEX", confederation: "CONCACAF" },
  Panama:         { code: "PAN", confederation: "CONCACAF" },
  "Trinidad and Tobago": { code: "TRI", confederation: "CONCACAF" },
  "United States": { code: "USA", confederation: "CONCACAF" },

  // ── AFC (8) ───────────────────────────────────────────────────
  Australia:       { code: "AUS", confederation: "AFC" },
  Indonesia:       { code: "IDN", confederation: "AFC" },
  Iran:            { code: "IRN", confederation: "AFC" },
  Japan:           { code: "JPN", confederation: "AFC" },
  Jordan:          { code: "JOR", confederation: "AFC" },
  "North Korea":   { code: "PRK", confederation: "AFC" },
  "Saudi Arabia":  { code: "KSA", confederation: "AFC" },
  "South Korea":   { code: "KOR", confederation: "AFC" },
  Uzbekistan:      { code: "UZB", confederation: "AFC" },

  // ── CAF (9) ───────────────────────────────────────────────────
  Algeria:         { code: "ALG", confederation: "CAF" },
  "Côte d'Ivoire": { code: "CIV", confederation: "CAF" },
  Egypt:           { code: "EGY", confederation: "CAF" },
  Ghana:           { code: "GHA", confederation: "CAF" },
  Morocco:         { code: "MAR", confederation: "CAF" },
  Nigeria:         { code: "NGA", confederation: "CAF" },
  Senegal:         { code: "SEN", confederation: "CAF" },
  "South Africa":  { code: "RSA", confederation: "CAF" },
  Tunisia:         { code: "TUN", confederation: "CAF" },

  // ── OFC (1) ───────────────────────────────────────────────────
  "New Zealand":   { code: "NZL", confederation: "OFC" },
};

/**
 * Look up team metadata, with a fallback for unrecognised names.
 */
export function getTeamMeta(name: string): TeamMeta {
  return (
    TEAM_METADATA[name] ?? {
      code: name.substring(0, 3).toUpperCase(),
      confederation: "UEFA", // safe default — will need manual fix
    }
  );
}
