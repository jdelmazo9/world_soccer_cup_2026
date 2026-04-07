// ── Response types ──────────────────────────────────────────────

export interface TeamSummary {
  id: number;
  name: string;
  code: string;
  confederation: string;
  flagUrl: string | null;
  group: string | null;
}

export interface PlayerSummary {
  id: number;
  fullName: string;
  photoUrl: string | null;
  position: string | null;
  number: number | null;
  birthDate: string | null;
  clubTeam: string | null;
  teamId: number;
  teamName: string;
  teamCode: string;
}

export interface TeamDetail extends TeamSummary {
  players: Omit<PlayerSummary, "teamId" | "teamName" | "teamCode">[];
}

export interface PaginatedResponse<T> {
  data: T[];
  total: number;
  limit: number;
  offset: number;
}
