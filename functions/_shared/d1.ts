export interface D1Result<T = unknown> {
  results?: T[];
  success: boolean;
  meta?: { changes?: number };
}

export interface D1PreparedStatement {
  bind(...values: (string | number | null)[]): D1PreparedStatement;
  first<T = Record<string, unknown>>(): Promise<T | null>;
  all<T = Record<string, unknown>>(): Promise<D1Result<T>>;
  run(): Promise<D1Result>;
}

export interface D1Database {
  prepare(query: string): D1PreparedStatement;
}

export interface PagesEnv {
  DB: D1Database;
  STOREFRONT_D1_SYNC_SECRET?: string;
}

export interface PagesContext {
  request: Request;
  env: PagesEnv;
  params: Record<string, string | string[]>;
}

export interface ConvexDoc extends Record<string, unknown> {
  _id: string;
  _creationTime: number;
}

export interface StoredRecord {
  payload: string;
}

export const DEFAULT_TENANT_KEY = "__default__";

export function isObject(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null && !Array.isArray(value);
}

export function jsonResponse(
  body: unknown,
  status = 200,
  cacheControl = "public, max-age=60",
): Response {
  return new Response(JSON.stringify(body), {
    status,
    headers: {
      "Content-Type": "application/json; charset=utf-8",
      "Cache-Control": cacheControl,
    },
  });
}

export function getWorkspaceSlug(request: Request): string | null {
  const slug = new URL(request.url).searchParams.get("workspaceSlug");
  return slug === null ? null : slug.trim();
}

export async function resolveTenant(
  db: D1Database,
  slug: string | null,
): Promise<string | null> {
  if (slug === null) return DEFAULT_TENANT_KEY;
  if (!slug) return null;

  const workspace = await db
    .prepare(
      "SELECT workspace_id FROM storefront_workspaces WHERE slug = ? AND status = 'active' LIMIT 1",
    )
    .bind(slug)
    .first<{ workspace_id: string }>();
  return workspace?.workspace_id ?? null;
}

export function parseBoolean(value: string | null): boolean | null | "invalid" {
  if (value === null) return null;
  if (value === "true") return true;
  if (value === "false") return false;
  return "invalid";
}

export function parseBoundedInteger(
  value: string | null,
  fallback: number,
  maximum: number,
): number | null {
  if (value === null) return fallback;
  if (!/^\d+$/.test(value)) return null;
  const parsed = Number(value);
  return Number.isSafeInteger(parsed) && parsed <= maximum ? parsed : null;
}

export function parsePrice(value: string | null): number | null | "invalid" {
  if (value === null) return null;
  if (value.trim() === "") return "invalid";
  const parsed = Number(value);
  return Number.isFinite(parsed) && parsed >= 0 ? parsed : "invalid";
}
