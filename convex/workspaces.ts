import { v } from "convex/values";
import { internalMutation, mutation, query } from "./_generated/server";
import { internal } from "./_generated/api";
import type { MutationCtx, QueryCtx } from "./_generated/server";
import type { Doc, Id } from "./_generated/dataModel";
import {
  ADMIN_EMAILS,
  isAuthorizedAdminUser,
  isPlatformAdminUser,
} from "./adminAccess";
import {
  ensureDefaultWorkspaceAdmin,
  requireWorkspaceAdmin,
  requireWorkspaceAdminQuery,
} from "./workspaceAccess";
import { enqueueStorefrontSync } from "./storefrontSync";

const workspaceStatus = v.union(
  v.literal("pending"),
  v.literal("active"),
  v.literal("rejected"),
  v.literal("suspended"),
  v.literal("archived"),
);

const WORKSPACE_TABLES = [
  "workspaceMemberships",
  "workspaceInvitations",
  "workspaceAuditLog",
  "categories",
  "products",
  "reviews",
  "wishlist",
  "userActivity",
  "coupons",
  "referralCodes",
  "orders",
  "referralRedemptions",
  "orderItems",
  "cartItems",
  "lookbookVideos",
  "aboutContent",
  "aboutTeamMembers",
  "aboutTeamState",
  "aboutSocialLinks",
  "messages",
] as const;

const WORKSPACE_DELETE_BATCH_SIZE = 8;

type WorkspaceTable = (typeof WORKSPACE_TABLES)[number];

function isWorkspaceTable(value: string): value is WorkspaceTable {
  return (WORKSPACE_TABLES as readonly string[]).includes(value);
}

function getWorkspaceDeleteBatch(
  ctx: MutationCtx,
  tableName: WorkspaceTable,
  workspaceId: Id<"workspaces">,
) {
  switch (tableName) {
    case "workspaceMemberships":
      return ctx.db
        .query("workspaceMemberships")
        .withIndex("by_workspace", (q) => q.eq("workspaceId", workspaceId))
        .take(WORKSPACE_DELETE_BATCH_SIZE);
    case "workspaceInvitations":
      return ctx.db
        .query("workspaceInvitations")
        .withIndex("by_workspace", (q) => q.eq("workspaceId", workspaceId))
        .take(WORKSPACE_DELETE_BATCH_SIZE);
    case "workspaceAuditLog":
      return ctx.db
        .query("workspaceAuditLog")
        .withIndex("by_workspace_and_createdAt", (q) =>
          q.eq("workspaceId", workspaceId),
        )
        .take(WORKSPACE_DELETE_BATCH_SIZE);
    case "categories":
      return ctx.db
        .query("categories")
        .withIndex("by_workspace", (q) => q.eq("workspaceId", workspaceId))
        .take(WORKSPACE_DELETE_BATCH_SIZE);
    case "products":
      return ctx.db
        .query("products")
        .withIndex("by_workspace", (q) => q.eq("workspaceId", workspaceId))
        .take(WORKSPACE_DELETE_BATCH_SIZE);
    case "reviews":
      return ctx.db
        .query("reviews")
        .withIndex("by_workspace", (q) => q.eq("workspaceId", workspaceId))
        .take(WORKSPACE_DELETE_BATCH_SIZE);
    case "wishlist":
      return ctx.db
        .query("wishlist")
        .withIndex("by_workspace_and_user", (q) =>
          q.eq("workspaceId", workspaceId),
        )
        .take(WORKSPACE_DELETE_BATCH_SIZE);
    case "userActivity":
      return ctx.db
        .query("userActivity")
        .withIndex("by_workspace_and_user", (q) =>
          q.eq("workspaceId", workspaceId),
        )
        .take(WORKSPACE_DELETE_BATCH_SIZE);
    case "coupons":
      return ctx.db
        .query("coupons")
        .withIndex("by_workspace_and_code", (q) =>
          q.eq("workspaceId", workspaceId),
        )
        .take(WORKSPACE_DELETE_BATCH_SIZE);
    case "referralCodes":
      return ctx.db
        .query("referralCodes")
        .withIndex("by_workspace_and_user", (q) =>
          q.eq("workspaceId", workspaceId),
        )
        .take(WORKSPACE_DELETE_BATCH_SIZE);
    case "orders":
      return ctx.db
        .query("orders")
        .withIndex("by_workspace", (q) => q.eq("workspaceId", workspaceId))
        .take(WORKSPACE_DELETE_BATCH_SIZE);
    case "referralRedemptions":
      return ctx.db
        .query("referralRedemptions")
        .withIndex("by_workspace", (q) => q.eq("workspaceId", workspaceId))
        .take(WORKSPACE_DELETE_BATCH_SIZE);
    case "orderItems":
      return ctx.db
        .query("orderItems")
        .withIndex("by_workspace", (q) => q.eq("workspaceId", workspaceId))
        .take(WORKSPACE_DELETE_BATCH_SIZE);
    case "cartItems":
      return ctx.db
        .query("cartItems")
        .withIndex("by_workspace_and_user", (q) =>
          q.eq("workspaceId", workspaceId),
        )
        .take(WORKSPACE_DELETE_BATCH_SIZE);
    case "lookbookVideos":
      return ctx.db
        .query("lookbookVideos")
        .withIndex("by_workspace", (q) => q.eq("workspaceId", workspaceId))
        .take(WORKSPACE_DELETE_BATCH_SIZE);
    case "aboutContent":
      return ctx.db
        .query("aboutContent")
        .withIndex("by_workspace_and_key", (q) =>
          q.eq("workspaceId", workspaceId),
        )
        .take(WORKSPACE_DELETE_BATCH_SIZE);
    case "aboutTeamMembers":
      return ctx.db
        .query("aboutTeamMembers")
        .withIndex("by_workspace_and_order", (q) =>
          q.eq("workspaceId", workspaceId),
        )
        .take(WORKSPACE_DELETE_BATCH_SIZE);
    case "aboutTeamState":
      return ctx.db
        .query("aboutTeamState")
        .withIndex("by_workspace_and_key", (q) =>
          q.eq("workspaceId", workspaceId),
        )
        .take(WORKSPACE_DELETE_BATCH_SIZE);
    case "aboutSocialLinks":
      return ctx.db
        .query("aboutSocialLinks")
        .withIndex("by_workspace_and_order", (q) =>
          q.eq("workspaceId", workspaceId),
        )
        .take(WORKSPACE_DELETE_BATCH_SIZE);
    case "messages":
      return ctx.db
        .query("messages")
        .withIndex("by_workspace_and_user", (q) =>
          q.eq("workspaceId", workspaceId),
        )
        .take(WORKSPACE_DELETE_BATCH_SIZE);
  }
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null && !Array.isArray(value);
}

function remapIds(value: unknown, idMap: Map<string, string>): unknown {
  if (typeof value === "string") return idMap.get(value) ?? value;
  if (Array.isArray(value)) {
    return value.map((item) => remapIds(item, idMap));
  }
  if (isRecord(value)) {
    return Object.fromEntries(
      Object.entries(value).map(([key, item]) => [key, remapIds(item, idMap)]),
    );
  }
  return value;
}

type WorkspaceAuditAction =
  | "requested"
  | "approved"
  | "declined"
  | "status_changed"
  | "archived"
  | "restored"
  | "renamed"
  | "ownership_transferred";

const workspaceSummary = v.object({
  _id: v.id("workspaces"),
  name: v.string(),
  slug: v.string(),
  status: workspaceStatus,
  isDefault: v.boolean(),
  ownerEmail: v.union(v.string(), v.null()),
  trialEndsAt: v.union(v.number(), v.null()),
  trialExpiredAt: v.union(v.number(), v.null()),
  billingMode: v.union(
    v.literal("trial"),
    v.literal("manual"),
    v.literal("paid"),
    v.null(),
  ),
  suspensionReason: v.union(
    v.literal("trial_expired"),
    v.literal("manual"),
    v.null(),
  ),
});

function makeSlug(name: string) {
  return name
    .trim()
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-|-$/g, "")
    .slice(0, 48)
    .replace(/-$/g, "");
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

async function recordWorkspaceEvent(
  ctx: MutationCtx,
  workspaceId: Doc<"workspaces">["_id"],
  actor: Doc<"users">,
  action: WorkspaceAuditAction,
  summary: string,
) {
  await ctx.db.insert("workspaceAuditLog", {
    workspaceId,
    actorId: actor._id,
    actorName: actor.name ?? actor.email ?? "Platform owner",
    actorEmail: actor.email ?? "",
    action,
    summary,
    createdAt: Date.now(),
  });
}

async function ensureWorkspaceOwnerMembership(
  ctx: MutationCtx,
  workspace: Doc<"workspaces">,
) {
  if (!workspace.createdBy) return;
  const membership = await ctx.db
    .query("workspaceMemberships")
    .withIndex("by_user_and_workspace", (q) =>
      q.eq("userId", workspace.createdBy!).eq("workspaceId", workspace._id),
    )
    .unique();
  if (!membership) {
    await ctx.db.insert("workspaceMemberships", {
      userId: workspace.createdBy,
      workspaceId: workspace._id,
      role: "admin",
    });
  } else if (membership.role !== "admin") {
    await ctx.db.patch(membership._id, { role: "admin" });
  }
}

async function ensureDefaultWorkspaceAdmins(
  ctx: MutationCtx,
  workspaceId: Id<"workspaces">,
) {
  for (const email of ADMIN_EMAILS) {
    const user = await ctx.db
      .query("users")
      .withIndex("by_email", (q) => q.eq("email", email))
      .first();
    if (!user) continue;
    await ensureDefaultWorkspaceAdmin(ctx, workspaceId, user);
  }
}

export const getBySlug = query({
  args: { slug: v.string() },
  returns: v.union(v.null(), workspaceSummary),
  handler: async (ctx, args) => {
    const workspace = await ctx.db
      .query("workspaces")
      .withIndex("by_slug", (q) => q.eq("slug", args.slug))
      .unique();
    if (!workspace) return null;
    return {
      _id: workspace._id,
      name: workspace.name,
      slug: workspace.slug,
      status: workspace.status,
      isDefault: workspace.isDefault ?? false,
      ownerEmail: workspace.ownerEmail ?? null,
      trialEndsAt: workspace.trialEndsAt ?? null,
      trialExpiredAt: workspace.trialExpiredAt ?? null,
      billingMode: workspace.billingMode ?? null,
      suspensionReason: workspace.suspensionReason ?? null,
    };
  },
});

export const ensureDefault = mutation({
  args: {},
  returns: v.id("workspaces"),
  handler: async (ctx) => {
    if (!(await getPlatformAdmin(ctx))) {
      throw new Error(
        "Only platform owners can initialize the PD STORES workspace",
      );
    }
    const existing = await ctx.db
      .query("workspaces")
      .withIndex("by_slug", (q) => q.eq("slug", "pd-stores"))
      .unique();
    if (existing) {
      if (existing.status !== "active" || existing.isDefault !== true) {
        await ctx.db.patch(existing._id, {
          name: "PD STORES",
          status: "active",
          isDefault: true,
        });
        await enqueueStorefrontSync(
          ctx,
          "workspace",
          existing._id,
          "upsert",
          existing._id,
        );
      }
      await ensureDefaultWorkspaceAdmins(ctx, existing._id);
      return existing._id;
    }

    const workspaceId = await ctx.db.insert("workspaces", {
      name: "PD STORES",
      slug: "pd-stores",
      status: "active",
      isDefault: true,
    });
    await enqueueStorefrontSync(
      ctx,
      "workspace",
      workspaceId,
      "upsert",
      workspaceId,
    );
    await ensureDefaultWorkspaceAdmins(ctx, workspaceId);
    return workspaceId;
  },
});

export const requestWorkspace = mutation({
  args: { name: v.string() },
  returns: v.object({ workspaceId: v.id("workspaces"), slug: v.string() }),
  handler: async (ctx, args) => {
    const identity = await ctx.auth.getUserIdentity();
    if (!identity) throw new Error("Sign in to request a workspace");

    const user = await ctx.db
      .query("users")
      .withIndex("by_token", (q) =>
        q.eq("tokenIdentifier", identity.tokenIdentifier),
      )
      .unique();
    if (!user) throw new Error("Your account profile is not ready yet");

    const name = args.name.trim();
    const slug = makeSlug(name);
    if (name.length < 2 || name.length > 60 || slug.length < 2) {
      throw new Error(
        "Workspace name must be 2–60 characters and include letters or numbers",
      );
    }
    if (slug === "pd-stores") {
      throw new Error("That workspace name is reserved");
    }

    const existing = await ctx.db
      .query("workspaces")
      .withIndex("by_slug", (q) => q.eq("slug", slug))
      .unique();
    if (existing) throw new Error("That workspace URL is already taken");

    const workspaceId = await ctx.db.insert("workspaces", {
      name,
      slug,
      status: "pending",
      createdBy: user._id,
      ...(identity.email
        ? { ownerEmail: identity.email.trim().toLowerCase() }
        : {}),
    });
    await enqueueStorefrontSync(
      ctx,
      "workspace",
      workspaceId,
      "upsert",
      workspaceId,
    );
    await recordWorkspaceEvent(
      ctx,
      workspaceId,
      user,
      "requested",
      `Workspace request submitted as "${name}".`,
    );
    return { workspaceId, slug };
  },
});

export const createWorkspaceForEmail = mutation({
  args: {
    name: v.string(),
    email: v.string(),
  },
  returns: v.object({ workspaceId: v.id("workspaces"), slug: v.string() }),
  handler: async (ctx, args) => {
    const actor = await getPlatformAdmin(ctx);
    if (!actor) {
      throw new Error("Only platform owners can create workspaces");
    }
    const email = args.email.trim().toLowerCase();
    if (email.length > 254 || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
      throw new Error("Enter a valid email address");
    }
    const name = args.name.trim();
    const slug = makeSlug(name);
    if (name.length < 2 || name.length > 60 || slug.length < 2) {
      throw new Error("Workspace name must be 2–60 characters");
    }
    if (slug === "pd-stores") {
      throw new Error("That workspace name is reserved");
    }
    const existingSlug = await ctx.db
      .query("workspaces")
      .withIndex("by_slug", (q) => q.eq("slug", slug))
      .unique();
    if (existingSlug) {
      throw new Error("That workspace URL is already taken");
    }
    const existingOwnerEmail = await ctx.db
      .query("workspaces")
      .withIndex("by_owner_email", (q) => q.eq("ownerEmail", email))
      .first();
    if (existingOwnerEmail) {
      throw new Error("This email already owns a workspace");
    }

    const existingUser = await ctx.db
      .query("users")
      .withIndex("by_email", (q) => q.eq("email", email))
      .first();
    const now = Date.now();
    const workspaceId = await ctx.db.insert("workspaces", {
      name,
      slug,
      status: "active",
      ownerEmail: email,
      ...(existingUser ? { createdBy: existingUser._id } : {}),
      reviewedAt: now,
      trialStartsAt: now,
      trialEndsAt: now + 14 * 24 * 60 * 60 * 1000,
      billingMode: "trial",
    });
    await enqueueStorefrontSync(
      ctx,
      "workspace",
      workspaceId,
      "upsert",
      workspaceId,
    );
    const workspace = await ctx.db.get(workspaceId);
    if (!workspace) throw new Error("Workspace creation failed");
    if (existingUser) {
      await ensureWorkspaceOwnerMembership(ctx, workspace);
    }
    await recordWorkspaceEvent(
      ctx,
      workspaceId,
      actor,
      "approved",
      `Workspace created by platform owner for ${email}.`,
    );
    return { workspaceId, slug };
  },
});

export const getMyWorkspaces = query({
  args: {},
  returns: v.array(workspaceSummary),
  handler: async (ctx) => {
    const identity = await ctx.auth.getUserIdentity();
    if (!identity) return [];
    const user = await ctx.db
      .query("users")
      .withIndex("by_token", (q) =>
        q.eq("tokenIdentifier", identity.tokenIdentifier),
      )
      .unique();
    if (!user) return [];

    const memberships = await ctx.db
      .query("workspaceMemberships")
      .withIndex("by_user", (q) => q.eq("userId", user._id))
      .take(50);
    const created = await ctx.db
      .query("workspaces")
      .withIndex("by_creator", (q) => q.eq("createdBy", user._id))
      .take(50);
    const byId = new Map(
      [
        ...memberships.map((membership) => membership.workspaceId),
        ...created.map((item) => item._id),
      ].map((id) => [id, true] as const),
    );
    const workspaces = await Promise.all(
      [...byId.keys()].map((id) => ctx.db.get(id)),
    );
    return workspaces
      .filter((workspace) => workspace !== null)
      .map((workspace) => ({
        _id: workspace._id,
        name: workspace.name,
        slug: workspace.slug,
        status: workspace.status,
        isDefault: workspace.isDefault ?? false,
        ownerEmail: workspace.ownerEmail ?? null,
        trialEndsAt: workspace.trialEndsAt ?? null,
        trialExpiredAt: workspace.trialExpiredAt ?? null,
        billingMode: workspace.billingMode ?? null,
        suspensionReason: workspace.suspensionReason ?? null,
      }));
  },
});

export const listForPlatformAdmin = query({
  args: {},
  returns: v.array(
    v.object({
      ...workspaceSummary.fields,
      createdBy: v.union(v.id("users"), v.null()),
      requesterName: v.union(v.string(), v.null()),
      requesterEmail: v.union(v.string(), v.null()),
    }),
  ),
  handler: async (ctx) => {
    if (!(await getPlatformAdmin(ctx))) return [];

    const workspaces = await ctx.db.query("workspaces").order("asc").take(100);
    return await Promise.all(
      workspaces.map(async (workspace) => {
        const requester = workspace.createdBy
          ? await ctx.db.get(workspace.createdBy)
          : null;
        return {
          _id: workspace._id,
          name: workspace.name,
          slug: workspace.slug,
          status: workspace.status,
          isDefault: workspace.isDefault ?? false,
          ownerEmail: workspace.ownerEmail ?? null,
          trialEndsAt: workspace.trialEndsAt ?? null,
          trialExpiredAt: workspace.trialExpiredAt ?? null,
          billingMode: workspace.billingMode ?? null,
          suspensionReason: workspace.suspensionReason ?? null,
          createdBy: workspace.createdBy ?? null,
          requesterName: requester?.name ?? null,
          requesterEmail: requester?.email ?? null,
        };
      }),
    );
  },
});

export const reviewRequest = mutation({
  args: {
    workspaceId: v.id("workspaces"),
    decision: v.union(v.literal("approve"), v.literal("reject")),
  },
  returns: v.null(),
  handler: async (ctx, args) => {
    const actor = await getPlatformAdmin(ctx);
    if (!actor) {
      throw new Error("Only platform admins can review workspace requests");
    }

    const workspace = await ctx.db.get(args.workspaceId);
    if (!workspace || workspace.isDefault) {
      throw new Error("Workspace request not found");
    }
    if (workspace.status !== "pending") {
      throw new Error("This workspace request has already been reviewed");
    }

    const now = Date.now();
    await ctx.db.patch(workspace._id, {
      status: args.decision === "approve" ? "active" : "rejected",
      reviewedAt: now,
      ...(args.decision === "approve"
        ? {
            trialStartsAt: now,
            trialEndsAt: now + 14 * 24 * 60 * 60 * 1000,
            billingMode: "trial" as const,
            trialExpiredAt: undefined,
            suspensionReason: undefined,
          }
        : {}),
    });
    await enqueueStorefrontSync(
      ctx,
      "workspace",
      workspace._id,
      "upsert",
      workspace._id,
    );

    if (args.decision === "approve") {
      await ensureWorkspaceOwnerMembership(ctx, workspace);
    }
    await recordWorkspaceEvent(
      ctx,
      workspace._id,
      actor,
      args.decision === "approve" ? "approved" : "declined",
      `Workspace request ${args.decision === "approve" ? "approved" : "declined"}.`,
    );
    return null;
  },
});

export const getMyRole = query({
  args: { workspaceId: v.id("workspaces") },
  returns: v.object({
    isPlatformAdmin: v.boolean(),
    isWorkspaceAdmin: v.boolean(),
    isWorkspaceStaff: v.boolean(),
    role: v.union(v.literal("admin"), v.literal("staff"), v.null()),
  }),
  handler: async (ctx, args) => {
    const identity = await ctx.auth.getUserIdentity();
    if (!identity) {
      return {
        isPlatformAdmin: false,
        isWorkspaceAdmin: false,
        isWorkspaceStaff: false,
        role: null,
      };
    }
    const user = await ctx.db
      .query("users")
      .withIndex("by_token", (q) =>
        q.eq("tokenIdentifier", identity.tokenIdentifier),
      )
      .unique();
    const isPlatformAdmin = isPlatformAdminUser(user, identity.email);
    const workspace = await ctx.db.get(args.workspaceId);
    const isDefaultWorkspaceAdmin =
      workspace?.slug === "pd-stores" &&
      isAuthorizedAdminUser(user, identity.email);
    if (isPlatformAdmin || isDefaultWorkspaceAdmin) {
      return {
        isPlatformAdmin,
        isWorkspaceAdmin: true,
        isWorkspaceStaff: false,
        role: "admin" as const,
      };
    }
    const membership = user
      ? await ctx.db
          .query("workspaceMemberships")
          .withIndex("by_user_and_workspace", (q) =>
            q.eq("userId", user._id).eq("workspaceId", args.workspaceId),
          )
          .unique()
      : null;
    const role = membership?.role ?? null;
    return {
      isPlatformAdmin: false,
      isWorkspaceAdmin: role === "admin",
      isWorkspaceStaff: role === "staff",
      role,
    };
  },
});

export const isPlatformAdmin = query({
  args: {},
  returns: v.boolean(),
  handler: async (ctx) => (await getPlatformAdmin(ctx)) !== null,
});

export const setWorkspaceStatus = mutation({
  args: {
    workspaceId: v.id("workspaces"),
    status: v.union(
      v.literal("active"),
      v.literal("rejected"),
      v.literal("suspended"),
    ),
  },
  returns: v.null(),
  handler: async (ctx, args) => {
    const actor = await getPlatformAdmin(ctx);
    if (!actor) {
      throw new Error("Only platform owners can manage workspaces");
    }
    const workspace = await ctx.db.get(args.workspaceId);
    if (!workspace || workspace.isDefault) {
      throw new Error("Client workspace not found");
    }
    if (workspace.status === "archived") {
      throw new Error("Restore this workspace before changing its status");
    }
    await ctx.db.patch(workspace._id, {
      status: args.status,
      reviewedAt: Date.now(),
      ...(args.status === "active"
        ? {
            billingMode: "manual" as const,
            trialEndsAt: undefined,
            trialExpiredAt: undefined,
            suspensionReason: undefined,
            archivedFromStatus: undefined,
            reactivatedAt: Date.now(),
          }
        : {
            suspensionReason: "manual" as const,
          }),
    });
    await enqueueStorefrontSync(
      ctx,
      "workspace",
      workspace._id,
      "upsert",
      workspace._id,
    );
    if (args.status === "active") {
      await ensureWorkspaceOwnerMembership(ctx, workspace);
    }
    await recordWorkspaceEvent(
      ctx,
      workspace._id,
      actor,
      "status_changed",
      `Workspace status changed from ${workspace.status} to ${args.status}.`,
    );
    return null;
  },
});

export const extendTrial = mutation({
  args: {
    workspaceId: v.id("workspaces"),
    days: v.number(),
  },
  returns: v.null(),
  handler: async (ctx, args) => {
    const actor = await getPlatformAdmin(ctx);
    if (!actor) throw new Error("Only platform owners can extend trials");
    if (!Number.isInteger(args.days) || args.days < 1 || args.days > 365) {
      throw new Error("Trial extension must be between 1 and 365 days");
    }
    const workspace = await ctx.db.get(args.workspaceId);
    if (!workspace || workspace.isDefault) {
      throw new Error("Client workspace not found");
    }
    const now = Date.now();
    const base =
      workspace.trialEndsAt && workspace.trialEndsAt > now
        ? workspace.trialEndsAt
        : now;
    await ctx.db.patch(workspace._id, {
      status: "active",
      billingMode: "trial",
      trialStartsAt: workspace.trialStartsAt ?? now,
      trialEndsAt: base + args.days * 24 * 60 * 60 * 1000,
      trialExpiredAt: undefined,
      suspensionReason: undefined,
      archivedFromStatus: undefined,
      reviewedAt: now,
    });
    await enqueueStorefrontSync(
      ctx,
      "workspace",
      workspace._id,
      "upsert",
      workspace._id,
    );
    await ensureWorkspaceOwnerMembership(ctx, workspace);
    await recordWorkspaceEvent(
      ctx,
      workspace._id,
      actor,
      "status_changed",
      `Trial extended by ${args.days} day${args.days === 1 ? "" : "s"}.`,
    );
    return null;
  },
});

export const reactivateWorkspace = mutation({
  args: { workspaceId: v.id("workspaces") },
  returns: v.null(),
  handler: async (ctx, args) => {
    const actor = await getPlatformAdmin(ctx);
    if (!actor)
      throw new Error("Only platform owners can reactivate workspaces");
    const workspace = await ctx.db.get(args.workspaceId);
    if (!workspace || workspace.isDefault) {
      throw new Error("Client workspace not found");
    }
    const now = Date.now();
    await ctx.db.patch(workspace._id, {
      status: "active",
      billingMode: "manual",
      trialEndsAt: undefined,
      trialExpiredAt: undefined,
      suspensionReason: undefined,
      archivedFromStatus: undefined,
      reactivatedAt: now,
      reviewedAt: now,
    });
    await enqueueStorefrontSync(
      ctx,
      "workspace",
      workspace._id,
      "upsert",
      workspace._id,
    );
    await ensureWorkspaceOwnerMembership(ctx, workspace);
    await recordWorkspaceEvent(
      ctx,
      workspace._id,
      actor,
      "status_changed",
      "Workspace manually reactivated.",
    );
    return null;
  },
});

export const expireTrials = internalMutation({
  args: {},
  returns: v.null(),
  handler: async (ctx) => {
    const now = Date.now();
    const activeWorkspaces = await ctx.db
      .query("workspaces")
      .withIndex("by_status", (q) => q.eq("status", "active"))
      .take(500);
    await Promise.all(
      activeWorkspaces
        .filter(
          (workspace) =>
            workspace.billingMode === "trial" &&
            workspace.trialEndsAt !== undefined &&
            workspace.trialEndsAt <= now &&
            workspace.trialExpiredAt === undefined,
        )
        .map(async (workspace) => {
          await ctx.db.patch(workspace._id, {
            status: "archived",
            archivedFromStatus: "active",
            trialExpiredAt: now,
            suspensionReason: "trial_expired",
            reviewedAt: now,
          });
          await enqueueStorefrontSync(
            ctx,
            "workspace",
            workspace._id,
            "upsert",
            workspace._id,
          );
        }),
    );
    return null;
  },
});

export const archiveWorkspace = mutation({
  args: { workspaceId: v.id("workspaces") },
  returns: v.null(),
  handler: async (ctx, args) => {
    const actor = await getPlatformAdmin(ctx);
    if (!actor) throw new Error("Only platform owners can archive workspaces");
    const workspace = await ctx.db.get(args.workspaceId);
    if (!workspace || workspace.isDefault) {
      throw new Error("Client workspace not found");
    }
    if (workspace.status === "archived") {
      throw new Error("This workspace is already archived");
    }
    await ctx.db.patch(workspace._id, {
      status: "archived",
      archivedFromStatus: workspace.status,
      reviewedAt: Date.now(),
    });
    await enqueueStorefrontSync(
      ctx,
      "workspace",
      workspace._id,
      "upsert",
      workspace._id,
    );
    await recordWorkspaceEvent(
      ctx,
      workspace._id,
      actor,
      "archived",
      `Workspace archived from ${workspace.status}; its data is retained.`,
    );
    return null;
  },
});

export const restoreWorkspace = mutation({
  args: { workspaceId: v.id("workspaces") },
  returns: v.null(),
  handler: async (ctx, args) => {
    const actor = await getPlatformAdmin(ctx);
    if (!actor) throw new Error("Only platform owners can restore workspaces");
    const workspace = await ctx.db.get(args.workspaceId);
    if (!workspace || workspace.isDefault || workspace.status !== "archived") {
      throw new Error("Archived client workspace not found");
    }
    const status = workspace.trialExpiredAt
      ? "suspended"
      : (workspace.archivedFromStatus ?? "active");
    await ctx.db.patch(workspace._id, {
      status,
      archivedFromStatus: undefined,
      reviewedAt: Date.now(),
    });
    await enqueueStorefrontSync(
      ctx,
      "workspace",
      workspace._id,
      "upsert",
      workspace._id,
    );
    if (status === "active")
      await ensureWorkspaceOwnerMembership(ctx, workspace);
    await recordWorkspaceEvent(
      ctx,
      workspace._id,
      actor,
      "restored",
      `Workspace restored to ${status}; its data was retained.`,
    );
    return null;
  },
});

export const deleteWorkspaceAndBackup = mutation({
  args: { workspaceId: v.id("workspaces") },
  returns: v.id("workspaceBackups"),
  handler: async (ctx, args) => {
    const actor = await getPlatformAdmin(ctx);
    if (!actor) {
      throw new Error("Only platform owners can delete workspaces");
    }
    const workspace = await ctx.db.get(args.workspaceId);
    if (!workspace || workspace.isDefault) {
      throw new Error("Client workspace not found");
    }

    const backupId = await ctx.db.insert("workspaceBackups", {
      originalWorkspaceId: workspace._id,
      originalName: workspace.name,
      originalSlug: workspace.slug,
      ownerEmail: workspace.ownerEmail ?? null,
      deletedAt: Date.now(),
      deletionStatus: "deleting",
    });
    await enqueueStorefrontSync(
      ctx,
      "workspace",
      workspace._id,
      "delete",
      workspace._id,
    );
    const sequence = 0;
    await ctx.db.insert("workspaceBackupItems", {
      backupId,
      sequence,
      tableName: "workspaces",
      originalId: workspace._id,
      document: JSON.stringify(workspace),
    });
    await ctx.db.delete(workspace._id);
    await ctx.scheduler.runAfter(
      0,
      internal.workspaces.continueWorkspaceDelete,
      { backupId, workspaceId: workspace._id, tableIndex: 0 },
    );
    return backupId;
  },
});

export const continueWorkspaceDelete = internalMutation({
  args: {
    backupId: v.id("workspaceBackups"),
    workspaceId: v.id("workspaces"),
    tableIndex: v.number(),
  },
  returns: v.null(),
  handler: async (ctx, args) => {
    const backup = await ctx.db.get(args.backupId);
    if (!backup || backup.deletionStatus !== "deleting") return null;
    if (!Number.isInteger(args.tableIndex) || args.tableIndex < 0) {
      throw new Error("Invalid workspace deletion progress");
    }

    try {
      if (args.tableIndex >= WORKSPACE_TABLES.length) {
        await ctx.db.patch(backup._id, {
          deletionStatus: "complete",
          deletionError: undefined,
        });
        return null;
      }

      const tableName = WORKSPACE_TABLES[args.tableIndex];
      const documents = await getWorkspaceDeleteBatch(
        ctx,
        tableName,
        args.workspaceId,
      );

      let sequence = await ctx.db
        .query("workspaceBackupItems")
        .withIndex("by_backup_and_sequence", (q) =>
          q.eq("backupId", backup._id),
        )
        .order("desc")
        .first()
        .then((item) => (item?.sequence ?? -1) + 1);

      for (const document of documents) {
        if (tableName === "categories" || tableName === "products") {
          await enqueueStorefrontSync(
            ctx,
            tableName === "categories" ? "category" : "product",
            document._id,
            "delete",
            args.workspaceId,
          );
        }
        await ctx.db.insert("workspaceBackupItems", {
          backupId: backup._id,
          sequence,
          tableName,
          originalId: document._id,
          document: JSON.stringify(document),
        });
        sequence += 1;
        await ctx.db.delete(document._id);
      }

      await ctx.scheduler.runAfter(
        0,
        internal.workspaces.continueWorkspaceDelete,
        {
          backupId: backup._id,
          workspaceId: args.workspaceId,
          tableIndex:
            documents.length === WORKSPACE_DELETE_BATCH_SIZE
              ? args.tableIndex
              : args.tableIndex + 1,
        },
      );
      return null;
    } catch (error) {
      const latestBackup = await ctx.db.get(args.backupId);
      if (!latestBackup) throw error;
      await ctx.db.patch(latestBackup._id, {
        deletionStatus: "failed",
        deletionError:
          error instanceof Error
            ? error.message.slice(0, 500)
            : String(error).slice(0, 500),
      });
      return null;
    }
  },
});

export const retryWorkspaceBackupPreparation = mutation({
  args: { backupId: v.id("workspaceBackups") },
  returns: v.null(),
  handler: async (ctx, args) => {
    if (!(await getPlatformAdmin(ctx))) {
      throw new Error("Only platform owners can retry workspace backups");
    }
    const backup = await ctx.db.get(args.backupId);
    if (!backup || backup.deletionStatus === "complete") {
      throw new Error("Workspace backup is not awaiting preparation");
    }

    await ctx.db.patch(backup._id, {
      deletionStatus: "deleting",
      deletionError: undefined,
    });
    await ctx.scheduler.runAfter(
      0,
      internal.workspaces.continueWorkspaceDelete,
      {
        backupId: backup._id,
        workspaceId: backup.originalWorkspaceId as Id<"workspaces">,
        tableIndex: 0,
      },
    );
    return null;
  },
});

export const listWorkspaceBackups = query({
  args: {},
  returns: v.array(
    v.object({
      _id: v.id("workspaceBackups"),
      originalName: v.string(),
      originalSlug: v.string(),
      ownerEmail: v.union(v.string(), v.null()),
      deletedAt: v.number(),
      deletionStatus: v.union(
        v.literal("deleting"),
        v.literal("failed"),
        v.literal("complete"),
      ),
      deletionError: v.union(v.string(), v.null()),
      restoredAt: v.union(v.number(), v.null()),
      restoredWorkspaceId: v.union(v.id("workspaces"), v.null()),
    }),
  ),
  handler: async (ctx) => {
    if (!(await getPlatformAdmin(ctx))) return [];
    const backups = await ctx.db
      .query("workspaceBackups")
      .withIndex("by_deleted_at")
      .order("desc")
      .take(100);
    return backups.map((backup) => ({
      _id: backup._id,
      originalName: backup.originalName,
      originalSlug: backup.originalSlug,
      ownerEmail: backup.ownerEmail,
      deletedAt: backup.deletedAt,
      deletionStatus: backup.deletionStatus ?? "complete",
      deletionError: backup.deletionError ?? null,
      restoredAt: backup.restoredAt ?? null,
      restoredWorkspaceId: backup.restoredWorkspaceId ?? null,
    }));
  },
});

export const restoreWorkspaceFromBackup = mutation({
  args: {
    backupId: v.id("workspaceBackups"),
    name: v.string(),
    slug: v.string(),
  },
  returns: v.object({ workspaceId: v.id("workspaces"), slug: v.string() }),
  handler: async (ctx, args) => {
    const actor = await getPlatformAdmin(ctx);
    if (!actor) {
      throw new Error("Only platform owners can restore workspaces");
    }
    const backup = await ctx.db.get(args.backupId);
    if (!backup) throw new Error("Workspace backup not found");
    if ((backup.deletionStatus ?? "complete") !== "complete") {
      throw new Error("Workspace backup is still being prepared");
    }
    if (backup.restoredAt) {
      throw new Error("This backup has already been restored");
    }

    const name = args.name.trim();
    const slug = makeSlug(args.slug);
    if (name.length < 2 || name.length > 60 || slug.length < 2) {
      throw new Error("Enter a valid workspace name and URL");
    }
    if (slug === "pd-stores") {
      throw new Error("That workspace URL is reserved");
    }
    const existingSlug = await ctx.db
      .query("workspaces")
      .withIndex("by_slug", (q) => q.eq("slug", slug))
      .unique();
    if (existingSlug) {
      throw new Error("That workspace URL is already taken");
    }

    const ownerEmail = backup.ownerEmail;
    const existingOwner =
      ownerEmail !== null
        ? await ctx.db
            .query("users")
            .withIndex("by_email", (q) => q.eq("email", ownerEmail))
            .first()
        : null;
    const now = Date.now();
    const workspaceId = await ctx.db.insert("workspaces", {
      name,
      slug,
      status: "active",
      ...(backup.ownerEmail ? { ownerEmail: backup.ownerEmail } : {}),
      ...(existingOwner ? { createdBy: existingOwner._id } : {}),
      reviewedAt: now,
      billingMode: "manual",
    });
    await enqueueStorefrontSync(
      ctx,
      "workspace",
      workspaceId,
      "upsert",
      workspaceId,
    );
    const workspace = await ctx.db.get(workspaceId);
    if (!workspace) throw new Error("Workspace restore failed");

    const idMap = new Map<string, string>();
    idMap.set(backup.originalWorkspaceId, workspaceId);
    const items = await ctx.db
      .query("workspaceBackupItems")
      .withIndex("by_backup_and_sequence", (q) => q.eq("backupId", backup._id))
      .order("asc")
      .take(5000);
    if (items.length === 5000) {
      throw new Error("This backup is too large to restore in one operation");
    }

    for (const item of items) {
      if (item.tableName === "workspaces") continue;
      if (!isWorkspaceTable(item.tableName)) {
        throw new Error(`Unknown workspace backup table: ${item.tableName}`);
      }
      const parsed = JSON.parse(item.document) as unknown;
      if (!isRecord(parsed)) {
        throw new Error("Invalid workspace backup record");
      }
      const remapped = remapIds(parsed, idMap);
      if (!isRecord(remapped)) {
        throw new Error("Invalid remapped workspace backup record");
      }
      const document = { ...remapped };
      delete document._id;
      delete document._creationTime;
      const newId = await ctx.db.insert(
        item.tableName as "categories",
        document as never,
      );
      idMap.set(item.originalId, newId);
      if (item.tableName === "categories" || item.tableName === "products") {
        await enqueueStorefrontSync(
          ctx,
          item.tableName === "categories" ? "category" : "product",
          newId,
          "upsert",
          workspaceId,
        );
      }
    }

    if (existingOwner) {
      await ensureWorkspaceOwnerMembership(ctx, workspace);
    }
    await ctx.db.patch(backup._id, {
      restoredAt: now,
      restoredWorkspaceId: workspaceId,
    });
    await recordWorkspaceEvent(
      ctx,
      workspaceId,
      actor,
      "restored",
      `Workspace restored from backup as "${name}".`,
    );
    return { workspaceId, slug };
  },
});

export const permanentlyDeleteWorkspaceBackup = mutation({
  args: {
    backupId: v.id("workspaceBackups"),
    confirmation: v.literal("DELETE"),
    expectedName: v.string(),
  },
  returns: v.null(),
  handler: async (ctx, args) => {
    const actor = await getPlatformAdmin(ctx);
    if (!actor) {
      throw new Error("Only platform owners can permanently delete backups");
    }
    const backup = await ctx.db.get(args.backupId);
    if (!backup) throw new Error("Workspace backup not found");
    if ((backup.deletionStatus ?? "complete") !== "complete") {
      throw new Error("Workspace backup is still being prepared");
    }
    if (args.expectedName.trim() !== backup.originalName) {
      throw new Error("Workspace name confirmation did not match");
    }
    const items = ctx.db
      .query("workspaceBackupItems")
      .withIndex("by_backup_and_sequence", (q) => q.eq("backupId", backup._id));
    for await (const item of items) {
      await ctx.db.delete(item._id);
    }
    await ctx.db.delete(backup._id);
    return null;
  },
});

export const renameWorkspace = mutation({
  args: {
    workspaceId: v.id("workspaces"),
    name: v.string(),
  },
  returns: v.null(),
  handler: async (ctx, args) => {
    const actor = await getPlatformAdmin(ctx);
    if (!actor) throw new Error("Only platform owners can rename workspaces");
    const workspace = await ctx.db.get(args.workspaceId);
    if (!workspace || workspace.isDefault) {
      throw new Error("Client workspace not found");
    }
    const name = args.name.trim();
    if (name.length < 2 || name.length > 60) {
      throw new Error("Workspace name must be 2–60 characters");
    }
    if (name === workspace.name) return null;
    await ctx.db.patch(workspace._id, { name });
    await enqueueStorefrontSync(
      ctx,
      "workspace",
      workspace._id,
      "upsert",
      workspace._id,
    );
    await recordWorkspaceEvent(
      ctx,
      workspace._id,
      actor,
      "renamed",
      `Workspace name changed from "${workspace.name}" to "${name}".`,
    );
    return null;
  },
});

export const transferWorkspaceOwnership = mutation({
  args: {
    workspaceId: v.id("workspaces"),
    newOwnerId: v.id("users"),
  },
  returns: v.null(),
  handler: async (ctx, args) => {
    const actor = await getPlatformAdmin(ctx);
    if (!actor)
      throw new Error("Only platform owners can transfer workspace ownership");
    const workspace = await ctx.db.get(args.workspaceId);
    if (!workspace || workspace.isDefault) {
      throw new Error("Client workspace not found");
    }
    if (workspace.createdBy === args.newOwnerId) {
      throw new Error("This user already owns the workspace");
    }
    const newOwner = await ctx.db.get(args.newOwnerId);
    if (!newOwner) throw new Error("Workspace member not found");
    const newOwnerMembership = await ctx.db
      .query("workspaceMemberships")
      .withIndex("by_user_and_workspace", (q) =>
        q.eq("userId", newOwner._id).eq("workspaceId", workspace._id),
      )
      .unique();
    if (!newOwnerMembership) {
      throw new Error("The new owner must already be a workspace member");
    }

    if (workspace.createdBy) {
      const previousOwnerMembership = await ctx.db
        .query("workspaceMemberships")
        .withIndex("by_user_and_workspace", (q) =>
          q.eq("userId", workspace.createdBy!).eq("workspaceId", workspace._id),
        )
        .unique();
      if (previousOwnerMembership?.role === "admin") {
        await ctx.db.patch(previousOwnerMembership._id, { role: "staff" });
      }
    }
    if (newOwnerMembership.role !== "admin") {
      await ctx.db.patch(newOwnerMembership._id, { role: "admin" });
    }
    await ctx.db.patch(workspace._id, { createdBy: newOwner._id });
    await recordWorkspaceEvent(
      ctx,
      workspace._id,
      actor,
      "ownership_transferred",
      `Workspace ownership transferred to ${newOwner.name ?? newOwner.email ?? "a team member"}.`,
    );
    return null;
  },
});

export const getWorkspaceManagementDetails = query({
  args: { workspaceId: v.id("workspaces") },
  returns: v.union(
    v.null(),
    v.object({
      trialEndsAt: v.union(v.number(), v.null()),
      trialExpiredAt: v.union(v.number(), v.null()),
      billingMode: v.union(
        v.literal("trial"),
        v.literal("manual"),
        v.literal("paid"),
        v.null(),
      ),
      suspensionReason: v.union(
        v.literal("trial_expired"),
        v.literal("manual"),
        v.null(),
      ),
      members: v.array(
        v.object({
          userId: v.id("users"),
          name: v.union(v.string(), v.null()),
          email: v.union(v.string(), v.null()),
          role: v.union(v.literal("admin"), v.literal("staff")),
          isOwner: v.boolean(),
        }),
      ),
      history: v.array(
        v.object({
          actorName: v.string(),
          actorEmail: v.string(),
          action: v.union(
            v.literal("requested"),
            v.literal("approved"),
            v.literal("declined"),
            v.literal("status_changed"),
            v.literal("archived"),
            v.literal("restored"),
            v.literal("renamed"),
            v.literal("ownership_transferred"),
          ),
          summary: v.string(),
          createdAt: v.number(),
        }),
      ),
    }),
  ),
  handler: async (ctx, args) => {
    if (!(await getPlatformAdmin(ctx))) return null;
    const workspace = await ctx.db.get(args.workspaceId);
    if (!workspace || workspace.isDefault) return null;
    const [memberships, history] = await Promise.all([
      ctx.db
        .query("workspaceMemberships")
        .withIndex("by_workspace", (q) => q.eq("workspaceId", workspace._id))
        .take(100),
      ctx.db
        .query("workspaceAuditLog")
        .withIndex("by_workspace_and_createdAt", (q) =>
          q.eq("workspaceId", workspace._id),
        )
        .order("desc")
        .take(50),
    ]);
    const members = await Promise.all(
      memberships.map(async (membership) => {
        const user = await ctx.db.get(membership.userId);
        return {
          userId: membership.userId,
          name: user?.name ?? null,
          email: user?.email ?? null,
          role: membership.role,
          isOwner: workspace.createdBy === membership.userId,
        };
      }),
    );
    return {
      trialEndsAt: workspace.trialEndsAt ?? null,
      trialExpiredAt: workspace.trialExpiredAt ?? null,
      billingMode: workspace.billingMode ?? null,
      suspensionReason: workspace.suspensionReason ?? null,
      members,
      history: history.map(
        ({ actorName, actorEmail, action, summary, createdAt }) => ({
          actorName,
          actorEmail,
          action,
          summary,
          createdAt,
        }),
      ),
    };
  },
});

function hashInvitationToken(token: string): Promise<ArrayBuffer> {
  return crypto.subtle.digest("SHA-256", new TextEncoder().encode(token));
}

function bytesToHex(bytes: Uint8Array) {
  return Array.from(bytes, (byte) => byte.toString(16).padStart(2, "0")).join(
    "",
  );
}

export const getWorkspaceTeam = query({
  args: { workspaceSlug: v.string() },
  returns: v.object({
    members: v.array(
      v.object({
        membershipId: v.id("workspaceMemberships"),
        userId: v.id("users"),
        name: v.union(v.string(), v.null()),
        email: v.union(v.string(), v.null()),
        role: v.union(v.literal("admin"), v.literal("staff")),
      }),
    ),
    invitations: v.array(
      v.object({
        invitationId: v.id("workspaceInvitations"),
        email: v.string(),
        createdAt: v.number(),
        expiresAt: v.number(),
      }),
    ),
  }),
  handler: async (ctx, args) => {
    const { workspace } = await requireWorkspaceAdminQuery(
      ctx,
      args.workspaceSlug,
    );
    const memberships = await ctx.db
      .query("workspaceMemberships")
      .withIndex("by_workspace", (q) => q.eq("workspaceId", workspace._id))
      .take(100);
    const members = await Promise.all(
      memberships.map(async (membership) => {
        const user = await ctx.db.get(membership.userId);
        return {
          membershipId: membership._id,
          userId: membership.userId,
          name: user?.name ?? null,
          email: user?.email ?? null,
          role: membership.role,
        };
      }),
    );
    const invitations = await ctx.db
      .query("workspaceInvitations")
      .withIndex("by_workspace_and_status", (q) =>
        q.eq("workspaceId", workspace._id).eq("status", "pending"),
      )
      .order("desc")
      .take(100);
    return {
      members,
      invitations: invitations.map((invitation) => ({
        invitationId: invitation._id,
        email: invitation.email,
        createdAt: invitation.createdAt,
        expiresAt: invitation.expiresAt,
      })),
    };
  },
});

export const inviteWorkspaceStaff = mutation({
  args: {
    workspaceSlug: v.string(),
    email: v.string(),
  },
  returns: v.object({ token: v.string(), expiresAt: v.number() }),
  handler: async (ctx, args) => {
    const { workspace, userId } = await requireWorkspaceAdmin(
      ctx,
      args.workspaceSlug,
    );
    const email = args.email.trim().toLowerCase();
    if (email.length > 254 || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
      throw new Error("Enter a valid email address");
    }
    const existingUser = await ctx.db
      .query("users")
      .withIndex("by_email", (q) => q.eq("email", email))
      .first();
    if (existingUser) {
      const membership = await ctx.db
        .query("workspaceMemberships")
        .withIndex("by_user_and_workspace", (q) =>
          q.eq("userId", existingUser._id).eq("workspaceId", workspace._id),
        )
        .unique();
      if (membership)
        throw new Error("This user already belongs to the workspace");
    }
    const pending = await ctx.db
      .query("workspaceInvitations")
      .withIndex("by_workspace_and_email", (q) =>
        q.eq("workspaceId", workspace._id).eq("email", email),
      )
      .order("desc")
      .take(20);
    const now = Date.now();
    if (
      pending.some(
        (invitation) =>
          invitation.status === "pending" && invitation.expiresAt > now,
      )
    ) {
      throw new Error("A valid invitation has already been sent to this email");
    }

    const randomBytes = crypto.getRandomValues(new Uint8Array(32));
    const token = bytesToHex(randomBytes);
    const tokenHash = bytesToHex(
      new Uint8Array(await hashInvitationToken(token)),
    );
    const expiresAt = now + 7 * 24 * 60 * 60 * 1000;
    await ctx.db.insert("workspaceInvitations", {
      workspaceId: workspace._id,
      email,
      role: "staff",
      tokenHash,
      createdBy: userId,
      createdAt: now,
      expiresAt,
      status: "pending",
    });
    return { token, expiresAt };
  },
});

export const getInvitationPreview = query({
  args: { token: v.string(), now: v.number() },
  returns: v.union(
    v.null(),
    v.object({
      workspaceName: v.string(),
      email: v.string(),
      role: v.literal("staff"),
      expiresAt: v.number(),
    }),
  ),
  handler: async (ctx, args) => {
    const tokenHash = bytesToHex(
      new Uint8Array(await hashInvitationToken(args.token)),
    );
    const invitation = await ctx.db
      .query("workspaceInvitations")
      .withIndex("by_token_hash", (q) => q.eq("tokenHash", tokenHash))
      .unique();
    if (
      !invitation ||
      invitation.status !== "pending" ||
      invitation.expiresAt <= args.now
    )
      return null;
    const workspace = await ctx.db.get(invitation.workspaceId);
    if (!workspace || workspace.status !== "active") return null;
    return {
      workspaceName: workspace.name,
      email: invitation.email,
      role: invitation.role,
      expiresAt: invitation.expiresAt,
    };
  },
});

export const acceptWorkspaceInvitation = mutation({
  args: { token: v.string() },
  returns: v.object({ workspaceSlug: v.string(), workspaceName: v.string() }),
  handler: async (ctx, args) => {
    const identity = await ctx.auth.getUserIdentity();
    if (!identity?.email)
      throw new Error("Sign in with the invited email address");
    const email = identity.email.trim().toLowerCase();
    const user = await ctx.db
      .query("users")
      .withIndex("by_token", (q) =>
        q.eq("tokenIdentifier", identity.tokenIdentifier),
      )
      .unique();
    if (!user) throw new Error("Your account profile is not ready yet");

    const tokenHash = bytesToHex(
      new Uint8Array(await hashInvitationToken(args.token)),
    );
    const invitation = await ctx.db
      .query("workspaceInvitations")
      .withIndex("by_token_hash", (q) => q.eq("tokenHash", tokenHash))
      .unique();
    if (
      !invitation ||
      invitation.status !== "pending" ||
      invitation.expiresAt <= Date.now()
    ) {
      throw new Error(
        "This invitation is invalid, expired, or has been revoked",
      );
    }
    if (invitation.email !== email) {
      throw new Error(`This invitation was sent to ${invitation.email}`);
    }
    const workspace = await ctx.db.get(invitation.workspaceId);
    if (!workspace || workspace.status !== "active") {
      throw new Error("This workspace is not currently active");
    }
    const existingMembership = await ctx.db
      .query("workspaceMemberships")
      .withIndex("by_user_and_workspace", (q) =>
        q.eq("userId", user._id).eq("workspaceId", workspace._id),
      )
      .unique();
    if (existingMembership)
      throw new Error("You already belong to this workspace");

    const memberships = await ctx.db
      .query("workspaceMemberships")
      .withIndex("by_workspace", (q) => q.eq("workspaceId", workspace._id))
      .take(100);
    if (memberships.length >= 100) {
      throw new Error("This workspace has reached its team member limit");
    }
    await ctx.db.insert("workspaceMemberships", {
      workspaceId: workspace._id,
      userId: user._id,
      role: "staff",
    });
    await ctx.db.patch(invitation._id, {
      status: "accepted",
      acceptedAt: Date.now(),
      acceptedBy: user._id,
    });
    return { workspaceSlug: workspace.slug, workspaceName: workspace.name };
  },
});

export const revokeWorkspaceInvitation = mutation({
  args: {
    workspaceSlug: v.string(),
    invitationId: v.id("workspaceInvitations"),
  },
  returns: v.null(),
  handler: async (ctx, args) => {
    const { workspace } = await requireWorkspaceAdmin(ctx, args.workspaceSlug);
    const invitation = await ctx.db.get(args.invitationId);
    if (
      !invitation ||
      invitation.workspaceId !== workspace._id ||
      invitation.status !== "pending"
    ) {
      throw new Error("Pending invitation not found");
    }
    await ctx.db.patch(invitation._id, { status: "revoked" });
    return null;
  },
});

async function ensureAnotherWorkspaceAdmin(
  ctx: MutationCtx,
  workspaceId: Doc<"workspaces">["_id"],
) {
  const memberships = await ctx.db
    .query("workspaceMemberships")
    .withIndex("by_workspace", (q) => q.eq("workspaceId", workspaceId))
    .take(100);
  if (
    memberships.filter((membership) => membership.role === "admin").length <= 1
  ) {
    throw new Error("A workspace must keep at least one admin");
  }
}

export const setWorkspaceMemberRole = mutation({
  args: {
    workspaceSlug: v.string(),
    userId: v.id("users"),
    role: v.union(v.literal("admin"), v.literal("staff")),
  },
  returns: v.null(),
  handler: async (ctx, args) => {
    const { workspace } = await requireWorkspaceAdmin(ctx, args.workspaceSlug);
    const membership = await ctx.db
      .query("workspaceMemberships")
      .withIndex("by_user_and_workspace", (q) =>
        q.eq("userId", args.userId).eq("workspaceId", workspace._id),
      )
      .unique();
    if (!membership) throw new Error("Workspace member not found");
    if (membership.role === args.role) return null;
    if (membership.role === "admin" && args.role === "staff") {
      await ensureAnotherWorkspaceAdmin(ctx, workspace._id);
    }
    await ctx.db.patch(membership._id, { role: args.role });
    return null;
  },
});

export const removeWorkspaceMember = mutation({
  args: {
    workspaceSlug: v.string(),
    userId: v.id("users"),
  },
  returns: v.null(),
  handler: async (ctx, args) => {
    const { workspace } = await requireWorkspaceAdmin(ctx, args.workspaceSlug);
    const membership = await ctx.db
      .query("workspaceMemberships")
      .withIndex("by_user_and_workspace", (q) =>
        q.eq("userId", args.userId).eq("workspaceId", workspace._id),
      )
      .unique();
    if (!membership) throw new Error("Workspace member not found");
    if (membership.role === "admin") {
      await ensureAnotherWorkspaceAdmin(ctx, workspace._id);
    }
    await ctx.db.delete(membership._id);
    return null;
  },
});
