import {
  mutation,
  query,
  type MutationCtx,
  type QueryCtx,
} from "./_generated/server";
import { v } from "convex/values";
import type { Id } from "./_generated/dataModel";
import schema from "./schema";
import { isAuthorizedAdminUser } from "./adminAccess";
import {
  findWorkspaceBySlug,
  requireWorkspaceAdmin,
  requireWorkspaceAdminQuery,
} from "./workspaceAccess";

const messageValidator = schema.doc("messages");
const userValidator = schema.doc("users");

type MessageCtx = QueryCtx | MutationCtx;

async function requirePlatformAdmin(ctx: MessageCtx) {
  const identity = await ctx.auth.getUserIdentity();
  if (!identity) throw new Error("Unauthorized");
  const user = await ctx.db
    .query("users")
    .withIndex("by_token", (q) =>
      q.eq("tokenIdentifier", identity.tokenIdentifier),
    )
    .unique();
  if (!isAuthorizedAdminUser(user, identity.email)) {
    throw new Error("Forbidden");
  }
  return user;
}

async function requireCurrentUser(ctx: MessageCtx) {
  const identity = await ctx.auth.getUserIdentity();
  if (!identity) throw new Error("Unauthorized");
  const user = await ctx.db
    .query("users")
    .withIndex("by_token", (q) =>
      q.eq("tokenIdentifier", identity.tokenIdentifier),
    )
    .unique();
  if (!user) throw new Error("User profile not found");
  return user;
}

async function resolveWorkspace(
  ctx: MessageCtx,
  workspaceSlug?: string,
) {
  if (!workspaceSlug) return null;
  const workspace = await findWorkspaceBySlug(ctx, workspaceSlug);
  if (!workspace || workspace.status !== "active") {
    throw new Error("Workspace is unavailable");
  }
  return workspace;
}

export const listMyMessages = query({
  args: { workspaceSlug: v.optional(v.string()) },
  returns: v.array(messageValidator),
  handler: async (ctx, args) => {
    const user = await requireCurrentUser(ctx);
    const workspace = await resolveWorkspace(ctx, args.workspaceSlug);
    return await ctx.db
      .query("messages")
      .withIndex("by_workspace_and_user", (q) =>
        q
          .eq("workspaceId", workspace?._id)
          .eq("userId", user._id),
      )
      .order("asc")
      .take(500);
  },
});

export const sendMyMessage = mutation({
  args: {
    text: v.string(),
    workspaceSlug: v.optional(v.string()),
  },
  returns: v.null(),
  handler: async (ctx, args) => {
    const user = await requireCurrentUser(ctx);
    const workspace = await resolveWorkspace(ctx, args.workspaceSlug);
    const text = args.text.trim();
    if (!text || text.length > 2000) {
      throw new Error("Message must be between 1 and 2000 characters");
    }
    await ctx.db.insert("messages", {
      ...(workspace ? { workspaceId: workspace._id } : {}),
      userId: user._id,
      sender: "client",
      text,
    });
    return null;
  },
});

export const markMyMessagesRead = mutation({
  args: { workspaceSlug: v.optional(v.string()) },
  returns: v.null(),
  handler: async (ctx, args) => {
    const user = await requireCurrentUser(ctx);
    const workspace = await resolveWorkspace(ctx, args.workspaceSlug);
    const messages = await ctx.db
      .query("messages")
      .withIndex("by_workspace_and_user", (q) =>
        q
          .eq("workspaceId", workspace?._id)
          .eq("userId", user._id),
      )
      .take(500);
    const now = Date.now();
    await Promise.all(
      messages
        .filter(
          (message) =>
            message.sender === "admin" && message.readByClientAt === undefined,
        )
        .map((message) =>
          ctx.db.patch(message._id, { readByClientAt: now }),
        ),
    );
    return null;
  },
});

export const getMyUnreadCount = query({
  args: { workspaceSlug: v.optional(v.string()) },
  returns: v.number(),
  handler: async (ctx, args) => {
    const user = await requireCurrentUser(ctx);
    const workspace = await resolveWorkspace(ctx, args.workspaceSlug);
    const messages = await ctx.db
      .query("messages")
      .withIndex("by_workspace_and_user", (q) =>
        q
          .eq("workspaceId", workspace?._id)
          .eq("userId", user._id),
      )
      .take(500);
    return messages.filter(
      (message) =>
        message.sender === "admin" && message.readByClientAt === undefined,
    ).length;
  },
});

export const listAdminConversations = query({
  args: { workspaceSlug: v.optional(v.string()) },
  returns: v.array(
    v.object({
      user: userValidator,
      latestMessage: v.union(v.null(), messageValidator),
      unreadCount: v.number(),
    }),
  ),
  handler: async (ctx, args) => {
    let workspaceId: Id<"workspaces"> | undefined;
    if (args.workspaceSlug) {
      const { workspace } = await requireWorkspaceAdminQuery(
        ctx,
        args.workspaceSlug,
      );
      workspaceId = workspace._id;
    } else {
      await requirePlatformAdmin(ctx);
    }

    const users = await ctx.db
      .query("users")
      .withIndex("by_role", (q) => q.eq("role", "user"))
      .take(500);

    return await Promise.all(
      users.map(async (user) => {
        const messages = await ctx.db
          .query("messages")
          .withIndex("by_workspace_and_user", (q) =>
            q.eq("workspaceId", workspaceId).eq("userId", user._id),
          )
          .order("desc")
          .take(500);
        return {
          user,
          latestMessage: messages[0] ?? null,
          unreadCount: messages.filter(
            (message) =>
              message.sender === "client" &&
              message.readByAdminAt === undefined,
          ).length,
        };
      }),
    );
  },
});

export const listConversationMessages = query({
  args: {
    userId: v.id("users"),
    workspaceSlug: v.optional(v.string()),
  },
  returns: v.array(messageValidator),
  handler: async (ctx, args) => {
    let workspaceId: Id<"workspaces"> | undefined;
    if (args.workspaceSlug) {
      const { workspace } = await requireWorkspaceAdminQuery(
        ctx,
        args.workspaceSlug,
      );
      workspaceId = workspace._id;
    } else {
      await requirePlatformAdmin(ctx);
    }
    return await ctx.db
      .query("messages")
      .withIndex("by_workspace_and_user", (q) =>
        q.eq("workspaceId", workspaceId).eq("userId", args.userId),
      )
      .order("asc")
      .take(500);
  },
});

export const sendAdminMessage = mutation({
  args: {
    userId: v.id("users"),
    text: v.string(),
    workspaceSlug: v.optional(v.string()),
  },
  returns: v.null(),
  handler: async (ctx, args) => {
    let workspaceId: Id<"workspaces"> | undefined;
    if (args.workspaceSlug) {
      const { workspace } = await requireWorkspaceAdmin(
        ctx,
        args.workspaceSlug,
      );
      workspaceId = workspace._id;
    } else {
      await requirePlatformAdmin(ctx);
    }
    const text = args.text.trim();
    if (!text || text.length > 2000) {
      throw new Error("Message must be between 1 and 2000 characters");
    }
    const target = await ctx.db.get(args.userId);
    if (!target || target.role !== "user") {
      throw new Error("Customer not found");
    }
    await ctx.db.insert("messages", {
      ...(workspaceId ? { workspaceId } : {}),
      userId: args.userId,
      sender: "admin",
      text,
    });
    return null;
  },
});

export const markConversationRead = mutation({
  args: {
    userId: v.id("users"),
    workspaceSlug: v.optional(v.string()),
  },
  returns: v.null(),
  handler: async (ctx, args) => {
    let workspaceId: Id<"workspaces"> | undefined;
    if (args.workspaceSlug) {
      const { workspace } = await requireWorkspaceAdmin(
        ctx,
        args.workspaceSlug,
      );
      workspaceId = workspace._id;
    } else {
      await requirePlatformAdmin(ctx);
    }
    const messages = await ctx.db
      .query("messages")
      .withIndex("by_workspace_and_user", (q) =>
        q.eq("workspaceId", workspaceId).eq("userId", args.userId),
      )
      .take(500);
    const now = Date.now();
    await Promise.all(
      messages
        .filter(
          (message) =>
            message.sender === "client" &&
            message.readByAdminAt === undefined,
        )
        .map((message) =>
          ctx.db.patch(message._id, { readByAdminAt: now }),
        ),
    );
    return null;
  },
});

export const getAdminUnreadCount = query({
  args: { workspaceSlug: v.optional(v.string()) },
  returns: v.number(),
  handler: async (ctx, args) => {
    let workspaceId: Id<"workspaces"> | undefined;
    if (args.workspaceSlug) {
      const { workspace } = await requireWorkspaceAdminQuery(
        ctx,
        args.workspaceSlug,
      );
      workspaceId = workspace._id;
    } else {
      await requirePlatformAdmin(ctx);
    }
    const users = await ctx.db
      .query("users")
      .withIndex("by_role", (q) => q.eq("role", "user"))
      .take(500);
    let unreadCount = 0;
    for (const user of users) {
      const messages = await ctx.db
        .query("messages")
        .withIndex("by_workspace_and_user", (q) =>
          q.eq("workspaceId", workspaceId).eq("userId", user._id),
        )
        .take(500);
      unreadCount += messages.filter(
        (message) =>
          message.sender === "client" &&
          message.readByAdminAt === undefined,
      ).length;
    }
    return unreadCount;
  },
});
