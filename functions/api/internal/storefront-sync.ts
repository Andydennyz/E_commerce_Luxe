import {
  DEFAULT_TENANT_KEY,
  isObject,
  jsonResponse,
  type ConvexDoc,
  type PagesContext,
} from "../../_shared/d1";

type Entity = "product" | "category" | "workspace";

function isString(value: unknown): value is string {
  return typeof value === "string" && value.length > 0 && value.length <= 512;
}

function isStringArray(value: unknown): value is string[] {
  return (
    Array.isArray(value) && value.every((item) => typeof item === "string")
  );
}

function hasOptionalWorkspaceFields(record: Record<string, unknown>): boolean {
  return (
    (record.workspaceId === undefined ||
      record.workspaceId === null ||
      isString(record.workspaceId)) &&
    (record.workspaceSlug === undefined ||
      record.workspaceSlug === null ||
      isString(record.workspaceSlug))
  );
}

function isProduct(record: Record<string, unknown>): boolean {
  return (
    isString(record.name) &&
    isString(record.slug) &&
    typeof record.description === "string" &&
    typeof record.price === "number" &&
    Number.isFinite(record.price) &&
    isString(record.categoryId) &&
    isStringArray(record.images) &&
    isStringArray(record.sizes) &&
    isStringArray(record.colors) &&
    typeof record.stock === "number" &&
    Number.isFinite(record.stock) &&
    typeof record.featured === "boolean" &&
    typeof record.trending === "boolean" &&
    typeof record.newArrival === "boolean" &&
    isStringArray(record.tags) &&
    (record.comparePrice === undefined ||
      (typeof record.comparePrice === "number" &&
        Number.isFinite(record.comparePrice))) &&
    (record.rating === undefined ||
      (typeof record.rating === "number" && Number.isFinite(record.rating))) &&
    (record.reviewCount === undefined ||
      (typeof record.reviewCount === "number" &&
        Number.isFinite(record.reviewCount)))
  );
}

function isCategory(record: Record<string, unknown>): boolean {
  return (
    isString(record.name) &&
    isString(record.slug) &&
    (record.description === undefined ||
      record.description === null ||
      typeof record.description === "string") &&
    (record.image === undefined || typeof record.image === "string") &&
    (record.images === undefined || isStringArray(record.images)) &&
    typeof record.featured === "boolean"
  );
}

function isWorkspace(record: Record<string, unknown>): boolean {
  return (
    isString(record.name) &&
    isString(record.slug) &&
    ["pending", "active", "rejected", "suspended", "archived"].includes(
      String(record.status),
    )
  );
}

function isValidDoc(value: unknown): value is ConvexDoc {
  return (
    isObject(value) &&
    isString(value._id) &&
    typeof value._creationTime === "number" &&
    Number.isFinite(value._creationTime) &&
    (value.workspaceId === undefined ||
      value.workspaceId === null ||
      isString(value.workspaceId))
  );
}

function timingSafeEqual(expected: string, actual: string): boolean {
  let difference = expected.length ^ actual.length;
  const length = Math.max(expected.length, actual.length);
  for (let index = 0; index < length; index += 1) {
    difference |=
      (expected.charCodeAt(index) || 0) ^ (actual.charCodeAt(index) || 0);
  }
  return difference === 0;
}

function isEntity(value: unknown): value is Entity {
  return value === "product" || value === "category" || value === "workspace";
}

function publicCatalogRecord(
  entity: "product" | "category",
  record: Record<string, unknown>,
): Record<string, unknown> {
  const fields =
    entity === "product"
      ? [
          "_id",
          "_creationTime",
          "workspaceId",
          "workspaceSlug",
          "name",
          "slug",
          "description",
          "price",
          "comparePrice",
          "categoryId",
          "images",
          "sizes",
          "colors",
          "stock",
          "featured",
          "trending",
          "newArrival",
          "tags",
          "rating",
          "reviewCount",
        ]
      : [
          "_id",
          "_creationTime",
          "workspaceId",
          "workspaceSlug",
          "name",
          "slug",
          "description",
          "image",
          "images",
          "featured",
        ];
  return Object.fromEntries(
    fields
      .filter((field) => Object.hasOwn(record, field))
      .map((field) => [field, record[field]]),
  );
}

function badRequest(message: string): Response {
  return jsonResponse({ error: message }, 400, "no-store");
}

async function handleSync(context: PagesContext): Promise<Response> {
  if (context.request.method !== "POST") {
    return jsonResponse({ error: "Method not allowed" }, 405, "no-store");
  }

  const secret = context.env.STOREFRONT_D1_SYNC_SECRET;
  const authorization = context.request.headers.get("Authorization") ?? "";
  if (
    !secret ||
    !authorization.startsWith("Bearer ") ||
    !timingSafeEqual(secret, authorization.slice("Bearer ".length))
  ) {
    return jsonResponse({ error: "Unauthorized" }, 401, "no-store");
  }

  let rawBody: string;
  try {
    rawBody = await context.request.text();
  } catch {
    return badRequest("Invalid JSON body");
  }
  if (rawBody.length > 256_000) return badRequest("Request body is too large");

  let body: unknown;
  try {
    body = JSON.parse(rawBody);
  } catch {
    return badRequest("Invalid JSON body");
  }
  if (!isObject(body) || !isEntity(body.entity)) {
    return badRequest("Invalid sync request");
  }

  if (body.operation === "delete") {
    if (
      !isString(body.id) ||
      !(body.workspaceId === null || isString(body.workspaceId))
    ) {
      return badRequest("Invalid delete request");
    }
    const tenantKey =
      body.entity === "workspace"
        ? body.id
        : (body.workspaceId ?? DEFAULT_TENANT_KEY);
    try {
      if (body.entity === "workspace") {
        await context.env.DB.prepare(
          "DELETE FROM storefront_workspaces WHERE tenant_key = ? AND workspace_id = ?",
        )
          .bind(tenantKey, body.id)
          .run();
      } else {
        await context.env.DB.prepare(
          "DELETE FROM storefront_records WHERE tenant_key = ? AND entity_type = ? AND entity_id = ?",
        )
          .bind(tenantKey, body.entity, body.id)
          .run();
      }
      return jsonResponse({ ok: true }, 200, "no-store");
    } catch {
      return jsonResponse({ error: "Sync failed" }, 500, "no-store");
    }
  }

  if (body.operation !== "upsert" || !isValidDoc(body.record)) {
    return badRequest("Invalid upsert request");
  }
  const record = body.record as Record<string, unknown>;
  if (!hasOptionalWorkspaceFields(record))
    return badRequest("Invalid tenant fields");
  if (
    (body.entity === "product" && !isProduct(record)) ||
    (body.entity === "category" && !isCategory(record)) ||
    (body.entity === "workspace" && !isWorkspace(record))
  ) {
    return badRequest("Invalid entity record");
  }

  try {
    if (body.entity === "workspace") {
      const publicWorkspace = {
        _id: record._id,
        _creationTime: record._creationTime,
        name: record.name,
        slug: record.slug,
        status: record.status,
        isDefault: record.isDefault === true,
      };
      await context.env.DB.prepare(
        "INSERT INTO storefront_workspaces (tenant_key, workspace_id, slug, status, created_at, payload) VALUES (?, ?, ?, ?, ?, ?) ON CONFLICT(tenant_key, workspace_id) DO UPDATE SET slug = excluded.slug, status = excluded.status, created_at = excluded.created_at, payload = excluded.payload",
      )
        .bind(
          record._id as string,
          record._id as string,
          record.slug as string,
          record.status as string,
          record._creationTime as number,
          JSON.stringify(publicWorkspace),
        )
        .run();
    } else {
      const catalogRecord = publicCatalogRecord(body.entity, record);
      const serializedRecord = JSON.stringify(catalogRecord);
      const tenantKey =
        typeof catalogRecord.workspaceId === "string"
          ? catalogRecord.workspaceId
          : DEFAULT_TENANT_KEY;
      await context.env.DB.prepare(
        "INSERT INTO storefront_records (tenant_key, entity_type, entity_id, slug, category_id, price, featured, trending, new_arrival, created_at, payload) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?) ON CONFLICT(tenant_key, entity_type, entity_id) DO UPDATE SET slug = excluded.slug, category_id = excluded.category_id, price = excluded.price, featured = excluded.featured, trending = excluded.trending, new_arrival = excluded.new_arrival, created_at = excluded.created_at, payload = excluded.payload",
      )
        .bind(
          tenantKey,
          body.entity,
          catalogRecord._id as string,
          catalogRecord.slug as string,
          body.entity === "product"
            ? (catalogRecord.categoryId as string)
            : null,
          body.entity === "product" ? (catalogRecord.price as number) : null,
          body.entity === "product" ? Number(catalogRecord.featured) : null,
          body.entity === "product" ? Number(catalogRecord.trending) : null,
          body.entity === "product" ? Number(catalogRecord.newArrival) : null,
          catalogRecord._creationTime as number,
          serializedRecord,
        )
        .run();
    }
    return jsonResponse({ ok: true }, 200, "no-store");
  } catch {
    return jsonResponse({ error: "Sync failed" }, 500, "no-store");
  }
}

export const onRequest = (context: PagesContext): Promise<Response> =>
  handleSync(context);
