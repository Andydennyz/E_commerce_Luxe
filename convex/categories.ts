import { mutation, query } from "./_generated/server";
import { v } from "convex/values";
import { isAuthorizedAdminUser } from "./adminAccess";
import { findWorkspaceBySlug, requireWorkspaceStaff } from "./workspaceAccess";
import { enqueueStorefrontSync } from "./storefrontSync";

export const list = query({
  args: { workspaceSlug: v.optional(v.string()) },
  handler: async (ctx, args) => {
    if (args.workspaceSlug) {
      const workspace = await findWorkspaceBySlug(ctx, args.workspaceSlug);
      if (!workspace || workspace.status !== "active") return [];
      return await ctx.db
        .query("categories")
        .withIndex("by_workspace", (q) => q.eq("workspaceId", workspace._id))
        .take(200);
    }
    return await ctx.db
      .query("categories")
      .withIndex("by_workspace", (q) => q.eq("workspaceId", undefined))
      .take(200);
  },
});

export const getFeatured = query({
  args: { workspaceSlug: v.optional(v.string()) },
  handler: async (ctx, args) => {
    if (args.workspaceSlug) {
      const workspace = await findWorkspaceBySlug(ctx, args.workspaceSlug);
      if (!workspace || workspace.status !== "active") return [];
      return await ctx.db
        .query("categories")
        .withIndex("by_workspace_and_featured", (q) =>
          q.eq("workspaceId", workspace._id).eq("featured", true),
        )
        .take(100);
    }
    return await ctx.db
      .query("categories")
      .withIndex("by_workspace_and_featured", (q) =>
        q.eq("workspaceId", undefined).eq("featured", true),
      )
      .take(100);
  },
});

export const update = mutation({
  args: {
    id: v.id("categories"),
    name: v.optional(v.string()),
    slug: v.optional(v.string()),
    description: v.optional(v.union(v.string(), v.null())),
    image: v.optional(v.string()),
    images: v.optional(v.array(v.string())),
    featured: v.optional(v.boolean()),
    workspaceSlug: v.optional(v.string()),
  },
  returns: v.null(),
  handler: async (ctx, args) => {
    const identity = await ctx.auth.getUserIdentity();
    if (!identity) throw new Error("Unauthorized");
    if (args.workspaceSlug) {
      const { workspace } = await requireWorkspaceStaff(ctx, args.workspaceSlug);
      const category = await ctx.db.get(args.id);
      if (category?.workspaceId !== workspace._id) {
        throw new Error("Category does not belong to this workspace");
      }
      if (args.slug) {
        const duplicate = await ctx.db
          .query("categories")
          .withIndex("by_workspace_and_slug", (q) =>
            q.eq("workspaceId", workspace._id).eq("slug", args.slug!),
          )
          .first();
        if (duplicate && duplicate._id !== args.id) {
          throw new Error("A category with this slug already exists");
        }
      }
      const { id, images, description, workspaceSlug: _workspaceSlug, ...fields } = args;
      await ctx.db.patch(id, {
        ...fields,
        ...(description !== undefined ? { description: description || undefined } : {}),
        ...(images !== undefined ? { images, image: images[0] || undefined } : {}),
      });
      await enqueueStorefrontSync(
        ctx,
        "category",
        id,
        "upsert",
        workspace._id,
      );
      return null;
    }
    const user = await ctx.db
      .query("users")
      .withIndex("by_token", (q) =>
        q.eq("tokenIdentifier", identity.tokenIdentifier),
      )
      .unique();
    if (!isAuthorizedAdminUser(user, identity.email))
      throw new Error("Forbidden");
    const { id, images, description, ...fields } = args;
    const category = await ctx.db.get(id);
    if (category?.workspaceId !== undefined) {
      throw new Error("Category does not belong to PD STORES");
    }
    if (fields.slug) {
      const existingCategory = await ctx.db
        .query("categories")
        .withIndex("by_workspace_and_slug", (q) =>
          q.eq("workspaceId", undefined).eq("slug", fields.slug!),
        )
        .first();
      if (existingCategory && existingCategory._id !== id) {
        throw new Error("A category with this slug already exists");
      }
    }
    await ctx.db.patch(id, {
      ...fields,
      ...(description !== undefined
        ? { description: description || undefined }
        : {}),
      ...(images !== undefined
        ? { images, image: images[0] || undefined }
        : {}),
    });
    await enqueueStorefrontSync(ctx, "category", id, "upsert", null);
    return null;
  },
});

export const remove = mutation({
  args: { id: v.id("categories"), workspaceSlug: v.optional(v.string()) },
  handler: async (ctx, args) => {
    const identity = await ctx.auth.getUserIdentity();
    if (!identity) throw new Error("Unauthorized");
    if (args.workspaceSlug) {
      const { workspace } = await requireWorkspaceStaff(ctx, args.workspaceSlug);
      const category = await ctx.db.get(args.id);
      if (category?.workspaceId !== workspace._id) {
        throw new Error("Category does not belong to this workspace");
      }
      await ctx.db.delete(args.id);
      await enqueueStorefrontSync(
        ctx,
        "category",
        args.id,
        "delete",
        workspace._id,
      );
      return;
    }
    const user = await ctx.db
      .query("users")
      .withIndex("by_token", (q) =>
        q.eq("tokenIdentifier", identity.tokenIdentifier),
      )
      .unique();
    if (!isAuthorizedAdminUser(user, identity.email))
      throw new Error("Forbidden");
    const category = await ctx.db.get(args.id);
    if (category?.workspaceId !== undefined) {
      throw new Error("Category does not belong to PD STORES");
    }
    await ctx.db.delete(args.id);
    await enqueueStorefrontSync(ctx, "category", args.id, "delete", null);
  },
});

export const create = mutation({
  args: {
    name: v.string(),
    slug: v.string(),
    description: v.optional(v.string()),
    image: v.optional(v.string()),
    images: v.optional(v.array(v.string())),
    featured: v.boolean(),
    workspaceSlug: v.optional(v.string()),
  },
  returns: v.id("categories"),
  handler: async (ctx, args) => {
    const identity = await ctx.auth.getUserIdentity();
    if (!identity) throw new Error("Unauthorized");
    if (args.workspaceSlug) {
      const { workspace } = await requireWorkspaceStaff(ctx, args.workspaceSlug);
      const duplicate = await ctx.db
        .query("categories")
        .withIndex("by_workspace_and_slug", (q) =>
          q.eq("workspaceId", workspace._id).eq("slug", args.slug),
        )
        .first();
      if (duplicate) throw new Error("A category with this slug already exists");
      const { workspaceSlug: _workspaceSlug, ...fields } = args;
      const categoryId = await ctx.db.insert("categories", {
        ...fields,
        workspaceId: workspace._id,
        image: args.images?.[0] || args.image,
      });
      await enqueueStorefrontSync(
        ctx,
        "category",
        categoryId,
        "upsert",
        workspace._id,
      );
      return categoryId;
    }
    const user = await ctx.db
      .query("users")
      .withIndex("by_token", (q) =>
        q.eq("tokenIdentifier", identity.tokenIdentifier),
      )
      .unique();
    if (!isAuthorizedAdminUser(user, identity.email))
      throw new Error("Forbidden");
    const existingCategory = await ctx.db
      .query("categories")
      .withIndex("by_workspace_and_slug", (q) =>
        q.eq("workspaceId", undefined).eq("slug", args.slug),
      )
      .first();
    if (existingCategory) {
      throw new Error("A category with this slug already exists");
    }
    const { workspaceSlug: _workspaceSlug, ...fields } = args;
    const categoryId = await ctx.db.insert("categories", {
      ...fields,
      image: args.images?.[0] || args.image,
    });
    await enqueueStorefrontSync(ctx, "category", categoryId, "upsert", null);
    return categoryId;
  },
});
