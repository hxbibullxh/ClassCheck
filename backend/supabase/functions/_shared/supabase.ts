import { ApiError } from "./http.ts";

/**
 * Minimal service-role REST client for Edge Functions.
 *
 * The functions deliberately avoid remote module imports at runtime: the local
 * Edge Runtime otherwise fetches supabase-js from the network on first use.
 * These helpers talk to PostgREST and GoTrue directly over HTTPS inside the
 * Supabase network. They never expose the service key to a caller.
 */

export class DbError extends Error {
  status: number;
  code: string;

  constructor(status: number, code = "db_error") {
    super("database request failed");
    this.name = "DbError";
    this.status = status;
    this.code = code;
  }
}

type QueryParams = Record<string, string>;

export type StaffProfile = {
  id: string;
  role: "lecturer" | "admin";
  display_name: string;
  username: string;
  is_active: boolean;
};

export type SessionRow = {
  id: string;
  course_id: string;
  classroom_id: string;
  created_by: string;
  starts_at: string;
  ends_at: string;
  radius_m: number;
  max_accuracy_m: number;
  max_location_age_seconds: number;
  demo_mode: boolean;
  status: "draft" | "open" | "closed";
  opened_at: string | null;
  closed_at: string | null;
  courses: {
    id: string;
    course_code: string;
    title: string;
    lecturer_id: string;
  };
};

function config(): { url: string; serviceKey: string } {
  const url = Deno.env.get("SUPABASE_URL");
  const serviceKey = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY");
  if (!url || !serviceKey) {
    throw new ApiError("SERVICE_UNAVAILABLE", "Server configuration is incomplete.", 503);
  }
  return { url: url.replace(/\/$/, ""), serviceKey };
}

function serviceHeaders(): HeadersInit {
  const { serviceKey } = config();
  return {
    apikey: serviceKey,
    Authorization: `Bearer ${serviceKey}`,
    "Content-Type": "application/json",
  };
}

async function parseError(response: Response): Promise<DbError> {
  let code = `http_${response.status}`;
  try {
    const body = await response.json();
    if (body && typeof body.code === "string") code = body.code;
  } catch {
    // Keep status-derived code.
  }
  return new DbError(response.status, code);
}

export async function dbSelect<T>(table: string, params: QueryParams = {}): Promise<T[]> {
  const { url } = config();
  const search = new URLSearchParams(params).toString();
  let response: Response;
  try {
    response = await fetch(`${url}/rest/v1/${table}?${search}`, {
      headers: serviceHeaders(),
      cache: "no-store",
    });
  } catch {
    throw new DbError(503, "network");
  }
  if (!response.ok) throw await parseError(response);
  return await response.json() as T[];
}

export async function dbSelectOne<T>(
  table: string,
  params: QueryParams = {},
): Promise<T | null> {
  const rows = await dbSelect<T>(table, { ...params, limit: "1" });
  return rows[0] ?? null;
}

export async function dbInsert<T>(
  table: string,
  row: Record<string, unknown>,
  select = "*",
): Promise<T | null> {
  const { url } = config();
  let response: Response;
  try {
    response = await fetch(`${url}/rest/v1/${table}?select=${encodeURIComponent(select)}`, {
      method: "POST",
      headers: { ...serviceHeaders(), Prefer: "return=representation" },
      body: JSON.stringify(row),
      cache: "no-store",
    });
  } catch {
    throw new DbError(503, "network");
  }
  if (!response.ok) throw await parseError(response);
  const data = await response.json() as T[];
  return data[0] ?? null;
}

export async function dbUpdate<T>(
  table: string,
  filters: QueryParams,
  patch: Record<string, unknown>,
  select = "*",
): Promise<T[]> {
  const { url } = config();
  const search = new URLSearchParams(filters).toString();
  let response: Response;
  try {
    response = await fetch(
      `${url}/rest/v1/${table}?${search}&select=${encodeURIComponent(select)}`,
      {
        method: "PATCH",
        headers: { ...serviceHeaders(), Prefer: "return=representation" },
        body: JSON.stringify(patch),
        cache: "no-store",
      },
    );
  } catch {
    throw new DbError(503, "network");
  }
  if (!response.ok) throw await parseError(response);
  return await response.json() as T[];
}

export async function dbDelete(table: string, filters: QueryParams): Promise<void> {
  const { url } = config();
  const search = new URLSearchParams(filters).toString();
  let response: Response;
  try {
    response = await fetch(`${url}/rest/v1/${table}?${search}`, {
      method: "DELETE",
      headers: serviceHeaders(),
      cache: "no-store",
    });
  } catch {
    throw new DbError(503, "network");
  }
  if (!response.ok) throw await parseError(response);
}

export async function dbRpc<T>(
  functionName: string,
  args: Record<string, unknown>,
): Promise<T> {
  const { url } = config();
  let response: Response;
  try {
    response = await fetch(`${url}/rest/v1/rpc/${functionName}`, {
      method: "POST",
      headers: serviceHeaders(),
      body: JSON.stringify(args),
      cache: "no-store",
    });
  } catch {
    throw new DbError(503, "network");
  }
  if (!response.ok) throw await parseError(response);
  return await response.json() as T;
}

export async function authGetUser(
  token: string,
): Promise<{ id: string; email?: string } | null> {
  const { url, serviceKey } = config();
  let response: Response;
  try {
    response = await fetch(`${url}/auth/v1/user`, {
      headers: {
        apikey: serviceKey,
        Authorization: `Bearer ${token}`,
      },
      cache: "no-store",
    });
  } catch {
    throw new DbError(503, "network");
  }
  if (response.status === 401 || response.status === 403) return null;
  if (!response.ok) throw await parseError(response);
  const user = await response.json() as { id?: string; email?: string };
  return user?.id ? { id: user.id, email: user.email } : null;
}

export async function requireStaff(req: Request): Promise<StaffProfile> {
  const header = req.headers.get("Authorization") ?? "";
  const token = header.replace(/^Bearer\s+/i, "").trim();
  if (!token) {
    throw new ApiError("UNAUTHENTICATED", "Sign in to continue.", 401);
  }

  const user = await authGetUser(token);
  if (!user) {
    throw new ApiError("UNAUTHENTICATED", "Your session has expired. Sign in again.", 401);
  }

  const profile = await dbSelectOne<StaffProfile & { is_active: boolean }>("profiles", {
    select: "id, role, display_name, username, is_active",
    id: `eq.${user.id}`,
  });

  if (!profile || !profile.is_active) {
    throw new ApiError("FORBIDDEN", "This account cannot access the lecturer portal.", 403);
  }
  if (profile.role !== "lecturer" && profile.role !== "admin") {
    throw new ApiError("FORBIDDEN", "This account does not have lecturer access.", 403);
  }
  return profile;
}

export async function requireSessionAccess(
  sessionId: string,
  profile: StaffProfile,
): Promise<SessionRow> {
  const session = await dbSelectOne<SessionRow>("class_sessions", {
    select: "*,courses!inner(id,course_code,title,lecturer_id)",
    id: `eq.${sessionId}`,
  });

  if (!session) {
    throw new ApiError("SESSION_NOT_FOUND", "That class session was not found.", 404);
  }
  if (profile.role !== "admin" && session.courses.lecturer_id !== profile.id) {
    throw new ApiError("FORBIDDEN", "You are not assigned to this course.", 403);
  }
  return session;
}

export async function writeAudit(entry: {
  actorId: string;
  action: string;
  entityType: string;
  entityId: string | null;
  reason?: string | null;
  metadata?: Record<string, unknown>;
}): Promise<void> {
  try {
    await dbInsert("audit_logs", {
      actor_id: entry.actorId,
      action: entry.action,
      entity_type: entry.entityType,
      entity_id: entry.entityId,
      reason: entry.reason ?? null,
      metadata: entry.metadata ?? {},
    });
  } catch (error) {
    console.error(JSON.stringify({
      level: "warn",
      event: "audit_write_failed",
      action: entry.action,
      db_code: error instanceof DbError ? error.code : "unknown",
    }));
  }
}
