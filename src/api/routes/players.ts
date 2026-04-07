import type { FastifyPluginAsync } from "fastify";
import { eq, ilike, sql } from "drizzle-orm";
import { db, schema } from "../../db/index.js";

export const playerRoutes: FastifyPluginAsync = async (app) => {
  // GET /players — list with pagination, filter by team, search by name
  app.get<{
    Querystring: {
      limit?: string;
      offset?: string;
      team_id?: string;
      search?: string;
    };
  }>("/", {
    schema: {
      querystring: {
        type: "object",
        properties: {
          limit: { type: "string", default: "25" },
          offset: { type: "string", default: "0" },
          team_id: { type: "string", description: "Filter by team ID" },
          search: { type: "string", description: "Search by player name" },
        },
      },
    },
    handler: async (request) => {
      const limit = Math.min(Number(request.query.limit ?? 25), 100);
      const offset = Number(request.query.offset ?? 0);
      const teamId = request.query.team_id
        ? Number(request.query.team_id)
        : undefined;
      const search = request.query.search;

      // Build where conditions
      const conditions = [];
      if (teamId) {
        conditions.push(eq(schema.players.teamId, teamId));
      }
      if (search) {
        conditions.push(ilike(schema.players.fullName, `%${search}%`));
      }

      const whereClause =
        conditions.length > 0
          ? sql`${sql.join(
              conditions.map((c) => sql`(${c})`),
              sql` AND `
            )}`
          : undefined;

      const [rows, countResult] = await Promise.all([
        db
          .select({
            id: schema.players.id,
            fullName: schema.players.fullName,
            photoUrl: schema.players.photoUrl,
            position: schema.players.position,
            number: schema.players.number,
            birthDate: schema.players.birthDate,
            clubTeam: schema.players.clubTeam,
            teamId: schema.teams.id,
            teamName: schema.teams.name,
            teamCode: schema.teams.code,
          })
          .from(schema.players)
          .innerJoin(schema.teams, eq(schema.players.teamId, schema.teams.id))
          .where(whereClause)
          .orderBy(schema.players.fullName)
          .limit(limit)
          .offset(offset),
        db
          .select({ count: sql<number>`count(*)::int` })
          .from(schema.players)
          .where(whereClause),
      ]);

      return {
        data: rows,
        total: countResult[0]?.count ?? 0,
        limit,
        offset,
      };
    },
  });

  // GET /players/:id — single player with team info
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
      const playerId = Number(request.params.id);

      const [player] = await db
        .select({
          id: schema.players.id,
          fullName: schema.players.fullName,
          photoUrl: schema.players.photoUrl,
          position: schema.players.position,
          number: schema.players.number,
          birthDate: schema.players.birthDate,
          clubTeam: schema.players.clubTeam,
          teamId: schema.teams.id,
          teamName: schema.teams.name,
          teamCode: schema.teams.code,
        })
        .from(schema.players)
        .innerJoin(schema.teams, eq(schema.players.teamId, schema.teams.id))
        .where(eq(schema.players.id, playerId))
        .limit(1);

      if (!player) {
        return reply.code(404).send({ error: "Player not found" });
      }

      return player;
    },
  });
};
