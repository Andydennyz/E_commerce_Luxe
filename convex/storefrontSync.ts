import { paginationOptsValidator } from "convex/server";
import { v } from "convex/values";
import { internal } from "./_generated/api";
import {
  internalAction,
  internalMutation,
  internalQuery,
  mutation,
  query,
} from "./_generated/server";
import type { MutationCtx, QueryCtx } from "./_generated/server";
import type { Doc, Id } from "./_generated/dataModel";
import { isPlatformAdminUser } from "./adminAccess";

export type StorefrontEntity = "workspace" | "category" | "product";

type StorefrontJob = Doc<"storefrontSyncJobs">;

const entityValidator = v.union(
  v.literal("workspace"),
  v.literal("category"),
  v.literal("product"),
);
const workspaceIdValidator = v.union(v.id("workspaces"), v.null());
const MAX_ATTEMPTS = 8;

export async function enqueueStorefrontSync(
  ctx: MutationCtx,
  entity: StorefrontEntity,
  entityId: string,
  operation: "upsert" | "delete",
  workspaceId: Id<"workspaces"> | null,
) {
  const jobId = await ctx.db.insert("storefrontSyncJobs", {
    entity,
    entityId,
    operation,
    workspaceId,
    attempts: 0,
  });
  await ctx.scheduler.runAfter(0, internal.storefrontSync.dispatch, { jobId });
}

async function requirePlatformAdmin(ctx: QueryCtx | MutationCtx) {
  const identity = await ctx.auth.getUserIdentity();
  if (!identity) throw new Error("Unauthorized");
  const user = await ctx.db
    .query("users")
    .withIndex("by_token", (q) =>
      q.eq("tokenIdentifier", identity.tokenIdentifier),
    )
    .unique();
  if (!isPlatformAdminUser(user, identity.email)) throw new Error("Forbidden");
}

export const getJobAndRecord = internalQuery({
  args: { jobId: v.id("storefrontSyncJobs") },
  returns: v.any(),
  handler: async (ctx, { jobId }) => {
    const job = await ctx.db.get(jobId);
    if (!job) return null;

    let document:
      Doc<"workspaces"> | Doc<"categories"> | Doc<"products"> | null = null;
    if (job.entity === "workspace") {
      document = await ctx.db.get(job.entityId as Id<"workspaces">);
    } else if (job.entity === "category") {
      document = await ctx.db.get(job.entityId as Id<"categories">);
    } else {
      document = await ctx.db.get(job.entityId as Id<"products">);
    }

    if (!document) {
      return {
        job,
        operation: "delete" as const,
        id: job.entityId,
        workspaceId: job.workspaceId,
      };
    }

    let workspaceSlug: string | null = null;
    let workspaceId: Id<"workspaces"> | null = null;
    if (job.entity === "workspace") {
      const workspace = document as Doc<"workspaces">;
      workspaceSlug = workspace.isDefault ? null : workspace.slug;
    } else {
      const row = document as Doc<"categories"> | Doc<"products">;
      workspaceId = row.workspaceId ?? null;
      if (row.workspaceId) {
        const workspace = await ctx.db.get(row.workspaceId);
        workspaceSlug = workspace?.slug ?? null;
      }
    }

    const record = {
      ...document,
      workspaceId,
      workspaceSlug,
    };
    return {
      job,
      operation: "upsert" as const,
      id: document._id,
      workspaceId,
      record,
    };
  },
});

export const completeJob = internalMutation({
  args: { jobId: v.id("storefrontSyncJobs") },
  returns: v.null(),
  handler: async (ctx, { jobId }) => {
    const job = await ctx.db.get(jobId);
    if (job) await ctx.db.delete(jobId);
    return null;
  },
});

export const retryJob = internalMutation({
  args: {
    jobId: v.id("storefrontSyncJobs"),
    error: v.string(),
  },
  returns: v.null(),
  handler: async (ctx, { jobId, error }) => {
    const job = await ctx.db.get(jobId);
    if (!job) return null;
    const attempts = job.attempts + 1;
    const failed = attempts >= MAX_ATTEMPTS;
    await ctx.db.patch(jobId, {
      attempts,
      lastError: error.slice(0, 1000),
      failed,
    });
    if (failed) {
      console.error("Storefront D1 sync reached its retry limit", {
        jobId,
        entity: job.entity,
        entityId: job.entityId,
        attempts,
      });
    } else {
      const delayMs = Math.min(60_000 * 2 ** (attempts - 1), 60 * 60_000);
      await ctx.scheduler.runAfter(delayMs, internal.storefrontSync.dispatch, {
        jobId,
      });
    }
    return null;
  },
});

export const dispatch = internalAction({
  args: { jobId: v.id("storefrontSyncJobs") },
  returns: v.null(),
  handler: async (ctx, { jobId }) => {
    const sync = (await ctx.runQuery(internal.storefrontSync.getJobAndRecord, {
      jobId,
    })) as {
      job: StorefrontJob;
      operation: "upsert" | "delete";
      id: string;
      workspaceId: Id<"workspaces"> | null;
      record?: Record<string, unknown>;
    } | null;
    if (!sync) return null;

    try {
      const url = process.env.STOREFRONT_D1_SYNC_URL;
      const secret = process.env.STOREFRONT_D1_SYNC_SECRET;
      if (!url || !secret) {
        throw new Error(
          "STOREFRONT_D1_SYNC_URL and STOREFRONT_D1_SYNC_SECRET must be configured",
        );
      }

      const payload =
        sync.operation === "upsert"
          ? {
              entity: sync.job.entity,
              operation: "upsert",
              record: sync.record,
            }
          : {
              entity: sync.job.entity,
              operation: "delete",
              id: sync.id,
              workspaceId: sync.workspaceId,
            };
      const response = await fetch(url, {
        method: "POST",
        headers: {
          Authorization: `Bearer ${secret}`,
          "Content-Type": "application/json",
        },
        body: JSON.stringify(payload),
      });
      if (!response.ok) {
        throw new Error(
          `Cloudflare D1 endpoint returned HTTP ${response.status}`,
        );
      }
      await ctx.runMutation(internal.storefrontSync.completeJob, { jobId });
    } catch (error) {
      const message = error instanceof Error ? error.message : String(error);
      console.error("Storefront D1 sync request failed", {
        jobId,
        entity: sync.job.entity,
        entityId: sync.job.entityId,
        message,
      });
      await ctx.runMutation(internal.storefrontSync.retryJob, {
        jobId,
        error: message,
      });
    }
    return null;
  },
});

export const listFailedJobs = query({
  args: {},
  returns: v.array(
    v.object({
      _id: v.id("storefrontSyncJobs"),
      entity: entityValidator,
      entityId: v.string(),
      operation: v.union(v.literal("upsert"), v.literal("delete")),
      attempts: v.number(),
      lastError: v.union(v.string(), v.null()),
    }),
  ),
  handler: async (ctx) => {
    await requirePlatformAdmin(ctx);
    const jobs = await ctx.db
      .query("storefrontSyncJobs")
      .withIndex("by_failed", (q) => q.eq("failed", true))
      .take(50);
    return jobs.map((job) => ({
      _id: job._id,
      entity: job.entity,
      entityId: job.entityId,
      operation: job.operation,
      attempts: job.attempts,
      lastError: job.lastError ?? null,
    }));
  },
});

export const retryFailedJob = mutation({
  args: { jobId: v.id("storefrontSyncJobs") },
  returns: v.null(),
  handler: async (ctx, { jobId }) => {
    await requirePlatformAdmin(ctx);
    const job = await ctx.db.get(jobId);
    if (!job || !job.failed) throw new Error("Failed sync job not found");
    await ctx.db.patch(jobId, {
      attempts: 0,
      failed: undefined,
      lastError: undefined,
    });
    await ctx.scheduler.runAfter(0, internal.storefrontSync.dispatch, {
      jobId,
    });
    return null;
  },
});

export const getBackfillPage = internalQuery({
  args: {
    entity: entityValidator,
    paginationOpts: paginationOptsValidator,
  },
  returns: v.any(),
  handler: async (ctx, { entity, paginationOpts }) => {
    if (entity === "workspace") {
      return await ctx.db.query("workspaces").paginate(paginationOpts);
    }
    if (entity === "category") {
      return await ctx.db.query("categories").paginate(paginationOpts);
    }
    return await ctx.db.query("products").paginate(paginationOpts);
  },
});

export const enqueueBackfillPage = internalMutation({
  args: {
    entity: entityValidator,
    records: v.array(
      v.object({
        entityId: v.string(),
        workspaceId: workspaceIdValidator,
      }),
    ),
  },
  returns: v.null(),
  handler: async (ctx, { entity, records }) => {
    for (const record of records) {
      await enqueueStorefrontSync(
        ctx,
        entity,
        record.entityId,
        "upsert",
        record.workspaceId,
      );
    }
    return null;
  },
});

export const backfillPage = internalAction({
  args: {
    entity: entityValidator,
    paginationOpts: paginationOptsValidator,
  },
  returns: v.null(),
  handler: async (ctx, args) => {
    const page = (await ctx.runQuery(
      internal.storefrontSync.getBackfillPage,
      args,
    )) as {
      page: Array<Doc<"workspaces"> | Doc<"categories"> | Doc<"products">>;
      isDone: boolean;
      continueCursor: string;
    };
    await ctx.runMutation(internal.storefrontSync.enqueueBackfillPage, {
      entity: args.entity,
      records: page.page.map((record) => ({
        entityId: record._id,
        workspaceId:
          "workspaceId" in record ? (record.workspaceId ?? null) : null,
      })),
    });

    if (!page.isDone) {
      await ctx.scheduler.runAfter(0, internal.storefrontSync.backfillPage, {
        entity: args.entity,
        paginationOpts: {
          numItems: args.paginationOpts.numItems,
          cursor: page.continueCursor,
        },
      });
      return null;
    }

    const nextEntity =
      args.entity === "workspace"
        ? "category"
        : args.entity === "category"
          ? "product"
          : null;
    if (nextEntity) {
      await ctx.scheduler.runAfter(0, internal.storefrontSync.backfillPage, {
        entity: nextEntity,
        paginationOpts: {
          numItems: args.paginationOpts.numItems,
          cursor: null,
        },
      });
    }
    return null;
  },
});

export const startBackfill = mutation({
  args: {},
  returns: v.null(),
  handler: async (ctx) => {
    await requirePlatformAdmin(ctx);
    await ctx.scheduler.runAfter(0, internal.storefrontSync.backfillPage, {
      entity: "workspace",
      paginationOpts: { numItems: 25, cursor: null },
    });
    return null;
  },
});
