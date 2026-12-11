import { mutation, query } from "./_generated/server";
import { v } from "convex/values";
import { findWorkspaceBySlug } from "./workspaceAccess";

export const getCart = query({
  args: { workspaceSlug: v.optional(v.string()) },
  handler: async (ctx, args) => {
    const identity = await ctx.auth.getUserIdentity();
    if (!identity) return [];
    const user = await ctx.db
      .query("users")
      .withIndex("by_token", (q) => q.eq("tokenIdentifier", identity.tokenIdentifier))
      .unique();
    if (!user) return [];
    const workspace = args.workspaceSlug
      ? await findWorkspaceBySlug(ctx, args.workspaceSlug)
      : null;
    if (args.workspaceSlug && (!workspace || workspace.status !== "active")) return [];
    const items = workspace
      ? await ctx.db
          .query("cartItems")
          .withIndex("by_workspace_and_user", (q) =>
            q.eq("workspaceId", workspace._id).eq("userId", user._id),
          )
          .take(100)
      : await ctx.db
          .query("cartItems")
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

export const addToCart = mutation({
  args: {
    productId: v.id("products"),
    quantity: v.number(),
    size: v.string(),
    color: v.string(),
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

    const existing = workspace
      ? await ctx.db
          .query("cartItems")
          .withIndex("by_workspace_user_product_options", (q) =>
            q
              .eq("workspaceId", workspace._id)
              .eq("userId", user._id)
              .eq("productId", args.productId)
              .eq("size", args.size)
              .eq("color", args.color),
          )
          .unique()
      : await ctx.db
          .query("cartItems")
          .withIndex("by_workspace_user_product_options", (q) =>
            q
              .eq("workspaceId", undefined)
              .eq("userId", user._id)
              .eq("productId", args.productId)
              .eq("size", args.size)
              .eq("color", args.color),
          )
          .unique();

    if (existing) {
      await ctx.db.patch(existing._id, { quantity: existing.quantity + args.quantity });
    } else {
      const { workspaceSlug: _workspaceSlug, ...fields } = args;
      await ctx.db.insert("cartItems", {
        userId: user._id,
        ...(workspace ? { workspaceId: workspace._id } : {}),
        ...fields,
      });
    }
  },
});

export const updateQuantity = mutation({
  args: {
    cartItemId: v.id("cartItems"),
    quantity: v.number(),
    workspaceSlug: v.optional(v.string()),
  },
  handler: async (ctx, args) => {
    const identity = await ctx.auth.getUserIdentity();
    if (!identity) throw new Error("Unauthorized");
    const user = await ctx.db
      .query("users")
      .withIndex("by_token", (q) => q.eq("tokenIdentifier", identity.tokenIdentifier))
      .unique();
    const item = await ctx.db.get(args.cartItemId);
    if (!user || item?.userId !== user._id) throw new Error("Cart item not found");
    if (args.workspaceSlug) {
      const workspace = await findWorkspaceBySlug(ctx, args.workspaceSlug);
      if (!workspace || item.workspaceId !== workspace._id) throw new Error("Cart item not found");
    } else if (item.workspaceId !== undefined) {
      throw new Error("Cart item not found");
    }
    if (args.quantity <= 0) {
      await ctx.db.delete(args.cartItemId);
    } else {
      await ctx.db.patch(args.cartItemId, { quantity: args.quantity });
    }
  },
});

export const removeFromCart = mutation({
  args: { cartItemId: v.id("cartItems"), workspaceSlug: v.optional(v.string()) },
  handler: async (ctx, args) => {
    const identity = await ctx.auth.getUserIdentity();
    if (!identity) throw new Error("Unauthorized");
    const user = await ctx.db
      .query("users")
      .withIndex("by_token", (q) => q.eq("tokenIdentifier", identity.tokenIdentifier))
      .unique();
    const item = await ctx.db.get(args.cartItemId);
    if (!user || item?.userId !== user._id) throw new Error("Cart item not found");
    if (args.workspaceSlug) {
      const workspace = await findWorkspaceBySlug(ctx, args.workspaceSlug);
      if (!workspace || item.workspaceId !== workspace._id) throw new Error("Cart item not found");
    } else if (item.workspaceId !== undefined) {
      throw new Error("Cart item not found");
    }
    await ctx.db.delete(args.cartItemId);
  },
});

export const clearCart = mutation({
  args: { workspaceSlug: v.optional(v.string()) },
  handler: async (ctx, args) => {
    const identity = await ctx.auth.getUserIdentity();
    if (!identity) throw new Error("Unauthorized");
    const user = await ctx.db
      .query("users")
      .withIndex("by_token", (q) => q.eq("tokenIdentifier", identity.tokenIdentifier))
      .unique();
    if (!user) return;
    const workspace = args.workspaceSlug
      ? await findWorkspaceBySlug(ctx, args.workspaceSlug)
      : null;
    if (args.workspaceSlug && (!workspace || workspace.status !== "active")) {
      throw new Error("This workspace is unavailable");
    }
    const items = workspace
      ? await ctx.db
          .query("cartItems")
          .withIndex("by_workspace_and_user", (q) =>
            q.eq("workspaceId", workspace._id).eq("userId", user._id),
          )
          .take(100)
      : await ctx.db
          .query("cartItems")
          .withIndex("by_workspace_and_user", (q) =>
            q.eq("workspaceId", undefined).eq("userId", user._id),
          )
          .take(100);
    await Promise.all(items.map((item) => ctx.db.delete(item._id)));
  },
});
