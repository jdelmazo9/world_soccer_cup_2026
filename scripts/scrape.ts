import { runScraper } from "../src/scraper/index.js";

const withPhotos = process.argv.includes("--photos");

await runScraper({ withPhotos, withFlags: true });
process.exit(0);
