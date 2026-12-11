import { paginationOptsValidator, paginationResultValidator } from "convex/server";
import { v } from "convex/values";
import schema from "./schema";
import { mutation, query, type MutationCtx, type QueryCtx } from "./_generated/server";
import { findWorkspaceBySlug } from "./workspaceAccess";

async function getSignedInUser(ctx: QueryCtx | MutationCtx) {
  const identity = await ctx.auth.getUserIdentity();
  if (!identity) throw new Error("Unauthorized");
  const user = await ctx.db
    .query("users")
    .withIndex("by_token", (q) => q.eq("tokenIdentifier", identity.tokenIdentifier))
    .unique();
  if (!user) throw new Error("User not found");
  return user;
}

export const recordCartAddition = mutation({
  args: {
    productId: v.id("products"),
    quantity: v.number(),
    size: v.string(),
    color: v.string(),
    workspaceSlug: v.optional(v.string()),
  },
  returns: v.null(),
  handler: async (ctx, args) => {
    const user = await getSignedInUser(ctx);
    if (!Number.isInteger(args.quantity) || args.quantity < 1) {
      throw new Error("Cart quantity is invalid");
    }
    const product = await ctx.db.get(args.productId);
    if (!product) throw new Error("Product not found");
    const workspace = args.workspaceSlug
      ? await findWorkspaceBySlug(ctx, args.workspaceSlug)
      : null;
    if (
      (args.workspaceSlug &&
        (!workspace || workspace.status !== "active" || product.workspaceId !== workspace._id)) ||
      (!workspace && product.workspaceId !== undefined)
    ) {
      throw new Error("Product does not belong to this workspace");
    }
    await ctx.db.insert("userActivity", {
      ...(workspace ? { workspaceId: workspace._id } : {}),
      userId: user._id,
      type: "cart_added",
      productId: product._id,
      productName: product.name,
      productSlug: product.slug,
      productImage: product.images[0] ?? "",
      price: product.price,
      quantity: args.quantity,
      size: args.size,
      color: args.color,
    });
    return null;
  },
});

export const getMyActivity = query({
  args: {
    paginationOpts: paginationOptsValidator,
    workspaceSlug: v.optional(v.string()),
  },
  returns: paginationResultValidator(schema.doc("userActivity")),
  handler: async (ctx, args) => {
    const user = await getSignedInUser(ctx);
    const workspace = args.workspaceSlug
      ? await findWorkspaceBySlug(ctx, args.workspaceSlug)
      : null;
    if (args.workspaceSlug && (!workspace || workspace.status !== "active")) {
      return { page: [], isDone: true, continueCursor: "" };
    }
    return workspace
      ? await ctx.db
          .query("userActivity")
          .withIndex("by_workspace_and_user", (q) =>
            q.eq("workspaceId", workspace._id).eq("userId", user._id),
          )
          .order("desc")
          .paginate(args.paginationOpts)
      : await ctx.db
          .query("userActivity")
          .withIndex("by_workspace_and_user", (q) =>
            q.eq("workspaceId", undefined).eq("userId", user._id),
          )
          .order("desc")
          .paginate(args.paginationOpts);
  },
});
