import { v } from "convex/values";
import { internal } from "./_generated/api";
import { internalMutation, mutation, query } from "./_generated/server";
import type { MutationCtx, QueryCtx } from "./_generated/server";
import { isPlatformAdminUser } from "./adminAccess";

const clientErrorSource = v.union(
  v.literal("window_error"),
  v.literal("unhandled_rejection"),
  v.literal("react_error"),
  v.literal("user_report"),
);
const automaticClientErrorSource = v.union(
  v.literal("window_error"),
  v.literal("unhandled_rejection"),
  v.literal("react_error"),
);
const submissionResult = v.union(v.literal("sent"), v.literal("rate_limited"));

function validateClientId(clientId: string) {
  const normalized = clientId.trim();
  if (normalized.length < 16 || normalized.length > 80) {
    throw new Error("Invalid client report identifier");
  }
  return normalized;
}

async function getReporterUser(ctx: MutationCtx, tokenIdentifier?: string) {
  if (!tokenIdentifier) return null;
  return await ctx.db
    .query("users")
    .withIndex("by_token", (q) => q.eq("tokenIdentifier", tokenIdentifier))
    .unique();
}

async function getPlatformAdmin(ctx: MutationCtx | QueryCtx) {
  const identity = await ctx.auth.getUserIdentity();
  if (!identity) return null;
  const user = await ctx.db
    .query("users")
    .withIndex("by_token", (q) =>
      q.eq("tokenIdentifier", identity.tokenIdentifier),
    )
    .unique();
  return isPlatformAdminUser(user, identity.email) ? user : null;
}

export const reportClientError = mutation({
  args: {
    source: automaticClientErrorSource,
    message: v.string(),
    stack: v.optional(v.string()),
    route: v.string(),
    userAgent: v.optional(v.string()),
    clientId: v.string(),
  },
  returns: submissionResult,
  handler: async (ctx, args) => {
    const identity = await ctx.auth.getUserIdentity();
    const user = await getReporterUser(ctx, identity?.tokenIdentifier);
    const clientId = validateClientId(args.clientId);

    const now = Date.now();
    const recentErrors = user
      ? await ctx.db
          .query("platformClientErrors")
          .withIndex("by_user_and_created_at", (q) =>
            q.eq("actorUserId", user._id).gte("createdAt", now - 60_000),
          )
          .take(20)
      : await ctx.db
          .query("platformClientErrors")
          .withIndex("by_client_id_and_created_at", (q) =>
            q.eq("clientId", clientId).gte("createdAt", now - 60_000),
          )
          .take(20);
    if (recentErrors.length >= 20) return "rate_limited";

    await ctx.db.insert("platformClientErrors", {
      source: args.source,
      message: args.message.trim().slice(0, 1000) || "Unspecified client error",
      ...(args.stack ? { stack: args.stack.slice(0, 5000) } : {}),
      route: args.route.split("?")[0].slice(0, 300),
      ...(args.userAgent ? { userAgent: args.userAgent.slice(0, 500) } : {}),
      ...(user ? { actorUserId: user._id } : {}),
      ...(identity?.email ? { actorEmail: identity.email.slice(0, 254) } : {}),
      clientId,
      createdAt: now,
      status: "open",
    });
    return "sent";
  },
});

export const submitClientProblemReport = mutation({
  args: {
    message: v.string(),
    contactEmail: v.optional(v.string()),
    route: v.string(),
    userAgent: v.optional(v.string()),
    clientId: v.string(),
  },
  returns: submissionResult,
  handler: async (ctx, args) => {
    const message = args.message.trim();
    if (message.length < 5 || message.length > 2000) {
      throw new Error("Describe the problem in 5 to 2,000 characters");
    }

    const contactEmail = args.contactEmail?.trim().toLowerCase();
    if (
      contactEmail &&
      (contactEmail.length > 254 ||
        !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(contactEmail))
    ) {
      throw new Error("Enter a valid contact email address");
    }

    const clientId = validateClientId(args.clientId);
    const identity = await ctx.auth.getUserIdentity();
    const user = await getReporterUser(ctx, identity?.tokenIdentifier);
    const now = Date.now();
    const recentReports = await ctx.db
      .query("platformClientErrors")
      .withIndex("by_client_id_and_source_and_created_at", (q) =>
        q
          .eq("clientId", clientId)
          .eq("source", "user_report")
          .gte("createdAt", now - 60 * 60 * 1000),
      )
      .take(5);
    if (recentReports.length >= 5) return "rate_limited";

    const actorEmail = (contactEmail ?? identity?.email)?.slice(0, 254);
    await ctx.db.insert("platformClientErrors", {
      source: "user_report",
      message,
      route: args.route.split("?")[0].slice(0, 300),
      ...(args.userAgent ? { userAgent: args.userAgent.slice(0, 500) } : {}),
      ...(user ? { actorUserId: user._id } : {}),
      ...(actorEmail ? { actorEmail } : {}),
      clientId,
      createdAt: now,
      status: "open",
    });
    return "sent";
  },
});

export const listRecentClientErrors = query({
  args: {},
  returns: v.array(
    v.object({
      _id: v.id("platformClientErrors"),
      source: clientErrorSource,
      message: v.string(),
      stack: v.union(v.string(), v.null()),
      route: v.string(),
      userAgent: v.union(v.string(), v.null()),
      actorEmail: v.union(v.string(), v.null()),
      createdAt: v.number(),
      status: v.union(v.literal("open"), v.literal("resolved")),
      resolvedAt: v.union(v.number(), v.null()),
    }),
  ),
  handler: async (ctx) => {
    if (!(await getPlatformAdmin(ctx))) return [];
    const logs = await ctx.db
      .query("platformClientErrors")
      .withIndex("by_created_at")
      .order("desc")
      .take(100);
    return logs.map((log) => ({
      _id: log._id,
      source: log.source,
      message: log.message,
      stack: log.stack ?? null,
      route: log.route,
      userAgent: log.userAgent ?? null,
      actorEmail: log.actorEmail ?? null,
      createdAt: log.createdAt,
      status: log.status,
      resolvedAt: log.resolvedAt ?? null,
    }));
  },
});

export const resolveClientError = mutation({
  args: { errorId: v.id("platformClientErrors") },
  returns: v.null(),
  handler: async (ctx, args) => {
    const admin = await getPlatformAdmin(ctx);
    if (!admin) throw new Error("Only platform admins can resolve diagnostics");
    const log = await ctx.db.get(args.errorId);
    if (!log) throw new Error("Diagnostic log not found");
    if (log.status === "resolved") return null;
    await ctx.db.patch(log._id, {
      status: "resolved",
      resolvedAt: Date.now(),
      resolvedBy: admin._id,
    });
    return null;
  },
});

export const cleanupOldClientErrors = internalMutation({
  args: {},
  returns: v.null(),
  handler: async (ctx) => {
    await ctx.scheduler.runAfter(
      0,
      internal.platformDiagnostics.cleanupOldClientErrorsBatch,
      { cutoff: Date.now() - 30 * 24 * 60 * 60 * 1000 },
    );
    return null;
  },
});

export const cleanupOldClientErrorsBatch = internalMutation({
  args: { cutoff: v.number() },
  returns: v.null(),
  handler: async (ctx, args) => {
    const logs = await ctx.db
      .query("platformClientErrors")
      .withIndex("by_created_at", (q) => q.lt("createdAt", args.cutoff))
      .take(100);
    for (const log of logs) {
      await ctx.db.delete(log._id);
    }
    if (logs.length === 100) {
      await ctx.scheduler.runAfter(
        0,
        internal.platformDiagnostics.cleanupOldClientErrorsBatch,
        args,
      );
    }
    return null;
  },
});
