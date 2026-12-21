import { mutation, query } from "./_generated/server";
import { v } from "convex/values";
import { findWorkspaceBySlug } from "./workspaceAccess";

export const getWishlist = query({
  args: { workspaceSlug: v.optional(v.string()) },
  handler: async (ctx, args) => {
    const identity = await ctx.auth.getUserIdentity();
    if (!identity) return [];
    const user = await ctx.db
      .query("users")
      .withIndex("by_token", (q) =>
        q.eq("tokenIdentifier", identity.tokenIdentifier),
      )
      .unique();
    if (!user) return [];
    const workspace = args.workspaceSlug
      ? await findWorkspaceBySlug(ctx, args.workspaceSlug)
      : null;
    if (args.workspaceSlug && (!workspace || workspace.status !== "active"))
      return [];
    const items = workspace
      ? await ctx.db
          .query("wishlist")
          .withIndex("by_workspace_and_user", (q) =>
            q.eq("workspaceId", workspace._id).eq("userId", user._id),
          )
          .take(100)
      : await ctx.db
          .query("wishlist")
          .withIndex("by_workspace_and_user", (q) =>
            q.eq("workspaceId", undefined).eq("userId", user._id),
          )
          .take(100);
    const enriched = await Promise.all(
      items.map(async (item) => {
        const product = await ctx.db.get(item.productId);
        return { ...item, product };
      }),
    );
    return enriched;
  },
});

export const getWishlistProductIds = query({
  args: { workspaceSlug: v.optional(v.string()) },
  returns: v.object({
    productIds: v.array(v.id("products")),
    hasMore: v.boolean(),
  }),
  handler: async (ctx, args) => {
    const identity = await ctx.auth.getUserIdentity();
    if (!identity) return { productIds: [], hasMore: false };
    const user = await ctx.db
      .query("users")
      .withIndex("by_token", (q) =>
        q.eq("tokenIdentifier", identity.tokenIdentifier),
      )
      .unique();
    if (!user) return { productIds: [], hasMore: false };
    const workspace = args.workspaceSlug
      ? await findWorkspaceBySlug(ctx, args.workspaceSlug)
      : null;
    if (args.workspaceSlug && (!workspace || workspace.status !== "active")) {
      return { productIds: [], hasMore: false };
    }

    const items = workspace
      ? await ctx.db
          .query("wishlist")
          .withIndex("by_workspace_and_user", (q) =>
            q.eq("workspaceId", workspace._id).eq("userId", user._id),
          )
          .take(101)
      : await ctx.db
          .query("wishlist")
          .withIndex("by_workspace_and_user", (q) =>
            q.eq("workspaceId", undefined).eq("userId", user._id),
          )
          .take(101);

    return {
      productIds: items.slice(0, 100).map((item) => item.productId),
      hasMore: items.length > 100,
    };
  },
});

export const toggleWishlist = mutation({
  args: { productId: v.id("products"), workspaceSlug: v.optional(v.string()) },
  handler: async (ctx, args) => {
    const identity = await ctx.auth.getUserIdentity();
    if (!identity) throw new Error("Unauthorized");
    const user = await ctx.db
      .query("users")
      .withIndex("by_token", (q) =>
        q.eq("tokenIdentifier", identity.tokenIdentifier),
      )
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

    const existing = workspace
      ? await ctx.db
          .query("wishlist")
          .withIndex("by_workspace_user_product", (q) =>
            q
              .eq("workspaceId", workspace._id)
              .eq("userId", user._id)
              .eq("productId", args.productId),
          )
          .unique()
      : await ctx.db
          .query("wishlist")
          .withIndex("by_workspace_user_product", (q) =>
            q
              .eq("workspaceId", undefined)
              .eq("userId", user._id)
              .eq("productId", args.productId),
          )
          .unique();

    if (existing) {
      await ctx.db.delete(existing._id);
      return false;
    } else {
      await ctx.db.insert("wishlist", {
        userId: user._id,
        productId: args.productId,
        ...(workspace ? { workspaceId: workspace._id } : {}),
      });
      await ctx.db.insert("userActivity", {
        ...(workspace ? { workspaceId: workspace._id } : {}),
        userId: user._id,
        type: "wishlist_added",
        productId: product._id,
        productName: product.name,
        productSlug: product.slug,
        productImage: product.images[0] ?? "",
        price: product.price,
        quantity: 1,
      });
      return true;
    }
  },
});

export const isInWishlist = query({
  args: { productId: v.id("products"), workspaceSlug: v.optional(v.string()) },
  handler: async (ctx, args) => {
    const identity = await ctx.auth.getUserIdentity();
    if (!identity) return false;
    const user = await ctx.db
      .query("users")
      .withIndex("by_token", (q) =>
        q.eq("tokenIdentifier", identity.tokenIdentifier),
      )
      .unique();
    if (!user) return false;
    const workspace = args.workspaceSlug
      ? await findWorkspaceBySlug(ctx, args.workspaceSlug)
      : null;
    if (args.workspaceSlug && (!workspace || workspace.status !== "active"))
      return false;
    const existing = workspace
      ? await ctx.db
          .query("wishlist")
          .withIndex("by_workspace_user_product", (q) =>
            q
              .eq("workspaceId", workspace._id)
              .eq("userId", user._id)
              .eq("productId", args.productId),
          )
          .unique()
      : await ctx.db
          .query("wishlist")
          .withIndex("by_workspace_user_product", (q) =>
            q
              .eq("workspaceId", undefined)
              .eq("userId", user._id)
              .eq("productId", args.productId),
          )
          .unique();
    return !!existing;
  },
});
