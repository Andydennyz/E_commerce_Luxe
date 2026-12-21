import {
  getWorkspaceSlug,
  jsonResponse,
  parseBoolean,
  parseBoundedInteger,
  parsePrice,
  resolveTenant,
  type ConvexDoc,
  type PagesContext,
  type StoredRecord,
} from "../../_shared/d1";

const SORT_COLUMNS: Record<string, string> = {
  newest: "created_at DESC, entity_id ASC",
  "price-asc": "price ASC, created_at DESC, entity_id ASC",
  "price-desc": "price DESC, created_at DESC, entity_id ASC",
  rating:
    "json_extract(payload, '$.rating') DESC, created_at DESC, entity_id ASC",
};

async function getRecords(
  context: PagesContext,
  sql: string,
  values: (string | number | null)[],
): Promise<ConvexDoc[]> {
  const result = await context.env.DB.prepare(sql)
    .bind(...values)
    .all<StoredRecord>();
  return (result.results ?? []).map(
    (row) => JSON.parse(row.payload) as ConvexDoc,
  );
}

async function handleRequest(context: PagesContext): Promise<Response> {
  if (context.request.method !== "GET") {
    return jsonResponse({ error: "Method not allowed" }, 405, "no-store");
  }

  const path = context.params.path;
  const route = Array.isArray(path) ? path.join("/") : (path ?? "");
  const url = new URL(context.request.url);
  const workspaceSlug = getWorkspaceSlug(context.request);

  try {
    if (route.startsWith("workspace/")) {
      const slug = route.slice("workspace/".length);
      if (!slug || slug.includes("/")) return jsonResponse(null);
      const workspace = await context.env.DB.prepare(
        "SELECT workspace_id, created_at, payload FROM storefront_workspaces WHERE slug = ? AND status = 'active' LIMIT 1",
      )
        .bind(slug)
        .first<{ workspace_id: string; created_at: number; payload: string }>();
      if (!workspace) return jsonResponse(null);

      const record = JSON.parse(workspace.payload) as Record<string, unknown>;
      return jsonResponse({
        _id: workspace.workspace_id,
        _creationTime: workspace.created_at,
        name: record.name,
        slug: record.slug,
        status: "active",
        isDefault: record.isDefault === true,
      });
    }

    if (route === "categories") {
      const tenantKey = await resolveTenant(context.env.DB, workspaceSlug);
      if (!tenantKey) return jsonResponse([]);
      return jsonResponse(
        await getRecords(
          context,
          "SELECT payload FROM storefront_records WHERE tenant_key = ? AND entity_type = 'category' ORDER BY created_at ASC, entity_id ASC LIMIT 200",
          [tenantKey],
        ),
      );
    }

    if (route === "products") {
      const tenantKey = await resolveTenant(context.env.DB, workspaceSlug);
      if (!tenantKey) return jsonResponse({ items: [], nextOffset: null });

      const limit = parseBoundedInteger(url.searchParams.get("limit"), 12, 100);
      const offset = parseBoundedInteger(
        url.searchParams.get("offset"),
        0,
        1000000,
      );
      const featured = parseBoolean(url.searchParams.get("featured"));
      const trending = parseBoolean(url.searchParams.get("trending"));
      const newArrival = parseBoolean(url.searchParams.get("newArrival"));
      const minPrice = parsePrice(url.searchParams.get("minPrice"));
      const maxPrice = parsePrice(url.searchParams.get("maxPrice"));
      const categoryId = url.searchParams.get("categoryId");
      const search = url.searchParams.get("search")?.trim() ?? "";
      const sort = url.searchParams.get("sort") ?? "newest";
      if (
        limit === null ||
        offset === null ||
        featured === "invalid" ||
        trending === "invalid" ||
        newArrival === "invalid" ||
        minPrice === "invalid" ||
        maxPrice === "invalid" ||
        (typeof minPrice === "number" &&
          typeof maxPrice === "number" &&
          minPrice > maxPrice) ||
        search.length > 200 ||
        !Object.hasOwn(SORT_COLUMNS, sort)
      ) {
        return jsonResponse(
          { error: "Invalid product query" },
          400,
          "no-store",
        );
      }

      const predicates = ["tenant_key = ?", "entity_type = 'product'"];
      const bindings: (string | number | null)[] = [tenantKey];
      if (categoryId !== null) {
        predicates.push("category_id = ?");
        bindings.push(categoryId);
      }
      if (featured !== null) {
        predicates.push("featured = ?");
        bindings.push(Number(featured));
      }
      if (trending !== null) {
        predicates.push("trending = ?");
        bindings.push(Number(trending));
      }
      if (newArrival !== null) {
        predicates.push("new_arrival = ?");
        bindings.push(Number(newArrival));
      }
      if (typeof minPrice === "number") {
        predicates.push("price >= ?");
        bindings.push(minPrice);
      }
      if (typeof maxPrice === "number") {
        predicates.push("price <= ?");
        bindings.push(maxPrice);
      }
      if (search) {
        predicates.push(
          "(instr(lower(json_extract(payload, '$.name')), lower(?)) > 0 OR instr(lower(json_extract(payload, '$.description')), lower(?)) > 0 OR instr(lower(json_extract(payload, '$.tags')), lower(?)) > 0)",
        );
        bindings.push(search, search, search);
      }

      const rows = await getRecords(
        context,
        `SELECT payload FROM storefront_records WHERE ${predicates.join(" AND ")} ORDER BY ${SORT_COLUMNS[sort]} LIMIT ? OFFSET ?`,
        [...bindings, limit + 1, offset],
      );
      const hasMore = rows.length > limit;
      return jsonResponse({
        items: rows.slice(0, limit),
        nextOffset: hasMore ? offset + limit : null,
      });
    }

    if (route.startsWith("products/")) {
      const slug = route.slice("products/".length);
      if (!slug || slug.includes("/")) return jsonResponse(null);
      const tenantKey = await resolveTenant(context.env.DB, workspaceSlug);
      if (!tenantKey) return jsonResponse(null);

      const record = await context.env.DB.prepare(
        "SELECT payload FROM storefront_records WHERE tenant_key = ? AND entity_type = 'product' AND slug = ? LIMIT 1",
      )
        .bind(tenantKey, slug)
        .first<StoredRecord>();
      return jsonResponse(
        record ? (JSON.parse(record.payload) as ConvexDoc) : null,
      );
    }

    if (route === "related") {
      const tenantKey = await resolveTenant(context.env.DB, workspaceSlug);
      if (!tenantKey) return jsonResponse([]);
      const categoryId = url.searchParams.get("categoryId");
      const excludeId = url.searchParams.get("excludeId");
      if (!categoryId || !excludeId) return jsonResponse([]);

      return jsonResponse(
        await getRecords(
          context,
          "SELECT payload FROM storefront_records WHERE tenant_key = ? AND entity_type = 'product' AND category_id = ? AND entity_id <> ? ORDER BY created_at DESC, entity_id ASC LIMIT 4",
          [tenantKey, categoryId, excludeId],
        ),
      );
    }

    return jsonResponse({ error: "Not found" }, 404, "no-store");
  } catch {
    return jsonResponse(
      { error: "Storefront data is temporarily unavailable" },
      500,
      "no-store",
    );
  }
}

export const onRequest = (context: PagesContext): Promise<Response> =>
  handleRequest(context);
