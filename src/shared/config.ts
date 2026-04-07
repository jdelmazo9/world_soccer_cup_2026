import "dotenv/config";

export const config = {
  database: {
    url: process.env.DATABASE_URL ?? "postgres://worldcup:worldcup@localhost:5432/worldcup_2026",
  },
  api: {
    port: Number(process.env.PORT ?? 3000),
    host: process.env.HOST ?? "0.0.0.0",
  },
  scraper: {
    delayMs: Number(process.env.SCRAPE_DELAY_MS ?? 1500),
  },
} as const;
