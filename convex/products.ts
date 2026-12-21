import { mutation, query } from "./_generated/server";
import { v } from "convex/values";
import { paginationOptsValidator } from "convex/server";
import { isAuthorizedAdminUser } from "./adminAccess";
import schema from "./schema";
import { findWorkspaceBySlug, requireWorkspaceStaff } from "./workspaceAccess";
import { enqueueStorefrontSync } from "./storefrontSync";

export const list = query({
  args: {
    paginationOpts: paginationOptsValidator,
    categoryId: v.optional(v.id("categories")),
    featured: v.optional(v.boolean()),
    trending: v.optional(v.boolean()),
    newArrival: v.optional(v.boolean()),
    search: v.optional(v.string()),
    minPrice: v.optional(v.number()),
    maxPrice: v.optional(v.number()),
    workspaceSlug: v.optional(v.string()),
  },
  handler: async (ctx, args) => {
    if (args.workspaceSlug) {
      const workspace = await findWorkspaceBySlug(ctx, args.workspaceSlug);
      if (!workspace || workspace.status !== "active") {
        return {
          page: [],
          isDone: true,
          continueCursor: "",
        };
      }

      if (args.categoryId) {
        return await ctx.db
          .query("products")
          .withIndex("by_workspace_and_category", (q) =>
            q.eq("workspaceId", workspace._id).eq("categoryId", args.categoryId!),
          )
          .paginate(args.paginationOpts);
      }
      if (args.featured) {
        return await ctx.db
          .query("products")
          .withIndex("by_workspace_and_featured", (q) =>
            q.eq("workspaceId", workspace._id).eq("featured", true),
          )
          .paginate(args.paginationOpts);
      }
      if (args.trending) {
        return await ctx.db
          .query("products")
          .withIndex("by_workspace_and_trending", (q) =>
            q.eq("workspaceId", workspace._id).eq("trending", true),
          )
          .paginate(args.paginationOpts);
      }
      if (args.newArrival) {
        return await ctx.db
          .query("products")
          .withIndex("by_workspace_and_new_arrival", (q) =>
            q.eq("workspaceId", workspace._id).eq("newArrival", true),
          )
          .paginate(args.paginationOpts);
      }
      return await ctx.db
        .query("products")
        .withIndex("by_workspace", (q) => q.eq("workspaceId", workspace._id))
        .paginate(args.paginationOpts);
    }

    if (args.categoryId) {
      return await ctx.db
        .query("products")
        .withIndex("by_workspace_and_category", (qi) =>
          qi.eq("workspaceId", undefined).eq("categoryId", args.categoryId!),
        )
        .paginate(args.paginationOpts);
    }
    if (args.featured) {
      return await ctx.db
        .query("products")
        .withIndex("by_workspace_and_featured", (qi) =>
          qi.eq("workspaceId", undefined).eq("featured", true),
        )
        .paginate(args.paginationOpts);
    }
    if (args.trending) {
      return await ctx.db
        .query("products")
        .withIndex("by_workspace_and_trending", (qi) =>
          qi.eq("workspaceId", undefined).eq("trending", true),
        )
        .paginate(args.paginationOpts);
    }
    if (args.newArrival) {
      return await ctx.db
        .query("products")
        .withIndex("by_workspace_and_new_arrival", (qi) =>
          qi.eq("workspaceId", undefined).eq("newArrival", true),
        )
        .paginate(args.paginationOpts);
    }
    return await ctx.db
      .query("products")
      .withIndex("by_workspace", (q) => q.eq("workspaceId", undefined))
      .paginate(args.paginationOpts);
  },
});

export const getBySlug = query({
  args: { slug: v.string(), workspaceSlug: v.optional(v.string()) },
  handler: async (ctx, args) => {
    if (args.workspaceSlug) {
      const workspace = await findWorkspaceBySlug(ctx, args.workspaceSlug);
      if (!workspace || workspace.status !== "active") return null;
      return await ctx.db
        .query("products")
        .withIndex("by_workspace_and_slug", (q) =>
          q.eq("workspaceId", workspace._id).eq("slug", args.slug),
        )
        .unique();
    }
    return await ctx.db
      .query("products")
      .withIndex("by_workspace_and_slug", (q) =>
        q.eq("workspaceId", undefined).eq("slug", args.slug),
      )
      .unique();
  },
});

export const getById = query({
  args: { id: v.id("products"), workspaceSlug: v.optional(v.string()) },
  handler: async (ctx, args) => {
    const product = await ctx.db.get(args.id);
    if (!args.workspaceSlug) return product?.workspaceId === undefined ? product : null;
    const workspace = await findWorkspaceBySlug(ctx, args.workspaceSlug);
    return workspace?.status === "active" && product?.workspaceId === workspace._id
      ? product
      : null;
  },
});

export const getByIds = query({
  args: { ids: v.array(v.id("products")), workspaceSlug: v.optional(v.string()) },
  returns: v.array(v.union(v.null(), schema.doc("products"))),
  handler: async (ctx, args) => {
    if (args.ids.length > 30) throw new Error("A shared cart can include at most 30 products");
    const products = await Promise.all(args.ids.map((id) => ctx.db.get(id)));
    if (!args.workspaceSlug) {
      return products.map((product) =>
        product?.workspaceId === undefined ? product : null,
      );
    }
    const workspace = await findWorkspaceBySlug(ctx, args.workspaceSlug);
    if (!workspace || workspace.status !== "active") return products.map(() => null);
    return products.map((product) =>
      product?.workspaceId === workspace._id ? product : null,
    );
  },
});

export const getFeatured = query({
  args: { workspaceSlug: v.optional(v.string()) },
  handler: async (ctx, args) => {
    if (args.workspaceSlug) {
      const workspace = await findWorkspaceBySlug(ctx, args.workspaceSlug);
      if (!workspace || workspace.status !== "active") return [];
      return await ctx.db
        .query("products")
        .withIndex("by_workspace_and_featured", (q) =>
          q.eq("workspaceId", workspace._id).eq("featured", true),
        )
        .take(8);
    }
    return await ctx.db
      .query("products")
      .withIndex("by_workspace_and_featured", (q) =>
        q.eq("workspaceId", undefined).eq("featured", true),
      )
      .take(8);
  },
});

export const getTrending = query({
  args: { workspaceSlug: v.optional(v.string()) },
  handler: async (ctx, args) => {
    if (args.workspaceSlug) {
      const workspace = await findWorkspaceBySlug(ctx, args.workspaceSlug);
      if (!workspace || workspace.status !== "active") return [];
      return await ctx.db
        .query("products")
        .withIndex("by_workspace_and_trending", (q) =>
          q.eq("workspaceId", workspace._id).eq("trending", true),
        )
        .take(8);
    }
    return await ctx.db
      .query("products")
      .withIndex("by_workspace_and_trending", (q) =>
        q.eq("workspaceId", undefined).eq("trending", true),
      )
      .take(8);
  },
});

export const getNewArrivals = query({
  args: { workspaceSlug: v.optional(v.string()) },
  handler: async (ctx, args) => {
    if (args.workspaceSlug) {
      const workspace = await findWorkspaceBySlug(ctx, args.workspaceSlug);
      if (!workspace || workspace.status !== "active") return [];
      return await ctx.db
        .query("products")
        .withIndex("by_workspace_and_new_arrival", (q) =>
          q.eq("workspaceId", workspace._id).eq("newArrival", true),
        )
        .take(8);
    }
    return await ctx.db
      .query("products")
      .withIndex("by_workspace_and_new_arrival", (q) =>
        q.eq("workspaceId", undefined).eq("newArrival", true),
      )
      .take(8);
  },
});

export const getRelated = query({
  args: {
    categoryId: v.id("categories"),
    excludeId: v.id("products"),
    workspaceSlug: v.optional(v.string()),
  },
  handler: async (ctx, args) => {
    const workspace = args.workspaceSlug
      ? await findWorkspaceBySlug(ctx, args.workspaceSlug)
      : null;
    if (args.workspaceSlug && (!workspace || workspace.status !== "active")) return [];
    const products = workspace
      ? await ctx.db
          .query("products")
          .withIndex("by_workspace_and_category", (q) =>
            q.eq("workspaceId", workspace._id).eq("categoryId", args.categoryId),
          )
          .take(5)
      : await ctx.db
          .query("products")
          .withIndex("by_workspace_and_category", (q) =>
            q.eq("workspaceId", undefined).eq("categoryId", args.categoryId),
          )
          .take(5);
    return products.filter((p) => p._id !== args.excludeId).slice(0, 4);
  },
});

export const create = mutation({
  args: {
    name: v.string(),
    slug: v.string(),
    description: v.string(),
    price: v.number(),
    comparePrice: v.optional(v.number()),
    categoryId: v.id("categories"),
    images: v.array(v.string()),
    sizes: v.array(v.string()),
    colors: v.array(v.string()),
    stock: v.number(),
    featured: v.boolean(),
    trending: v.boolean(),
    newArrival: v.boolean(),
    tags: v.array(v.string()),
    workspaceSlug: v.optional(v.string()),
  },
  handler: async (ctx, args) => {
    const workspaceSlug = args.workspaceSlug;
    const identity = await ctx.auth.getUserIdentity();
    if (!identity) throw new Error("Unauthorized");
    if (workspaceSlug) {
      const { workspace } = await requireWorkspaceStaff(ctx, workspaceSlug);
      const { workspaceSlug: _workspaceSlug, ...fields } = args;
      const category = await ctx.db.get(args.categoryId);
      if (category?.workspaceId !== workspace._id) {
        throw new Error("Category does not belong to this workspace");
      }
      const productId = await ctx.db.insert("products", {
        ...fields,
        workspaceId: workspace._id,
        rating: 0,
        reviewCount: 0,
      });
      await enqueueStorefrontSync(
        ctx,
        "product",
        productId,
        "upsert",
        workspace._id,
      );
      return productId;
    }
    const user = await ctx.db
      .query("users")
      .withIndex("by_token", (q) => q.eq("tokenIdentifier", identity.tokenIdentifier))
      .unique();
    if (!isAuthorizedAdminUser(user, identity.email)) throw new Error("Forbidden");
    const { workspaceSlug: _workspaceSlug, ...fields } = args;
    const category = await ctx.db.get(args.categoryId);
    if (category?.workspaceId !== undefined) {
      throw new Error("Category does not belong to PD STORES");
    }
    const productId = await ctx.db.insert("products", {
      ...fields,
      rating: 0,
      reviewCount: 0,
    });
    await enqueueStorefrontSync(ctx, "product", productId, "upsert", null);
    return productId;
  },
});

export const update = mutation({
  args: {
    id: v.id("products"),
    name: v.optional(v.string()),
    description: v.optional(v.string()),
    price: v.optional(v.number()),
    comparePrice: v.optional(v.number()),
    categoryId: v.optional(v.id("categories")),
    stock: v.optional(v.number()),
    featured: v.optional(v.boolean()),
    trending: v.optional(v.boolean()),
    newArrival: v.optional(v.boolean()),
    images: v.optional(v.array(v.string())),
    workspaceSlug: v.optional(v.string()),
  },
  handler: async (ctx, args) => {
    const identity = await ctx.auth.getUserIdentity();
    if (!identity) throw new Error("Unauthorized");
    if (args.workspaceSlug) {
      const { workspace } = await requireWorkspaceStaff(ctx, args.workspaceSlug);
      const product = await ctx.db.get(args.id);
      if (product?.workspaceId !== workspace._id) {
        throw new Error("Product does not belong to this workspace");
      }
      if (args.categoryId) {
        const category = await ctx.db.get(args.categoryId);
        if (category?.workspaceId !== workspace._id) {
          throw new Error("Category does not belong to this workspace");
        }
      }
      const { id, workspaceSlug: _workspaceSlug, ...fields } = args;
      await ctx.db.patch(id, fields);
      await enqueueStorefrontSync(ctx, "product", id, "upsert", workspace._id);
      return;
    }
    const user = await ctx.db
      .query("users")
      .withIndex("by_token", (q) => q.eq("tokenIdentifier", identity.tokenIdentifier))
      .unique();
    if (!isAuthorizedAdminUser(user, identity.email)) throw new Error("Forbidden");
    const product = await ctx.db.get(args.id);
    if (product?.workspaceId !== undefined) {
      throw new Error("Product does not belong to PD STORES");
    }
    if (args.categoryId) {
      const category = await ctx.db.get(args.categoryId);
      if (category?.workspaceId !== undefined) {
        throw new Error("Category does not belong to PD STORES");
      }
    }
    const { id, ...fields } = args;
    await ctx.db.patch(id, fields);
    await enqueueStorefrontSync(ctx, "product", id, "upsert", null);
  },
});

export const remove = mutation({
  args: { id: v.id("products"), workspaceSlug: v.optional(v.string()) },
  handler: async (ctx, args) => {
    const identity = await ctx.auth.getUserIdentity();
    if (!identity) throw new Error("Unauthorized");
    if (args.workspaceSlug) {
      const { workspace } = await requireWorkspaceStaff(ctx, args.workspaceSlug);
      const product = await ctx.db.get(args.id);
      if (product?.workspaceId !== workspace._id) {
        throw new Error("Product does not belong to this workspace");
      }
      await ctx.db.delete(args.id);
      await enqueueStorefrontSync(
        ctx,
        "product",
        args.id,
        "delete",
        workspace._id,
      );
      return;
    }
    const user = await ctx.db
      .query("users")
      .withIndex("by_token", (q) => q.eq("tokenIdentifier", identity.tokenIdentifier))
      .unique();
    if (!isAuthorizedAdminUser(user, identity.email)) throw new Error("Forbidden");
    const product = await ctx.db.get(args.id);
    if (product?.workspaceId !== undefined) {
      throw new Error("Product does not belong to PD STORES");
    }
    await ctx.db.delete(args.id);
    await enqueueStorefrontSync(ctx, "product", args.id, "delete", null);
  },
});

// Lightweight query used for dropdowns — returns basic fields only
export const getAllNames = query({
  args: { workspaceSlug: v.optional(v.string()) },
  handler: async (ctx, args) => {
    if (args.workspaceSlug) {
      const workspace = await findWorkspaceBySlug(ctx, args.workspaceSlug);
      if (!workspace || workspace.status !== "active") return [];
      return await ctx.db
        .query("products")
        .withIndex("by_workspace", (q) => q.eq("workspaceId", workspace._id))
        .take(200)
        .then((rows) =>
          rows.map((p) => ({
            _id: p._id,
            name: p.name,
            price: p.price,
            images: p.images,
          })),
        );
    }
    return await ctx.db
      .query("products")
      .withIndex("by_workspace", (q) => q.eq("workspaceId", undefined))
      .order("asc")
      .take(200)
      .then((rows) =>
      rows.map((p) => ({ _id: p._id, name: p.name, price: p.price, images: p.images })),
    );
  },
});
