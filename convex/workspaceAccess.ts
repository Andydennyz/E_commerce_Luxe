import { ConvexError } from "convex/values";
import type { MutationCtx, QueryCtx } from "./_generated/server";
import type { Doc, Id } from "./_generated/dataModel";
import { isAuthorizedAdminUser } from "./adminAccess";

type WorkspaceCtx = QueryCtx | MutationCtx;

export async function findWorkspaceBySlug(ctx: WorkspaceCtx, slug: string) {
  return await ctx.db
    .query("workspaces")
    .withIndex("by_slug", (q) => q.eq("slug", slug))
    .unique();
}

async function requireWorkspaceRole(
  ctx: WorkspaceCtx,
  slug: string,
): Promise<{ workspace: Doc<"workspaces">; userId: Id<"users"> }> {
  const identity = await ctx.auth.getUserIdentity();
  if (!identity) {
    throw new ConvexError({ code: "UNAUTHENTICATED", message: "Not authenticated" });
  }

  const user = await ctx.db
    .query("users")
    .withIndex("by_token", (q) => q.eq("tokenIdentifier", identity.tokenIdentifier))
    .unique();
  if (!user) {
    throw new ConvexError({ code: "FORBIDDEN", message: "User profile not found" });
  }
  if (!isAuthorizedAdminUser(user, identity.email)) {
    throw new ConvexError({
      code: "FORBIDDEN",
      message: "This email is not authorized for admin access",
    });
  }

  const workspace = await findWorkspaceBySlug(ctx, slug);
  if (!workspace || workspace.status !== "active") {
    throw new ConvexError({ code: "NOT_FOUND", message: "Workspace is unavailable" });
  }

  return { workspace, userId: user._id };
}

export async function requireWorkspaceAdmin(
  ctx: MutationCtx,
  slug: string,
): Promise<{ workspace: Doc<"workspaces">; userId: Id<"users"> }> {
  return await requireWorkspaceRole(ctx, slug);
}

export async function requireWorkspaceAdminQuery(
  ctx: QueryCtx,
  slug: string,
): Promise<{ workspace: Doc<"workspaces">; userId: Id<"users"> }> {
  return await requireWorkspaceRole(ctx, slug);
}

export async function requireWorkspaceStaff(
  ctx: MutationCtx,
  slug: string,
): Promise<{ workspace: Doc<"workspaces">; userId: Id<"users"> }> {
  return await requireWorkspaceRole(ctx, slug);
}

export async function requireWorkspaceStaffQuery(
  ctx: QueryCtx,
  slug: string,
): Promise<{ workspace: Doc<"workspaces">; userId: Id<"users"> }> {
  return await requireWorkspaceRole(ctx, slug);
}
