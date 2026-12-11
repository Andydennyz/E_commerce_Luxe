import { mutation } from "./_generated/server";
import { v } from "convex/values";
import { isAuthorizedAdminUser } from "./adminAccess";
import { requireWorkspaceStaff } from "./workspaceAccess";
import type { MutationCtx } from "./_generated/server";

async function requireAdmin(ctx: MutationCtx, workspaceSlug?: string) {
  if (workspaceSlug) {
    await requireWorkspaceStaff(ctx, workspaceSlug);
    return;
  }
  const identity = await ctx.auth.getUserIdentity();
  if (!identity) throw new Error("Unauthorized");
  const user = await ctx.db
    .query("users")
    .withIndex("by_token", (q) => q.eq("tokenIdentifier", identity.tokenIdentifier))
    .unique();
  if (!isAuthorizedAdminUser(user, identity.email)) throw new Error("Forbidden");
}

// Generate a signed upload URL for Convex File Storage
export const generateUploadUrl = mutation({
  args: { workspaceSlug: v.optional(v.string()) },
  handler: async (ctx, args) => {
    await requireAdmin(ctx, args.workspaceSlug);
    return await ctx.storage.generateUploadUrl();
  },
});

// Generate a signed upload URL specifically for video uploads (admin only)
export const generateVideoUploadUrl = mutation({
  args: { workspaceSlug: v.optional(v.string()) },
  handler: async (ctx, args) => {
    await requireAdmin(ctx, args.workspaceSlug);
    return await ctx.storage.generateUploadUrl();
  },
});

// Resolve a storage ID to a permanent serving URL
export const getStorageUrl = mutation({
  args: { storageId: v.id("_storage"), workspaceSlug: v.optional(v.string()) },
  handler: async (ctx, args) => {
    await requireAdmin(ctx, args.workspaceSlug);
    return await ctx.storage.getUrl(args.storageId);
  },
});

// Delete a file from storage (admin only)
export const deleteStorageFile = mutation({
  args: { storageId: v.id("_storage"), workspaceSlug: v.optional(v.string()) },
  handler: async (ctx, args) => {
    await requireAdmin(ctx, args.workspaceSlug);
    await ctx.storage.delete(args.storageId);
  },
});
