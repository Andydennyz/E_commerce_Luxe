import { v } from "convex/values";
import { isAuthorizedAdminUser } from "./adminAccess";
import { mutation, query, type MutationCtx } from "./_generated/server";
import { findWorkspaceBySlug, requireWorkspaceStaff } from "./workspaceAccess";
import type { Id } from "./_generated/dataModel";

const socialPlatformValidator = v.union(
  v.literal("Instagram"),
  v.literal("Facebook"),
  v.literal("YouTube"),
  v.literal("X"),
  v.literal("TikTok"),
  v.literal("LinkedIn"),
  v.literal("Pinterest"),
  v.literal("WhatsApp"),
);

async function requireAdmin(ctx: MutationCtx, workspaceSlug?: string) {
  if (workspaceSlug) {
    return (await requireWorkspaceStaff(ctx, workspaceSlug)).workspace._id;
  }
  const identity = await ctx.auth.getUserIdentity();
  if (!identity) throw new Error("Unauthorized");

  const user = await ctx.db
    .query("users")
    .withIndex("by_token", (q) =>
      q.eq("tokenIdentifier", identity.tokenIdentifier),
    )
    .unique();
  if (!isAuthorizedAdminUser(user, identity.email))
    throw new Error("Forbidden");
  return undefined;
}

export const getContent = query({
  args: { workspaceSlug: v.optional(v.string()) },
  returns: v.object({
    content: v.union(
      v.object({
        heroEyebrow: v.string(),
        heroTitle: v.string(),
        heroAccent: v.string(),
        heroIntro: v.string(),
        storyEyebrow: v.string(),
        storyTitle: v.string(),
        storyParagraphs: v.array(v.string()),
        storyImageStorageId: v.union(v.id("_storage"), v.null()),
        storyImageUrl: v.union(v.string(), v.null()),
        stats: v.array(
          v.object({
            value: v.string(),
            label: v.string(),
          }),
        ),
        values: v.array(
          v.object({
            title: v.string(),
            description: v.string(),
          }),
        ),
        ctaTitle: v.string(),
        ctaDescription: v.string(),
      }),
      v.null(),
    ),
    teamInitialized: v.boolean(),
  }),
  handler: async (ctx, args) => {
    const workspace = args.workspaceSlug
      ? await findWorkspaceBySlug(ctx, args.workspaceSlug)
      : null;
    if (args.workspaceSlug && (!workspace || workspace.status !== "active")) {
      return { content: null, teamInitialized: false };
    }
    const content = workspace
      ? await ctx.db
          .query("aboutContent")
          .withIndex("by_workspace_and_key", (q) =>
            q.eq("workspaceId", workspace._id).eq("key", "about"),
          )
          .unique()
      : await ctx.db
          .query("aboutContent")
          .withIndex("by_workspace_and_key", (q) =>
            q.eq("workspaceId", undefined).eq("key", "about"),
          )
          .unique();
    const teamState = workspace
      ? await ctx.db
          .query("aboutTeamState")
          .withIndex("by_workspace_and_key", (q) =>
            q.eq("workspaceId", workspace._id).eq("key", "about"),
          )
          .unique()
      : await ctx.db
          .query("aboutTeamState")
          .withIndex("by_workspace_and_key", (q) =>
            q.eq("workspaceId", undefined).eq("key", "about"),
          )
          .unique();
    if (!content) {
      return {
        content: null,
        teamInitialized: teamState?.teamInitialized ?? false,
      };
    }

    return {
      content: {
        heroEyebrow: content.heroEyebrow,
        heroTitle: content.heroTitle,
        heroAccent: content.heroAccent,
        heroIntro: content.heroIntro,
        storyEyebrow: content.storyEyebrow,
        storyTitle: content.storyTitle,
        storyParagraphs: content.storyParagraphs,
        storyImageStorageId: content.storyImageStorageId ?? null,
        storyImageUrl: content.storyImageStorageId
          ? await ctx.storage.getUrl(content.storyImageStorageId)
          : null,
        stats: content.stats,
        values: content.values,
        ctaTitle: content.ctaTitle,
        ctaDescription: content.ctaDescription,
      },
      teamInitialized: teamState?.teamInitialized ?? false,
    };
  },
});

export const listTeamMembers = query({
  args: { workspaceSlug: v.optional(v.string()) },
  returns: v.array(
    v.object({
      _id: v.id("aboutTeamMembers"),
      name: v.string(),
      role: v.string(),
      bio: v.string(),
      imageStorageId: v.union(v.id("_storage"), v.null()),
      imageUrl: v.union(v.string(), v.null()),
      order: v.number(),
    }),
  ),
  handler: async (ctx, args) => {
    const workspace = args.workspaceSlug
      ? await findWorkspaceBySlug(ctx, args.workspaceSlug)
      : null;
    if (args.workspaceSlug && (!workspace || workspace.status !== "active")) return [];
    const members = workspace
      ? await ctx.db
          .query("aboutTeamMembers")
          .withIndex("by_workspace_and_order", (q) => q.eq("workspaceId", workspace._id))
          .take(30)
      : await ctx.db
          .query("aboutTeamMembers")
          .withIndex("by_workspace_and_order", (q) =>
            q.eq("workspaceId", undefined),
          )
          .take(30);
    return await Promise.all(
      members.map(async (member) => ({
        _id: member._id,
        name: member.name,
        role: member.role,
        bio: member.bio,
        imageStorageId: member.imageStorageId ?? null,
        imageUrl: member.imageStorageId
          ? await ctx.storage.getUrl(member.imageStorageId)
          : null,
        order: member.order,
      })),
    );
  },
});

export const saveContent = mutation({
  args: {
    heroEyebrow: v.string(),
    heroTitle: v.string(),
    heroAccent: v.string(),
    heroIntro: v.string(),
    storyEyebrow: v.string(),
    storyTitle: v.string(),
    storyParagraphs: v.array(v.string()),
    stats: v.array(
      v.object({
        value: v.string(),
        label: v.string(),
      }),
    ),
    values: v.array(
      v.object({
        title: v.string(),
        description: v.string(),
      }),
    ),
    ctaTitle: v.string(),
    ctaDescription: v.string(),
    storyImageStorageId: v.optional(v.union(v.id("_storage"), v.null())),
    workspaceSlug: v.optional(v.string()),
  },
  returns: v.null(),
  handler: async (ctx, args) => {
    const workspaceId = await requireAdmin(ctx, args.workspaceSlug);
    if (
      args.storyParagraphs.length > 12 ||
      args.stats.length > 6 ||
      args.values.length > 8
    ) {
      throw new Error(
        "About content allows at most 12 story paragraphs, 6 stats, and 8 values",
      );
    }

    const current = workspaceId
      ? await ctx.db
          .query("aboutContent")
          .withIndex("by_workspace_and_key", (q) =>
            q.eq("workspaceId", workspaceId).eq("key", "about"),
          )
          .unique()
      : await ctx.db
          .query("aboutContent")
          .withIndex("by_workspace_and_key", (q) =>
            q.eq("workspaceId", undefined).eq("key", "about"),
          )
          .unique();
    const { storyImageStorageId, workspaceSlug: _workspaceSlug, ...content } = args;

    if (current) {
      await ctx.db.patch(current._id, {
        ...content,
        ...(storyImageStorageId !== undefined
          ? { storyImageStorageId: storyImageStorageId ?? undefined }
          : {}),
      });
    } else {
      await ctx.db.insert("aboutContent", {
        ...(workspaceId ? { workspaceId } : {}),
        key: "about",
        ...content,
        ...(storyImageStorageId ? { storyImageStorageId } : {}),
      });
    }
    return null;
  },
});

export const saveTeamMember = mutation({
  args: {
    id: v.optional(v.id("aboutTeamMembers")),
    name: v.string(),
    role: v.string(),
    bio: v.string(),
    imageStorageId: v.optional(v.union(v.id("_storage"), v.null())),
    order: v.number(),
    workspaceSlug: v.optional(v.string()),
  },
  returns: v.id("aboutTeamMembers"),
  handler: async (ctx, args) => {
    const workspaceId = await requireAdmin(ctx, args.workspaceSlug);
    const { id, imageStorageId, workspaceSlug: _workspaceSlug, ...fields } = args;

    if (id) {
      const current = await ctx.db.get(id);
      if (current?.workspaceId !== workspaceId) {
        throw new Error("Team member does not belong to this workspace");
      }
      await ctx.db.patch(id, {
        ...fields,
        ...(imageStorageId !== undefined
          ? { imageStorageId: imageStorageId ?? undefined }
          : {}),
      });
      return id;
    }

    const currentMembers = workspaceId
      ? await ctx.db
          .query("aboutTeamMembers")
          .withIndex("by_workspace_and_order", (q) => q.eq("workspaceId", workspaceId))
          .take(30)
      : await ctx.db
          .query("aboutTeamMembers")
          .withIndex("by_workspace_and_order", (q) =>
            q.eq("workspaceId", undefined),
          )
          .take(30);
    if (currentMembers.length >= 30) {
      throw new Error("About team can contain at most 30 members");
    }

    return await ctx.db.insert("aboutTeamMembers", {
      ...(workspaceId ? { workspaceId } : {}),
      ...fields,
      ...(imageStorageId ? { imageStorageId } : {}),
    });
  },
});

export const replaceTeamMembers = mutation({
  args: {
    workspaceSlug: v.optional(v.string()),
    members: v.array(
      v.object({
        name: v.string(),
        role: v.string(),
        bio: v.string(),
        imageStorageId: v.optional(v.id("_storage")),
        order: v.number(),
      }),
    ),
  },
  returns: v.null(),
  handler: async (ctx, args) => {
    const workspaceId = await requireAdmin(ctx, args.workspaceSlug);
    if (args.members.length > 30) {
      throw new Error("About team can contain at most 30 members");
    }

    const currentMembers = workspaceId
      ? await ctx.db
          .query("aboutTeamMembers")
          .withIndex("by_workspace_and_order", (q) => q.eq("workspaceId", workspaceId))
          .take(31)
      : await ctx.db
          .query("aboutTeamMembers")
          .withIndex("by_workspace_and_order", (q) =>
            q.eq("workspaceId", undefined),
          )
          .take(31);
    if (currentMembers.length > 30) {
      throw new Error("Existing About team exceeds the replacement limit");
    }

    for (const member of currentMembers) {
      await ctx.db.delete(member._id);
    }
    for (const member of args.members) {
      await ctx.db.insert("aboutTeamMembers", {
        ...(workspaceId ? { workspaceId } : {}),
        ...member,
      });
    }
    const state = workspaceId
      ? await ctx.db
          .query("aboutTeamState")
          .withIndex("by_workspace_and_key", (q) =>
            q.eq("workspaceId", workspaceId).eq("key", "about"),
          )
          .unique()
      : await ctx.db
          .query("aboutTeamState")
          .withIndex("by_workspace_and_key", (q) =>
            q.eq("workspaceId", undefined).eq("key", "about"),
          )
          .unique();
    if (state) {
      await ctx.db.patch(state._id, { teamInitialized: true });
    } else {
      await ctx.db.insert("aboutTeamState", {
        ...(workspaceId ? { workspaceId } : {}),
        key: "about",
        teamInitialized: true,
      });
    }
    return null;
  },
});

export const removeTeamMember = mutation({
  args: { id: v.id("aboutTeamMembers"), workspaceSlug: v.optional(v.string()) },
  returns: v.null(),
  handler: async (ctx, args) => {
    const workspaceId = await requireAdmin(ctx, args.workspaceSlug);
    const member = await ctx.db.get(args.id);
    if (member?.workspaceId !== workspaceId) {
      throw new Error("Team member does not belong to this workspace");
    }
    await ctx.db.delete(args.id);
    return null;
  },
});

export const listSocialLinks = query({
  args: { workspaceSlug: v.optional(v.string()) },
  returns: v.array(
    v.object({
      platform: socialPlatformValidator,
      url: v.string(),
      order: v.number(),
      active: v.boolean(),
    }),
  ),
  handler: async (ctx, args) => {
    if (args.workspaceSlug) {
      const workspace = await findWorkspaceBySlug(ctx, args.workspaceSlug);
      if (!workspace || workspace.status !== "active") return [];
      const links = await ctx.db
        .query("aboutSocialLinks")
        .withIndex("by_workspace_and_order", (q) => q.eq("workspaceId", workspace._id))
        .take(8);
      return links.map(({ platform, url, order, active }) => ({
        platform,
        url,
        order,
        active,
      }));
    }
    const links = await ctx.db
      .query("aboutSocialLinks")
      .withIndex("by_workspace_and_order", (q) =>
        q.eq("workspaceId", undefined),
      )
      .take(8);
    return links.map(({ platform, url, order, active }) => ({
      platform,
      url,
      order,
      active,
    }));
  },
});

export const saveSocialLink = mutation({
  args: {
    platform: socialPlatformValidator,
    url: v.string(),
    order: v.number(),
    active: v.boolean(),
    workspaceSlug: v.optional(v.string()),
  },
  returns: v.id("aboutSocialLinks"),
  handler: async (ctx, args) => {
    const workspaceId = await requireAdmin(ctx, args.workspaceSlug);
    let parsedUrl: URL;
    try {
      parsedUrl = new URL(args.url);
    } catch {
      throw new Error("Social link URL must be an absolute HTTP or HTTPS URL");
    }
    if (parsedUrl.protocol !== "http:" && parsedUrl.protocol !== "https:") {
      throw new Error("Social link URL must use the http: or https: protocol");
    }

    const current = workspaceId
      ? await ctx.db
          .query("aboutSocialLinks")
          .withIndex("by_workspace_and_platform", (q) =>
            q.eq("workspaceId", workspaceId).eq("platform", args.platform),
          )
          .unique()
      : await ctx.db
          .query("aboutSocialLinks")
          .withIndex("by_workspace_and_platform", (q) =>
            q.eq("workspaceId", undefined).eq("platform", args.platform),
          )
          .unique();
    const { workspaceSlug: _workspaceSlug, ...fields } = args;
    if (current) {
      await ctx.db.patch(current._id, fields);
      return current._id;
    }
    return await ctx.db.insert("aboutSocialLinks", {
      ...(workspaceId ? { workspaceId } : {}),
      ...fields,
    });
  },
});

export const removeSocialLink = mutation({
  args: { platform: socialPlatformValidator, workspaceSlug: v.optional(v.string()) },
  returns: v.null(),
  handler: async (ctx, args) => {
    const workspaceId = await requireAdmin(ctx, args.workspaceSlug);
    const current = workspaceId
      ? await ctx.db
          .query("aboutSocialLinks")
          .withIndex("by_workspace_and_platform", (q) =>
            q.eq("workspaceId", workspaceId).eq("platform", args.platform),
          )
          .unique()
      : await ctx.db
          .query("aboutSocialLinks")
          .withIndex("by_workspace_and_platform", (q) =>
            q.eq("workspaceId", undefined).eq("platform", args.platform),
          )
          .unique();
    if (current) await ctx.db.delete(current._id);
    return null;
  },
});
