import { config } from "../shared/config.js";

/**
 * Pause execution for the configured delay (respects rate limits).
 */
export function delay(ms: number = config.scraper.delayMs): Promise<void> {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

/**
 * Fetch a URL with basic retry logic.
 */
export async function fetchWithRetry(
  url: string,
  retries = 3
): Promise<string> {
  for (let attempt = 1; attempt <= retries; attempt++) {
    try {
      const response = await fetch(url, {
        headers: {
          "User-Agent":
            "WorldCup2026API/0.1 (educational project; polite scraping)",
        },
      });

      if (!response.ok) {
        throw new Error(`HTTP ${response.status}: ${response.statusText}`);
      }

      return await response.text();
    } catch (err) {
      console.warn(
        `Attempt ${attempt}/${retries} failed for ${url}:`,
        err instanceof Error ? err.message : err
      );

      if (attempt === retries) throw err;
      await delay(config.scraper.delayMs * attempt);
    }
  }

  throw new Error("Unreachable");
}
