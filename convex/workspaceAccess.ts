import { ConvexError } from "convex/values";
import type { MutationCtx, QueryCtx } from "./_generated/server";
import type { Doc, Id } from "./_generated/dataModel";
import {
  isAuthorizedAdminEmail,
  isAuthorizedAdminUser,
  isPlatformAdminUser,
} from "./adminAccess";

type WorkspaceCtx = QueryCtx | MutationCtx;
type WorkspaceRole = "admin" | "staff";

export async function findWorkspaceBySlug(ctx: WorkspaceCtx, slug: string) {
  return await ctx.db
    .query("workspaces")
    .withIndex("by_slug", (q) => q.eq("slug", slug))
    .unique();
}

export async function ensureDefaultWorkspaceAdmin(
  ctx: MutationCtx,
  workspaceId: Id<"workspaces">,
  user: Pick<Doc<"users">, "_id" | "email">,
) {
  if (!isAuthorizedAdminEmail(user.email)) return;
  const membership = await ctx.db
    .query("workspaceMemberships")
    .withIndex("by_user_and_workspace", (q) =>
      q.eq("userId", user._id).eq("workspaceId", workspaceId),
    )
    .unique();
  if (!membership) {
    await ctx.db.insert("workspaceMemberships", {
      workspaceId,
      userId: user._id,
      role: "admin",
    });
  } else if (membership.role !== "admin") {
    await ctx.db.patch(membership._id, { role: "admin" });
  }
}

async function requireWorkspaceRole(
  ctx: WorkspaceCtx,
  slug: string,
  allowedRoles: readonly WorkspaceRole[],
): Promise<{ workspace: Doc<"workspaces">; userId: Id<"users"> }> {
  const identity = await ctx.auth.getUserIdentity();
  if (!identity) {
    throw new ConvexError({
      code: "UNAUTHENTICATED",
      message: "Not authenticated",
    });
  }

  const user = await ctx.db
    .query("users")
    .withIndex("by_token", (q) =>
      q.eq("tokenIdentifier", identity.tokenIdentifier),
    )
    .unique();
  if (!user) {
    throw new ConvexError({
      code: "FORBIDDEN",
      message: "User profile not found",
    });
  }
  const workspace = await findWorkspaceBySlug(ctx, slug);
  if (!workspace || workspace.status !== "active") {
    throw new ConvexError({
      code: "NOT_FOUND",
      message: "Workspace is unavailable",
    });
  }

  const isPlatformAdmin = isPlatformAdminUser(user, identity.email);
  const isDefaultWorkspaceAdmin =
    workspace.slug === "pd-stores" &&
    isAuthorizedAdminUser(user, identity.email);
  if (!isPlatformAdmin && !isDefaultWorkspaceAdmin) {
    const membership = await ctx.db
      .query("workspaceMemberships")
      .withIndex("by_user_and_workspace", (q) =>
        q.eq("userId", user._id).eq("workspaceId", workspace._id),
      )
      .unique();
    if (!membership || !allowedRoles.includes(membership.role)) {
      throw new ConvexError({
        code: "FORBIDDEN",
        message: "You do not have the required role in this workspace",
      });
    }
  }

  return { workspace, userId: user._id };
}

export async function requireWorkspaceAdmin(
  ctx: MutationCtx,
  slug: string,
): Promise<{ workspace: Doc<"workspaces">; userId: Id<"users"> }> {
  return await requireWorkspaceRole(ctx, slug, ["admin"]);
}

export async function requireWorkspaceAdminQuery(
  ctx: QueryCtx,
  slug: string,
): Promise<{ workspace: Doc<"workspaces">; userId: Id<"users"> }> {
  return await requireWorkspaceRole(ctx, slug, ["admin"]);
}

export async function requireWorkspaceStaff(
  ctx: MutationCtx,
  slug: string,
): Promise<{ workspace: Doc<"workspaces">; userId: Id<"users"> }> {
  return await requireWorkspaceRole(ctx, slug, ["admin", "staff"]);
}

export async function requireWorkspaceStaffQuery(
  ctx: QueryCtx,
  slug: string,
): Promise<{ workspace: Doc<"workspaces">; userId: Id<"users"> }> {
  return await requireWorkspaceRole(ctx, slug, ["admin", "staff"]);
}
