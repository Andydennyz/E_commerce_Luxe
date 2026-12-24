import { mutation, query } from "./_generated/server";
import type { MutationCtx } from "./_generated/server";
import type { Id } from "./_generated/dataModel";
import { v } from "convex/values";
import {
  isAuthorizedAdminEmail,
  isAuthorizedAdminUser,
} from "./adminAccess";
import { ensureDefaultWorkspaceAdmin as ensureDefaultWorkspaceAdminMembership } from "./workspaceAccess";

async function claimWorkspacesForEmail(
  ctx: MutationCtx,
  userId: Id<"users">,
  email?: string,
) {
  if (!email) return;
  const normalizedEmail = email.trim().toLowerCase();
  const workspaces = await ctx.db
    .query("workspaces")
    .withIndex("by_owner_email", (q) =>
      q.eq("ownerEmail", normalizedEmail),
    )
    .take(50);
  for (const workspace of workspaces) {
    if (workspace.createdBy && workspace.createdBy !== userId) continue;
    if (!workspace.createdBy) {
      await ctx.db.patch(workspace._id, { createdBy: userId });
    }
    const membership = await ctx.db
      .query("workspaceMemberships")
      .withIndex("by_user_and_workspace", (q) =>
        q.eq("userId", userId).eq("workspaceId", workspace._id),
      )
      .unique();
    if (!membership) {
      await ctx.db.insert("workspaceMemberships", {
        workspaceId: workspace._id,
        userId,
        role: "admin",
      });
    } else if (membership.role !== "admin") {
      await ctx.db.patch(membership._id, { role: "admin" });
    }
  }
}

async function ensureDefaultWorkspaceAdmin(
  ctx: MutationCtx,
  userId: Id<"users">,
  email?: string,
) {
  if (!isAuthorizedAdminEmail(email)) return;
  const workspace = await ctx.db
    .query("workspaces")
    .withIndex("by_slug", (q) => q.eq("slug", "pd-stores"))
    .unique();
  if (!workspace || workspace.status !== "active") return;
  await ensureDefaultWorkspaceAdminMembership(ctx, workspace._id, {
    _id: userId,
    email,
  });
}

export const updateCurrentUser = mutation({
  args: {},
  handler: async (ctx) => {
    const identity = await ctx.auth.getUserIdentity();
    if (!identity) return null;

    const isAdminEmail = isAuthorizedAdminEmail(identity.email);

    const existing = await ctx.db
      .query("users")
      .withIndex("by_token", (q) => q.eq("tokenIdentifier", identity.tokenIdentifier))
      .unique();

    if (existing) {
      await ctx.db.patch(existing._id, {
        name: identity.name,
        email: identity.email,
        avatar: identity.profileUrl,
        role: isAdminEmail ? "admin" : "user",
      });
      await claimWorkspacesForEmail(ctx, existing._id, identity.email);
      await ensureDefaultWorkspaceAdmin(ctx, existing._id, identity.email);
      return existing._id;
    }

    const userId = await ctx.db.insert("users", {
      tokenIdentifier: identity.tokenIdentifier,
      name: identity.name,
      email: identity.email,
      avatar: identity.profileUrl,
      role: isAdminEmail ? "admin" : "user",
    });
    await claimWorkspacesForEmail(ctx, userId, identity.email);
    await ensureDefaultWorkspaceAdmin(ctx, userId, identity.email);
    return userId;
  },
});

export const getCurrentUser = query({
  args: {},
  handler: async (ctx) => {
    const identity = await ctx.auth.getUserIdentity();
    if (!identity) return null;
    const user = await ctx.db
      .query("users")
      .withIndex("by_token", (q) => q.eq("tokenIdentifier", identity.tokenIdentifier))
      .unique();
    if (!user) return null;
    return {
      ...user,
      role: isAuthorizedAdminUser(user, identity.email) ? "admin" as const : "user" as const,
    };
  },
});

export const updateProfile = mutation({
  args: {
    name: v.optional(v.string()),
    phone: v.optional(v.string()),
  },
  handler: async (ctx, args) => {
    const identity = await ctx.auth.getUserIdentity();
    if (!identity) throw new Error("Not authenticated");
    const user = await ctx.db
      .query("users")
      .withIndex("by_token", (q) => q.eq("tokenIdentifier", identity.tokenIdentifier))
      .unique();
    if (!user) throw new Error("User not found");
    await ctx.db.patch(user._id, {
      ...(args.name !== undefined && { name: args.name }),
      ...(args.phone !== undefined && { phone: args.phone }),
    });
  },
});

export const getAllUsers = query({
  args: {},
  handler: async (ctx) => {
    const identity = await ctx.auth.getUserIdentity();
    if (!identity) return [];
    const me = await ctx.db
      .query("users")
      .withIndex("by_token", (q) => q.eq("tokenIdentifier", identity.tokenIdentifier))
      .unique();
    if (!isAuthorizedAdminUser(me, identity.email)) return [];
    return await ctx.db.query("users").collect().then((users) =>
      users.map((user) => ({
        ...user,
        role: isAuthorizedAdminEmail(user.email) ? user.role : "user" as const,
        canBeAdmin: isAuthorizedAdminEmail(user.email),
      })),
    );
  },
});

export const updateUserRole = mutation({
  args: {
    userId: v.id("users"),
    role: v.union(v.literal("admin"), v.literal("user")),
  },
  handler: async (ctx, args) => {
    const identity = await ctx.auth.getUserIdentity();
    if (!identity) throw new Error("Unauthorized");
    const me = await ctx.db
      .query("users")
      .withIndex("by_token", (q) => q.eq("tokenIdentifier", identity.tokenIdentifier))
      .unique();
    if (!isAuthorizedAdminUser(me, identity.email)) throw new Error("Forbidden");
    const target = await ctx.db.get(args.userId);
    if (!target) throw new Error("User not found");
    if (args.role === "admin" && !isAuthorizedAdminEmail(target.email)) {
      throw new Error("Only approved email addresses can be admins");
    }
    await ctx.db.patch(target._id, { role: args.role });
  },
});
