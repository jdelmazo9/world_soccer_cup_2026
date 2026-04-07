import {
  pgTable,
  serial,
  varchar,
  text,
  integer,
  smallint,
  date,
  char,
  uniqueIndex,
} from "drizzle-orm/pg-core";

// ── Confederations ─────────────────────────────────────────────

export const confederations = pgTable(
  "confederations",
  {
    id: serial("id").primaryKey(),
    name: varchar("name", { length: 100 }).notNull(),
    fullName: varchar("full_name", { length: 255 }).notNull(),
  },
  (table) => [uniqueIndex("confederations_name_idx").on(table.name)]
);

// ── Teams ──────────────────────────────────────────────────────

export const teams = pgTable(
  "teams",
  {
    id: serial("id").primaryKey(),
    name: varchar("name", { length: 100 }).notNull(),
    code: char("code", { length: 3 }).notNull(),
    confederationId: integer("confederation_id")
      .notNull()
      .references(() => confederations.id),
    flagUrl: text("flag_url"),
    group: char("group", { length: 1 }),
  },
  (table) => [uniqueIndex("teams_code_idx").on(table.code)]
);

// ── Players ────────────────────────────────────────────────────

export const players = pgTable(
  "players",
  {
    id: serial("id").primaryKey(),
    teamId: integer("team_id")
      .notNull()
      .references(() => teams.id),
    fullName: varchar("full_name", { length: 255 }).notNull(),
    photoUrl: text("photo_url"),
    position: varchar("position", { length: 50 }),
    number: smallint("number"),
    birthDate: date("birth_date"),
    clubTeam: varchar("club_team", { length: 255 }),
  },
  (table) => [
    uniqueIndex("players_team_name_idx").on(table.teamId, table.fullName),
  ]
);
