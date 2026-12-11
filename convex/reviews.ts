import { mutation, query } from "./_generated/server";
import { v } from "convex/values";
import { findWorkspaceBySlug } from "./workspaceAccess";

export const getProductReviews = query({
  args: { productId: v.id("products"), workspaceSlug: v.optional(v.string()) },
  handler: async (ctx, args) => {
    const workspace = args.workspaceSlug
      ? await findWorkspaceBySlug(ctx, args.workspaceSlug)
      : null;
    if (args.workspaceSlug && (!workspace || workspace.status !== "active")) return [];
    const product = await ctx.db.get(args.productId);
    if (
      (workspace && product?.workspaceId !== workspace._id) ||
      (!workspace && product?.workspaceId !== undefined)
    ) return [];
    const reviews = workspace
      ? await ctx.db
          .query("reviews")
          .withIndex("by_workspace_and_product", (q) =>
            q.eq("workspaceId", workspace._id).eq("productId", args.productId),
          )
          .take(100)
      : await ctx.db
          .query("reviews")
          .withIndex("by_workspace_and_product", (q) =>
            q.eq("workspaceId", undefined).eq("productId", args.productId),
          )
          .take(100);
    return await Promise.all(
      reviews.map(async (r) => {
        const user = await ctx.db.get(r.userId);
        return { ...r, user };
      }),
    );
  },
});

export const searchProducts = query({
  args: { query: v.string(), workspaceSlug: v.optional(v.string()) },
  handler: async (ctx, args) => {
    if (!args.query.trim()) return [];
    const q = args.query.toLowerCase();
    const workspace = args.workspaceSlug
      ? await findWorkspaceBySlug(ctx, args.workspaceSlug)
      : null;
    if (args.workspaceSlug && (!workspace || workspace.status !== "active")) return [];
    const all = workspace
      ? await ctx.db
          .query("products")
          .withIndex("by_workspace", (index) => index.eq("workspaceId", workspace._id))
          .take(200)
      : await ctx.db
          .query("products")
          .withIndex("by_workspace", (index) =>
            index.eq("workspaceId", undefined),
          )
          .take(200);
    return all
      .filter((p) =>
        p.name.toLowerCase().includes(q) ||
        p.description.toLowerCase().includes(q) ||
        p.tags.some((t) => t.toLowerCase().includes(q))
      )
      .slice(0, 20);
  },
});

export const getUserReview = query({
  args: { productId: v.id("products"), workspaceSlug: v.optional(v.string()) },
  handler: async (ctx, args) => {
    const identity = await ctx.auth.getUserIdentity();
    if (!identity) return null;
    const user = await ctx.db
      .query("users")
      .withIndex("by_token", (q) => q.eq("tokenIdentifier", identity.tokenIdentifier))
      .unique();
    if (!user) return null;
    const workspace = args.workspaceSlug
      ? await findWorkspaceBySlug(ctx, args.workspaceSlug)
      : null;
    if (args.workspaceSlug && (!workspace || workspace.status !== "active")) return null;
    const product = await ctx.db.get(args.productId);
    if (
      (workspace && product?.workspaceId !== workspace._id) ||
      (!workspace && product?.workspaceId !== undefined)
    ) return null;
    const reviews = workspace
      ? await ctx.db
          .query("reviews")
          .withIndex("by_workspace_and_product", (q) =>
            q.eq("workspaceId", workspace._id).eq("productId", args.productId),
          )
          .take(100)
      : await ctx.db
          .query("reviews")
          .withIndex("by_workspace_and_product", (q) =>
            q.eq("workspaceId", undefined).eq("productId", args.productId),
          )
          .take(100);
    return reviews.find((r) => r.userId === user._id) ?? null;
  },
});

export const addReview = mutation({
  args: {
    productId: v.id("products"),
    rating: v.number(),
    title: v.string(),
    body: v.string(),
    workspaceSlug: v.optional(v.string()),
  },
  handler: async (ctx, args) => {
    const identity = await ctx.auth.getUserIdentity();
    if (!identity) throw new Error("Unauthorized");
    const user = await ctx.db
      .query("users")
      .withIndex("by_token", (q) => q.eq("tokenIdentifier", identity.tokenIdentifier))
      .unique();
    if (!user) throw new Error("User not found");
    const workspace = args.workspaceSlug
      ? await findWorkspaceBySlug(ctx, args.workspaceSlug)
      : null;
    if (args.workspaceSlug && (!workspace || workspace.status !== "active")) {
      throw new Error("This workspace is unavailable");
    }
    const product = await ctx.db.get(args.productId);
    if (
      !product ||
      (workspace && product.workspaceId !== workspace._id) ||
      (!workspace && product.workspaceId !== undefined)
    ) {
      throw new Error("Product does not belong to this workspace");
    }

    const { workspaceSlug: _workspaceSlug, ...review } = args;
    await ctx.db.insert("reviews", {
      ...review,
      userId: user._id,
      ...(workspace ? { workspaceId: workspace._id } : {}),
    });

    // Update product rating
    const reviewCount = product.reviewCount ?? 0;
    const avgRating =
      ((product.rating ?? 0) * reviewCount + args.rating) / (reviewCount + 1);
    await ctx.db.patch(args.productId, {
      rating: Math.round(avgRating * 10) / 10,
      reviewCount: reviewCount + 1,
    });
  },
});
