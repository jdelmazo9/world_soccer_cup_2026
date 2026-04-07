import Fastify from "fastify";
import cors from "@fastify/cors";
import swagger from "@fastify/swagger";
import swaggerUi from "@fastify/swagger-ui";
import { config } from "../shared/config.js";
import { healthRoutes } from "./routes/health.js";
import { teamRoutes } from "./routes/teams.js";
import { playerRoutes } from "./routes/players.js";

const app = Fastify({
  logger: {
    transport: {
      target: "pino-pretty",
      options: { colorize: true },
    },
  },
});

// ── Plugins ────────────────────────────────────────────────────

await app.register(cors, { origin: true });

await app.register(swagger, {
  openapi: {
    info: {
      title: "World Cup 2026 API",
      description: "Teams and players for the 2026 FIFA World Cup",
      version: "0.1.0",
    },
  },
});

await app.register(swaggerUi, {
  routePrefix: "/docs",
});

// ── Routes ─────────────────────────────────────────────────────

await app.register(healthRoutes);
await app.register(teamRoutes, { prefix: "/teams" });
await app.register(playerRoutes, { prefix: "/players" });

// ── Start ──────────────────────────────────────────────────────

try {
  await app.listen({ port: config.api.port, host: config.api.host });
  console.log(`Server running at http://${config.api.host}:${config.api.port}`);
  console.log(`Docs at http://${config.api.host}:${config.api.port}/docs`);
} catch (err) {
  app.log.error(err);
  process.exit(1);
}
