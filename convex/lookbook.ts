import { ConvexError, v } from "convex/values";
import { mutation, query } from "./_generated/server";
import type { MutationCtx } from "./_generated/server";
import { isAuthorizedAdminUser } from "./adminAccess";
import {
  findWorkspaceBySlug,
  requireWorkspaceStaff,
  requireWorkspaceStaffQuery,
} from "./workspaceAccess";

async function requireAdmin(ctx: MutationCtx, workspaceSlug?: string) {
  if (workspaceSlug) {
    return (await requireWorkspaceStaff(ctx, workspaceSlug)).workspace._id;
  }
  const identity = await ctx.auth.getUserIdentity();
  if (!identity) throw new ConvexError({ code: "UNAUTHENTICATED", message: "Not authenticated" });
  const user = await ctx.db
    .query("users")
    .withIndex("by_token", (q) => q.eq("tokenIdentifier", identity.tokenIdentifier))
    .unique();
  if (!isAuthorizedAdminUser(user, identity.email)) throw new ConvexError({ code: "FORBIDDEN", message: "Admin only" });
  return undefined;
}

export const listAll = query({
  args: { workspaceSlug: v.optional(v.string()) },
  handler: async (ctx, args) => {
    if (args.workspaceSlug) {
      const { workspace } = await requireWorkspaceStaffQuery(ctx, args.workspaceSlug);
      return await ctx.db
        .query("lookbookVideos")
        .withIndex("by_workspace", (q) => q.eq("workspaceId", workspace._id))
        .take(100);
    }
    const identity = await ctx.auth.getUserIdentity();
    if (!identity) return [];
    const user = await ctx.db
      .query("users")
      .withIndex("by_token", (q) => q.eq("tokenIdentifier", identity.tokenIdentifier))
      .unique();
    if (!isAuthorizedAdminUser(user, identity.email)) return [];
    return await ctx.db
      .query("lookbookVideos")
      .withIndex("by_workspace", (q) => q.eq("workspaceId", undefined))
      .order("asc")
      .take(100);
  },
});

export const listActive = query({
  args: { workspaceSlug: v.optional(v.string()) },
  handler: async (ctx, args) => {
    if (args.workspaceSlug) {
      const workspace = await findWorkspaceBySlug(ctx, args.workspaceSlug);
      if (!workspace || workspace.status !== "active") return [];
      return await ctx.db
        .query("lookbookVideos")
        .withIndex("by_workspace_and_active", (q) =>
          q.eq("workspaceId", workspace._id).eq("active", true),
        )
        .order("asc")
        .take(100);
    }
    return await ctx.db
      .query("lookbookVideos")
      .withIndex("by_workspace_and_active", (q) =>
        q.eq("workspaceId", undefined).eq("active", true),
      )
      .order("asc")
      .take(100);
  },
});

export const addVideo = mutation({
  args: {
    title: v.string(),
    description: v.optional(v.string()),
    storageId: v.id("_storage"),
    url: v.string(),
    productIds: v.array(v.id("products")),
    workspaceSlug: v.optional(v.string()),
  },
  handler: async (ctx, args) => {
    const workspaceId = await requireAdmin(ctx, args.workspaceSlug);
    if (workspaceId) {
      const products = await Promise.all(args.productIds.map((id) => ctx.db.get(id)));
      if (products.some((product) => product?.workspaceId !== workspaceId)) {
        throw new Error("Lookbook products must belong to this workspace");
      }
    }
    // Determine next order value
    const all = workspaceId
      ? await ctx.db
          .query("lookbookVideos")
          .withIndex("by_workspace", (q) => q.eq("workspaceId", workspaceId))
          .order("desc")
          .take(1)
      : await ctx.db.query("lookbookVideos").order("desc").take(1);
    const order = all.length > 0 ? all[0].order + 1 : 0;
    const { workspaceSlug: _workspaceSlug, ...fields } = args;
    return await ctx.db.insert("lookbookVideos", {
      ...fields,
      ...(workspaceId ? { workspaceId } : {}),
      active: true,
      order,
    });
  },
});

export const updateVideo = mutation({
  args: {
    id: v.id("lookbookVideos"),
    title: v.string(),
    description: v.optional(v.string()),
    productIds: v.array(v.id("products")),
    active: v.boolean(),
    workspaceSlug: v.optional(v.string()),
  },
  handler: async (ctx, args) => {
    const workspaceId = await requireAdmin(ctx, args.workspaceSlug);
    const video = await ctx.db.get(args.id);
    if (video?.workspaceId !== workspaceId) {
      throw new Error("Video does not belong to this workspace");
    }
    if (workspaceId) {
      const products = await Promise.all(args.productIds.map((id) => ctx.db.get(id)));
      if (products.some((product) => product?.workspaceId !== workspaceId)) {
        throw new Error("Lookbook products must belong to this workspace");
      }
    }
    const { id, workspaceSlug: _workspaceSlug, ...fields } = args;
    await ctx.db.patch(id, fields);
  },
});

export const toggleActive = mutation({
  args: {
    id: v.id("lookbookVideos"),
    active: v.boolean(),
    workspaceSlug: v.optional(v.string()),
  },
  handler: async (ctx, args) => {
    const workspaceId = await requireAdmin(ctx, args.workspaceSlug);
    const video = await ctx.db.get(args.id);
    if (video?.workspaceId !== workspaceId) {
      throw new Error("Video does not belong to this workspace");
    }
    await ctx.db.patch(args.id, { active: args.active });
  },
});

export const deleteVideo = mutation({
  args: { id: v.id("lookbookVideos"), workspaceSlug: v.optional(v.string()) },
  handler: async (ctx, args) => {
    const workspaceId = await requireAdmin(ctx, args.workspaceSlug);
    const video = await ctx.db.get(args.id);
    if (!video) throw new ConvexError({ code: "NOT_FOUND", message: "Video not found" });
    if (video.workspaceId !== workspaceId) {
      throw new ConvexError({ code: "FORBIDDEN", message: "Video does not belong to this workspace" });
    }
    // Delete from Convex storage
    await ctx.storage.delete(video.storageId);
    await ctx.db.delete(args.id);
  },
});

export const reorder = mutation({
  args: {
    ids: v.array(v.id("lookbookVideos")),
    workspaceSlug: v.optional(v.string()),
  },
  handler: async (ctx, args) => {
    const workspaceId = await requireAdmin(ctx, args.workspaceSlug);
    for (let i = 0; i < args.ids.length; i++) {
      const video = await ctx.db.get(args.ids[i]);
      if (!video || video.workspaceId !== workspaceId) {
        throw new Error("A video does not belong to this workspace");
      }
      await ctx.db.patch(args.ids[i], { order: i });
    }
  },
});
