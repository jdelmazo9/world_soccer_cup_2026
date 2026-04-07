import type { FastifyPluginAsync } from "fastify";
import { eq } from "drizzle-orm";
import { db, schema } from "../../db/index.js";

export const teamRoutes: FastifyPluginAsync = async (app) => {
  // GET /teams — list all teams, optionally filter by confederation
  app.get<{
    Querystring: { confederation?: string };
  }>("/", {
    schema: {
      querystring: {
        type: "object",
        properties: {
          confederation: { type: "string", description: "Filter by confederation name (e.g. UEFA)" },
        },
      },
    },
    handler: async (request) => {
      const { confederation } = request.query;

      const rows = await db
        .select({
          id: schema.teams.id,
          name: schema.teams.name,
          code: schema.teams.code,
          confederation: schema.confederations.name,
          flagUrl: schema.teams.flagUrl,
          group: schema.teams.group,
        })
        .from(schema.teams)
        .innerJoin(
          schema.confederations,
          eq(schema.teams.confederationId, schema.confederations.id)
        )
        .where(
          confederation
            ? eq(schema.confederations.name, confederation)
            : undefined
        )
        .orderBy(schema.teams.name);

      return rows;
    },
  });

  // GET /teams/:id — single team with its players
  app.get<{
    Params: { id: string };
  }>("/:id", {
    schema: {
      params: {
        type: "object",
        properties: {
          id: { type: "string" },
        },
        required: ["id"],
      },
    },
    handler: async (request, reply) => {
      const teamId = Number(request.params.id);

      const [team] = await db
        .select({
          id: schema.teams.id,
          name: schema.teams.name,
          code: schema.teams.code,
          confederation: schema.confederations.name,
          flagUrl: schema.teams.flagUrl,
          group: schema.teams.group,
        })
        .from(schema.teams)
        .innerJoin(
          schema.confederations,
          eq(schema.teams.confederationId, schema.confederations.id)
        )
        .where(eq(schema.teams.id, teamId))
        .limit(1);

      if (!team) {
        return reply.code(404).send({ error: "Team not found" });
      }

      const teamPlayers = await db
        .select({
          id: schema.players.id,
          fullName: schema.players.fullName,
          photoUrl: schema.players.photoUrl,
          position: schema.players.position,
          number: schema.players.number,
          birthDate: schema.players.birthDate,
          clubTeam: schema.players.clubTeam,
        })
        .from(schema.players)
        .where(eq(schema.players.teamId, teamId))
        .orderBy(schema.players.number);

      return { ...team, players: teamPlayers };
    },
  });
};
