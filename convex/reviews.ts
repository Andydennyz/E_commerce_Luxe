import { mutation, query } from "./_generated/server";
import { v } from "convex/values";
import { findWorkspaceBySlug } from "./workspaceAccess";
import { enqueueStorefrontSync } from "./storefrontSync";

export const getProductReviews = query({
  args: { productId: v.id("products"), workspaceSlug: v.optional(v.string()) },
  returns: v.array(
    v.object({
      _id: v.id("reviews"),
      rating: v.number(),
      title: v.string(),
      body: v.string(),
      user: v.union(
        v.object({
          name: v.optional(v.string()),
          avatar: v.optional(v.string()),
        }),
        v.null(),
      ),
    }),
  ),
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
    const reviews = await ctx.db
      .query("reviews")
      .withIndex("by_workspace_and_product", (q) =>
        q.eq("workspaceId", workspace?._id).eq("productId", args.productId),
      )
      .order("desc")
      .take(100);
    return await Promise.all(
      reviews.map(async (r) => {
        const user = await ctx.db.get(r.userId);
        return {
          _id: r._id,
          rating: r.rating,
          title: r.title,
          body: r.body,
          user: user
            ? {
                ...(user.name !== undefined ? { name: user.name } : {}),
                ...(user.avatar !== undefined ? { avatar: user.avatar } : {}),
              }
            : null,
        };
      }),
    );
  },
});

export const getRecentReviews = query({
  args: { workspaceSlug: v.optional(v.string()) },
  returns: v.array(
    v.object({
      _id: v.id("reviews"),
      rating: v.number(),
      title: v.string(),
      body: v.string(),
      userName: v.string(),
      productName: v.string(),
    }),
  ),
  handler: async (ctx, args) => {
    const workspace = args.workspaceSlug
      ? await findWorkspaceBySlug(ctx, args.workspaceSlug)
      : null;
    if (args.workspaceSlug && (!workspace || workspace.status !== "active")) {
      return [];
    }

    const reviews = await ctx.db
      .query("reviews")
      .withIndex("by_workspace", (q) => q.eq("workspaceId", workspace?._id))
      .order("desc")
      .take(3);

    return await Promise.all(
      reviews.map(async (review) => {
        const [user, product] = await Promise.all([
          ctx.db.get(review.userId),
          ctx.db.get(review.productId),
        ]);
        return {
          _id: review._id,
          rating: review.rating,
          title: review.title,
          body: review.body,
          userName: user?.name ?? "Customer",
          productName: product?.name ?? "Product",
        };
      }),
    );
  },
});

export const isSubscribed = query({
  args: { workspaceSlug: v.optional(v.string()) },
  returns: v.boolean(),
  handler: async (ctx, args) => {
    const identity = await ctx.auth.getUserIdentity();
    if (!identity) return false;
    const user = await ctx.db
      .query("users")
      .withIndex("by_token", (q) => q.eq("tokenIdentifier", identity.tokenIdentifier))
      .unique();
    if (!user) return false;

    const workspace = args.workspaceSlug
      ? await findWorkspaceBySlug(ctx, args.workspaceSlug)
      : null;
    if (args.workspaceSlug && (!workspace || workspace.status !== "active")) {
      return false;
    }

    const subscription = await ctx.db
      .query("newsletterSubscribers")
      .withIndex("by_workspace_and_user", (q) =>
        q.eq("workspaceId", workspace?._id).eq("userId", user._id),
      )
      .unique();
    return subscription !== null;
  },
});

export const subscribeNewsletter = mutation({
  args: {
    email: v.string(),
    workspaceSlug: v.optional(v.string()),
  },
  returns: v.null(),
  handler: async (ctx, args) => {
    const identity = await ctx.auth.getUserIdentity();
    if (!identity) throw new Error("Unauthorized");
    const user = await ctx.db
      .query("users")
      .withIndex("by_token", (q) => q.eq("tokenIdentifier", identity.tokenIdentifier))
      .unique();
    if (!user) throw new Error("User not found");

    const email = args.email.trim().toLowerCase();
    if (email.length > 254 || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
      throw new Error("Enter a valid email address");
    }

    const workspace = args.workspaceSlug
      ? await findWorkspaceBySlug(ctx, args.workspaceSlug)
      : null;
    if (args.workspaceSlug && (!workspace || workspace.status !== "active")) {
      throw new Error("This workspace is unavailable");
    }

    const existing = await ctx.db
      .query("newsletterSubscribers")
      .withIndex("by_workspace_and_user", (q) =>
        q.eq("workspaceId", workspace?._id).eq("userId", user._id),
      )
      .unique();
    if (existing) {
      await ctx.db.patch(existing._id, { email });
      return null;
    }

    await ctx.db.insert("newsletterSubscribers", {
      ...(workspace ? { workspaceId: workspace._id } : {}),
      userId: user._id,
      email,
      subscribedAt: Date.now(),
    });
    return null;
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
  returns: v.union(
    v.object({
      _id: v.id("reviews"),
      rating: v.number(),
      title: v.string(),
      body: v.string(),
    }),
    v.null(),
  ),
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
    const review = await ctx.db
      .query("reviews")
      .withIndex("by_workspace_product_user", (q) =>
        q
          .eq("workspaceId", workspace?._id)
          .eq("productId", args.productId)
          .eq("userId", user._id),
      )
      .first();
    return review
      ? {
          _id: review._id,
          rating: review.rating,
          title: review.title,
          body: review.body,
        }
      : null;
  },
});

export const canReview = query({
  args: {
    productId: v.id("products"),
    workspaceSlug: v.optional(v.string()),
  },
  returns: v.boolean(),
  handler: async (ctx, args) => {
    const identity = await ctx.auth.getUserIdentity();
    if (!identity) return false;
    const user = await ctx.db
      .query("users")
      .withIndex("by_token", (q) => q.eq("tokenIdentifier", identity.tokenIdentifier))
      .unique();
    if (!user) return false;

    const workspace = args.workspaceSlug
      ? await findWorkspaceBySlug(ctx, args.workspaceSlug)
      : null;
    if (args.workspaceSlug && (!workspace || workspace.status !== "active")) {
      return false;
    }
    const product = await ctx.db.get(args.productId);
    if (
      !product ||
      (workspace && product.workspaceId !== workspace._id) ||
      (!workspace && product.workspaceId !== undefined)
    ) {
      return false;
    }

    const subscription = await ctx.db
      .query("newsletterSubscribers")
      .withIndex("by_workspace_and_user", (q) =>
        q.eq("workspaceId", workspace?._id).eq("userId", user._id),
      )
      .unique();
    return subscription !== null;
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
  returns: v.null(),
  handler: async (ctx, args) => {
    const identity = await ctx.auth.getUserIdentity();
    if (!identity) throw new Error("Unauthorized");
    const user = await ctx.db
      .query("users")
      .withIndex("by_token", (q) => q.eq("tokenIdentifier", identity.tokenIdentifier))
      .unique();
    if (!user) throw new Error("User not found");
    if (
      !Number.isInteger(args.rating) ||
      args.rating < 1 ||
      args.rating > 5 ||
      !args.title.trim() ||
      args.title.trim().length > 80 ||
      !args.body.trim() ||
      args.body.trim().length > 500
    ) {
      throw new Error("Enter a valid rating, title, and review");
    }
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

    const subscription = await ctx.db
      .query("newsletterSubscribers")
      .withIndex("by_workspace_and_user", (q) =>
        q.eq("workspaceId", workspace?._id).eq("userId", user._id),
      )
      .unique();
    if (!subscription) throw new Error("Subscribe before leaving a review");

    const existingReview = await ctx.db
      .query("reviews")
      .withIndex("by_workspace_product_user", (q) =>
        q
          .eq("workspaceId", workspace?._id)
          .eq("productId", args.productId)
          .eq("userId", user._id),
      )
      .first();
    if (existingReview) throw new Error("You have already reviewed this product");

    await ctx.db.insert("reviews", {
      ...(workspace ? { workspaceId: workspace._id } : {}),
      productId: args.productId,
      rating: args.rating,
      title: args.title.trim(),
      body: args.body.trim(),
      userId: user._id,
    });

    // Update product rating
    const reviewCount = product.reviewCount ?? 0;
    const avgRating =
      ((product.rating ?? 0) * reviewCount + args.rating) / (reviewCount + 1);
    await ctx.db.patch(args.productId, {
      rating: Math.round(avgRating * 10) / 10,
      reviewCount: reviewCount + 1,
    });
    await enqueueStorefrontSync(
      ctx,
      "product",
      args.productId,
      "upsert",
      product.workspaceId ?? null,
    );
    return null;
  },
});
