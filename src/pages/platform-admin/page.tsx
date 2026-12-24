import { useEffect, useState } from "react";
import {
  Authenticated,
  Unauthenticated,
  useMutation,
  useQuery,
} from "convex/react";
import { Link } from "react-router-dom";
import { toast } from "sonner";
import {
  Activity,
  Archive,
  ArrowUpRight,
  Building2,
  Check,
  ChevronDown,
  Clock3,
  ExternalLink,
  History,
  Pencil,
  RotateCcw,
  Shield,
  Store,
  UserRoundCog,
  X,
  CalendarClock,
  Zap,
  Plus,
  Trash2,
  DatabaseBackup,
  Copy,
} from "lucide-react";
import { api } from "@/convex/_generated/api.js";
import type { Id } from "@/convex/_generated/dataModel.d.ts";
import GlassCard from "@/components/glass-card.tsx";
import PlatformDiagnosticLogs from "@/components/platform-diagnostic-logs.tsx";
import { Skeleton } from "@/components/ui/skeleton.tsx";
import { SignInButton } from "@/components/ui/signin.tsx";
import {
  AlertDialog,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
} from "@/components/ui/alert-dialog.tsx";

function CreateWorkspacePanel({
  onCreate,
}: {
  onCreate: (
    name: string,
    email: string,
  ) => Promise<{ workspaceId: Id<"workspaces">; slug: string }>;
}) {
  const [name, setName] = useState("");
  const [email, setEmail] = useState("");
  const [creating, setCreating] = useState(false);
  const [createdLink, setCreatedLink] = useState("");

  const submit = async (event: React.FormEvent) => {
    event.preventDefault();
    setCreating(true);
    try {
      const created = await onCreate(name, email);
      const link = `${window.location.origin}/store/${created.slug}`;
      setCreatedLink(link);
      setName("");
      setEmail("");
      toast.success("Workspace created and assigned to the email");
    } catch (error) {
      toast.error(
        error instanceof Error ? error.message : "Unable to create workspace",
      );
    } finally {
      setCreating(false);
    }
  };

  const copyLink = async () => {
    try {
      await navigator.clipboard.writeText(createdLink);
      toast.success("Workspace link copied");
    } catch {
      toast.error("Unable to copy the workspace link");
    }
  };

  return (
    <GlassCard className="p-6">
      <div className="flex items-center gap-3 mb-4">
        <Plus className="w-5 h-5 text-primary" />
        <h2 className="text-lg font-black uppercase tracking-widest">
          Create workspace for client
        </h2>
      </div>
      <form
        onSubmit={submit}
        className="grid gap-3 md:grid-cols-[1fr_1fr_auto]"
      >
        <input
          required
          minLength={2}
          maxLength={60}
          value={name}
          onChange={(event) => setName(event.target.value)}
          placeholder="Workspace name"
          className="bg-secondary border border-border rounded-sm px-3 py-2.5 text-sm outline-none focus:border-primary"
        />
        <input
          required
          type="email"
          value={email}
          onChange={(event) => setEmail(event.target.value)}
          placeholder="Client email"
          className="bg-secondary border border-border rounded-sm px-3 py-2.5 text-sm outline-none focus:border-primary"
        />
        <button
          type="submit"
          disabled={creating}
          className="px-4 py-2.5 bg-primary text-primary-foreground rounded-sm text-xs uppercase tracking-wider disabled:opacity-50"
        >
          {creating ? "Creating..." : "Create workspace"}
        </button>
      </form>
      {createdLink && (
        <div className="mt-4 flex flex-col sm:flex-row gap-2 items-start sm:items-center">
          <a
            href={createdLink}
            target="_blank"
            rel="noreferrer"
            className="text-sm text-primary break-all"
          >
            {createdLink}
          </a>
          <button
            type="button"
            onClick={() => void copyLink()}
            className="inline-flex items-center gap-1 px-3 py-2 border border-primary/30 text-primary rounded-sm text-xs uppercase"
          >
            <Copy className="w-3.5 h-3.5" /> Copy link
          </button>
        </div>
      )}
    </GlassCard>
  );
}

function WorkspaceBackupsPanel({
  onRestore,
  onPermanentDelete,
  onResume,
}: {
  onRestore: (
    backupId: Id<"workspaceBackups">,
    name: string,
    slug: string,
  ) => Promise<{ workspaceId: Id<"workspaces">; slug: string }>;
  onPermanentDelete: (
    backupId: Id<"workspaceBackups">,
    expectedName: string,
  ) => Promise<null>;
  onResume: (backupId: Id<"workspaceBackups">) => Promise<null>;
}) {
  const backups = useQuery(api.workspaces.listWorkspaceBackups);
  const [workingId, setWorkingId] = useState<Id<"workspaceBackups"> | null>(
    null,
  );
  const [restoreTarget, setRestoreTarget] = useState<{
    backupId: Id<"workspaceBackups">;
    originalName: string;
  } | null>(null);
  const [restoreName, setRestoreName] = useState("");
  const [restoreSlug, setRestoreSlug] = useState("");
  const [permanentDeleteTarget, setPermanentDeleteTarget] = useState<{
    backupId: Id<"workspaceBackups">;
    originalName: string;
  } | null>(null);
  const [permanentDeleteConfirmation, setPermanentDeleteConfirmation] =
    useState("");

  const restore = (
    backupId: Id<"workspaceBackups">,
    originalName: string,
    originalSlug: string,
  ) => {
    setRestoreTarget({ backupId, originalName });
    setRestoreName(`${originalName} Restored`);
    setRestoreSlug(`${originalSlug}-restored`);
  };

  const confirmRestore = async (event: React.FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    const target = restoreTarget;
    if (!target || !restoreName.trim() || !restoreSlug.trim()) return;

    const name = restoreName.trim();
    const slug = restoreSlug.trim();
    setWorkingId(target.backupId);
    try {
      await onRestore(target.backupId, name, slug);
      toast.success("Workspace restored from backup");
      setRestoreTarget(null);
    } catch (error) {
      toast.error(
        error instanceof Error ? error.message : "Unable to restore workspace",
      );
    } finally {
      setWorkingId(null);
    }
  };

  const permanentlyDelete = (
    backupId: Id<"workspaceBackups">,
    originalName: string,
  ) => {
    setPermanentDeleteTarget({ backupId, originalName });
    setPermanentDeleteConfirmation("");
  };

  const confirmPermanentDelete = async (
    event: React.FormEvent<HTMLFormElement>,
  ) => {
    event.preventDefault();
    const target = permanentDeleteTarget;
    if (!target || permanentDeleteConfirmation.trim() !== target.originalName) {
      return;
    }

    setWorkingId(target.backupId);
    try {
      await onPermanentDelete(target.backupId, target.originalName);
      toast.success("Backup permanently deleted");
      setPermanentDeleteTarget(null);
      setPermanentDeleteConfirmation("");
    } catch (error) {
      toast.error(
        error instanceof Error
          ? error.message
          : "Unable to permanently delete backup",
      );
    } finally {
      setWorkingId(null);
    }
  };

  const resumePreparation = async (backupId: Id<"workspaceBackups">) => {
    setWorkingId(backupId);
    try {
      await onResume(backupId);
      toast.success("Workspace backup preparation resumed");
    } catch (error) {
      toast.error(
        error instanceof Error
          ? error.message
          : "Unable to resume workspace backup preparation",
      );
    } finally {
      setWorkingId(null);
    }
  };

  return (
    <section className="space-y-4">
      <div className="flex items-center gap-3">
        <DatabaseBackup className="w-5 h-5 text-primary" />
        <h2 className="text-lg font-black uppercase tracking-widest">
          Deleted workspace backups
        </h2>
      </div>
      {backups === undefined ? (
        <Skeleton className="h-32 w-full" />
      ) : backups.length === 0 ? (
        <GlassCard className="p-6 text-sm text-muted-foreground">
          No deleted workspace backups.
        </GlassCard>
      ) : (
        backups.map((backup) => (
          <GlassCard key={backup._id} className="p-5">
            <div className="flex flex-col md:flex-row md:items-center gap-4">
              <div className="flex-1 min-w-0">
                <p className="font-bold">{backup.originalName}</p>
                <p className="text-xs text-muted-foreground">
                  /store/{backup.originalSlug} ·{" "}
                  {backup.ownerEmail ?? "No owner email"}
                </p>
                <p className="mt-1 text-xs text-muted-foreground">
                  Deleted {new Date(backup.deletedAt).toLocaleString()}
                </p>
                {backup.restoredAt && (
                  <p className="mt-1 text-xs text-accent">
                    Restored {new Date(backup.restoredAt).toLocaleString()}
                  </p>
                )}
                {backup.deletionStatus === "deleting" && (
                  <p className="mt-2 inline-flex items-center gap-2 text-xs font-medium text-amber-300">
                    <span className="h-1.5 w-1.5 animate-pulse rounded-full bg-amber-300" />
                    Preparing secure backup...
                  </p>
                )}
                {backup.deletionStatus === "failed" && (
                  <p className="mt-2 text-xs text-destructive">
                    Backup preparation failed
                    {backup.deletionError ? `: ${backup.deletionError}` : "."}
                  </p>
                )}
              </div>
              {backup.deletionStatus !== "complete" && (
                <button
                  type="button"
                  onClick={() => void resumePreparation(backup._id)}
                  disabled={workingId === backup._id}
                  className="inline-flex shrink-0 items-center gap-1 self-start rounded-sm border border-primary/30 px-3 py-2 text-xs uppercase tracking-wider text-primary disabled:opacity-50"
                >
                  <RotateCcw className="h-3.5 w-3.5" />
                  {workingId === backup._id ? "Resuming..." : "Resume backup"}
                </button>
              )}
              {!backup.restoredAt && backup.deletionStatus === "complete" && (
                <div className="flex flex-wrap gap-2">
                  <button
                    type="button"
                    onClick={() =>
                      restore(
                        backup._id,
                        backup.originalName,
                        backup.originalSlug,
                      )
                    }
                    disabled={workingId === backup._id}
                    className="inline-flex items-center gap-1 rounded-sm border border-primary/30 px-3 py-2 text-xs uppercase tracking-wider text-primary disabled:opacity-50"
                  >
                    <RotateCcw className="w-3.5 h-3.5" /> Restore
                  </button>
                  <button
                    type="button"
                    onClick={() =>
                      void permanentlyDelete(backup._id, backup.originalName)
                    }
                    disabled={workingId === backup._id}
                    className="inline-flex items-center gap-1 rounded-sm border border-destructive/30 px-3 py-2 text-xs uppercase tracking-wider text-destructive disabled:opacity-50"
                  >
                    <Trash2 className="w-3.5 h-3.5" /> Permanent delete
                  </button>
                </div>
              )}
            </div>
          </GlassCard>
        ))
      )}
      <AlertDialog
        open={restoreTarget !== null}
        onOpenChange={(open) => {
          if (!open && workingId === null) {
            setRestoreTarget(null);
          }
        }}
      >
        <AlertDialogContent className="border-primary/25 bg-card">
          <form onSubmit={confirmRestore} className="space-y-4">
            <AlertDialogHeader>
              <AlertDialogTitle>
                Restore {restoreTarget?.originalName}?
              </AlertDialogTitle>
              <AlertDialogDescription>
                Choose a name and URL for the restored workspace.
              </AlertDialogDescription>
            </AlertDialogHeader>
            <label className="block space-y-2 text-sm font-medium">
              Workspace name
              <input
                autoComplete="off"
                required
                maxLength={60}
                value={restoreName}
                onChange={(event) => setRestoreName(event.target.value)}
                className="w-full rounded-md border border-border bg-secondary px-3 py-2 text-sm outline-none focus:border-primary"
              />
            </label>
            <label className="block space-y-2 text-sm font-medium">
              Workspace URL slug
              <input
                autoComplete="off"
                required
                value={restoreSlug}
                onChange={(event) => setRestoreSlug(event.target.value)}
                className="w-full rounded-md border border-border bg-secondary px-3 py-2 text-sm outline-none focus:border-primary"
              />
            </label>
            <AlertDialogFooter>
              <AlertDialogCancel type="button" disabled={workingId !== null}>
                Cancel
              </AlertDialogCancel>
              <button
                type="submit"
                disabled={
                  !restoreName.trim() ||
                  !restoreSlug.trim() ||
                  workingId !== null
                }
                className="inline-flex items-center justify-center rounded-md bg-primary px-4 py-2 text-sm font-medium text-primary-foreground transition-colors hover:bg-primary/90 disabled:pointer-events-none disabled:opacity-50"
              >
                {workingId === restoreTarget?.backupId
                  ? "Restoring..."
                  : "Restore workspace"}
              </button>
            </AlertDialogFooter>
          </form>
        </AlertDialogContent>
      </AlertDialog>
      <AlertDialog
        open={permanentDeleteTarget !== null}
        onOpenChange={(open) => {
          if (!open && workingId === null) {
            setPermanentDeleteTarget(null);
            setPermanentDeleteConfirmation("");
          }
        }}
      >
        <AlertDialogContent className="border-destructive/25 bg-card">
          <form onSubmit={confirmPermanentDelete} className="space-y-4">
            <AlertDialogHeader>
              <AlertDialogTitle>
                Permanently delete this backup?
              </AlertDialogTitle>
              <AlertDialogDescription>
                This cannot be undone. The saved workspace data will be erased.
                Copy the exact name below and paste it to confirm.
              </AlertDialogDescription>
            </AlertDialogHeader>
            <div className="space-y-2">
              <span className="text-xs font-semibold uppercase tracking-wider text-muted-foreground">
                Exact workspace name
              </span>
              <div className="flex items-center gap-2 rounded-md border border-border bg-secondary/60 p-2">
                <code className="min-w-0 flex-1 break-all text-sm font-medium">
                  {permanentDeleteTarget?.originalName}
                </code>
                <button
                  type="button"
                  onClick={async () => {
                    if (permanentDeleteTarget) {
                      try {
                        await navigator.clipboard.writeText(
                          permanentDeleteTarget.originalName,
                        );
                        toast.success("Workspace name copied");
                      } catch {
                        toast.error("Unable to copy the workspace name");
                      }
                    }
                  }}
                  aria-label="Copy exact workspace name"
                  className="inline-flex shrink-0 items-center gap-1 rounded border border-border px-2 py-1.5 text-xs text-muted-foreground transition-colors hover:border-primary/40 hover:text-primary"
                >
                  <Copy className="h-3.5 w-3.5" />
                  Copy
                </button>
              </div>
            </div>
            <input
              autoComplete="off"
              value={permanentDeleteConfirmation}
              onChange={(event) =>
                setPermanentDeleteConfirmation(event.target.value)
              }
              aria-label="Type workspace name to confirm permanent backup deletion"
              placeholder="Paste the workspace name here"
              className="w-full rounded-md border border-border bg-secondary px-3 py-2 text-sm outline-none focus:border-primary"
            />
            <AlertDialogFooter>
              <AlertDialogCancel type="button" disabled={workingId !== null}>
                Cancel
              </AlertDialogCancel>
              <button
                type="submit"
                disabled={
                  !permanentDeleteTarget ||
                  permanentDeleteConfirmation.trim() !==
                    permanentDeleteTarget.originalName ||
                  workingId !== null
                }
                className="inline-flex items-center justify-center rounded-md bg-destructive px-4 py-2 text-sm font-medium text-destructive-foreground transition-colors hover:bg-destructive/90 disabled:pointer-events-none disabled:opacity-50"
              >
                {workingId === permanentDeleteTarget?.backupId
                  ? "Deleting..."
                  : "Permanently delete"}
              </button>
            </AlertDialogFooter>
          </form>
        </AlertDialogContent>
      </AlertDialog>
    </section>
  );
}

function StorefrontSyncPanel() {
  const failedJobs = useQuery(api.storefrontSync.listFailedJobs);
  const startBackfill = useMutation(api.storefrontSync.startBackfill);
  const retryFailedJob = useMutation(api.storefrontSync.retryFailedJob);
  const [backfilling, setBackfilling] = useState(false);
  const [workingId, setWorkingId] = useState<Id<"storefrontSyncJobs"> | null>(
    null,
  );

  const runBackfill = async () => {
    if (
      !window.confirm(
        "Queue an idempotent backfill of all public workspaces, categories, and products to Cloudflare D1?",
      )
    ) {
      return;
    }
    setBackfilling(true);
    try {
      await startBackfill({});
      toast.success("Storefront catalog backfill queued");
    } catch (error) {
      toast.error(
        error instanceof Error ? error.message : "Unable to start backfill",
      );
    } finally {
      setBackfilling(false);
    }
  };

  const retryJob = async (jobId: Id<"storefrontSyncJobs">) => {
    setWorkingId(jobId);
    try {
      await retryFailedJob({ jobId });
      toast.success("Storefront sync job requeued");
    } catch (error) {
      toast.error(
        error instanceof Error ? error.message : "Unable to retry sync job",
      );
    } finally {
      setWorkingId(null);
    }
  };

  return (
    <GlassCard className="space-y-4 p-6">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <div className="flex items-center gap-3">
            <DatabaseBackup className="h-5 w-5 text-primary" />
            <h2 className="text-lg font-black uppercase tracking-widest">
              Cloudflare storefront replica
            </h2>
          </div>
          <p className="mt-2 text-sm text-muted-foreground">
            Queue an idempotent backfill of public catalog data or retry failed
            sync jobs. Private and realtime data remains in Convex.
          </p>
        </div>
        <button
          type="button"
          onClick={() => void runBackfill()}
          disabled={backfilling}
          className="shrink-0 rounded-sm border border-primary/40 px-4 py-2.5 text-xs uppercase tracking-wider text-primary disabled:opacity-50"
        >
          {backfilling ? "Queueing..." : "Backfill catalog"}
        </button>
      </div>
      <div className="border-t border-border/50 pt-4">
        <p className="mb-3 text-xs font-bold uppercase tracking-widest">
          Failed sync jobs
          {failedJobs !== undefined ? ` (${failedJobs.length})` : ""}
        </p>
        {failedJobs === undefined ? (
          <Skeleton className="h-10 w-full" />
        ) : failedJobs.length === 0 ? (
          <p className="text-sm text-muted-foreground">
            No failed storefront sync jobs.
          </p>
        ) : (
          <div className="space-y-2">
            {failedJobs.map((job) => (
              <div
                key={job._id}
                className="flex flex-col gap-2 rounded-sm border border-border/60 p-3 sm:flex-row sm:items-center sm:justify-between"
              >
                <div className="min-w-0">
                  <p className="text-sm font-semibold">
                    {job.entity} · {job.entityId}
                  </p>
                  <p className="text-xs text-muted-foreground">
                    {job.attempts} attempts
                    {job.lastError ? ` · ${job.lastError}` : ""}
                  </p>
                </div>
                <button
                  type="button"
                  onClick={() => void retryJob(job._id)}
                  disabled={workingId === job._id}
                  className="inline-flex shrink-0 items-center gap-1 self-start rounded-sm border border-primary/30 px-3 py-2 text-xs uppercase text-primary disabled:opacity-50 sm:self-auto"
                >
                  <RotateCcw className="h-3.5 w-3.5" />
                  {workingId === job._id ? "Retrying..." : "Retry"}
                </button>
              </div>
            ))}
          </div>
        )}
      </div>
    </GlassCard>
  );
}

function PlatformAdminConsole() {
  const isPlatformAdmin = useQuery(api.workspaces.isPlatformAdmin);
  const workspaces = useQuery(
    api.workspaces.listForPlatformAdmin,
    isPlatformAdmin ? {} : "skip",
  );
  const ensureDefault = useMutation(api.workspaces.ensureDefault);
  const reviewRequest = useMutation(api.workspaces.reviewRequest);
  const setWorkspaceStatus = useMutation(api.workspaces.setWorkspaceStatus);
  const extendTrial = useMutation(api.workspaces.extendTrial);
  const reactivateWorkspace = useMutation(api.workspaces.reactivateWorkspace);
  const archiveWorkspace = useMutation(api.workspaces.archiveWorkspace);
  const restoreWorkspace = useMutation(api.workspaces.restoreWorkspace);
  const renameWorkspace = useMutation(api.workspaces.renameWorkspace);
  const transferOwnership = useMutation(
    api.workspaces.transferWorkspaceOwnership,
  );
  const createWorkspace = useMutation(api.workspaces.createWorkspaceForEmail);
  const deleteWorkspace = useMutation(api.workspaces.deleteWorkspaceAndBackup);
  const retryBackupPreparation = useMutation(
    api.workspaces.retryWorkspaceBackupPreparation,
  );
  const restoreBackup = useMutation(api.workspaces.restoreWorkspaceFromBackup);
  const permanentlyDeleteBackup = useMutation(
    api.workspaces.permanentlyDeleteWorkspaceBackup,
  );
  const [workspaceDeleteTarget, setWorkspaceDeleteTarget] = useState<{
    workspaceId: Id<"workspaces">;
    name: string;
  } | null>(null);
  const [workspaceDeleteConfirmation, setWorkspaceDeleteConfirmation] =
    useState("");
  const [deletingWorkspace, setDeletingWorkspace] = useState(false);

  useEffect(() => {
    if (isPlatformAdmin) {
      void ensureDefault({}).catch((error: unknown) => {
        console.error("Unable to initialize the PD STORES workspace:", error);
        toast.error("Unable to load the default PD STORES workspace.");
      });
    }
  }, [ensureDefault, isPlatformAdmin]);

  if (isPlatformAdmin === undefined) {
    return <Skeleton className="h-72 w-full" />;
  }
  if (!isPlatformAdmin) {
    return (
      <div className="min-h-screen flex items-center justify-center px-4">
        <GlassCard className="max-w-lg p-8 text-center space-y-3">
          <Shield className="w-8 h-8 text-destructive mx-auto" />
          <h1 className="text-xl font-black uppercase">Access denied</h1>
          <p className="text-sm text-muted-foreground">
            This console is restricted to the platform owners.
          </p>
          <SignInButton
            className="mx-auto"
            signOutText="Sign out / switch account"
          />
        </GlassCard>
      </div>
    );
  }
  if (workspaces === undefined) {
    return <Skeleton className="h-72 w-full" />;
  }

  const decide = async (
    workspaceId: Id<"workspaces">,
    decision: "approve" | "reject",
  ) => {
    try {
      await reviewRequest({ workspaceId, decision });
      toast.success(
        decision === "approve" ? "Workspace approved" : "Workspace declined",
      );
    } catch (error) {
      toast.error(
        error instanceof Error ? error.message : "Unable to review workspace",
      );
    }
  };

  const setStatus = async (
    workspaceId: Id<"workspaces">,
    status: "active" | "rejected" | "suspended",
  ) => {
    try {
      await setWorkspaceStatus({ workspaceId, status });
      toast.success(
        status === "active"
          ? "Workspace activated"
          : status === "suspended"
            ? "Workspace suspended"
            : "Workspace declined",
      );
    } catch (error) {
      toast.error(
        error instanceof Error ? error.message : "Unable to update workspace",
      );
    }
  };

  const extend = async (workspaceId: Id<"workspaces">, days: number) => {
    try {
      await extendTrial({ workspaceId, days });
      toast.success(`Trial extended by ${days} days`);
      return true;
    } catch (error) {
      toast.error(
        error instanceof Error ? error.message : "Unable to extend trial",
      );
      return false;
    }
  };

  const reactivate = async (workspaceId: Id<"workspaces">) => {
    try {
      await reactivateWorkspace({ workspaceId });
      toast.success("Workspace manually reactivated");
    } catch (error) {
      toast.error(
        error instanceof Error
          ? error.message
          : "Unable to reactivate workspace",
      );
    }
  };

  const archive = async (workspaceId: Id<"workspaces">) => {
    try {
      await archiveWorkspace({ workspaceId });
      toast.success("Workspace archived; its data is retained");
    } catch (error) {
      toast.error(
        error instanceof Error ? error.message : "Unable to archive workspace",
      );
    }
  };

  const restore = async (workspaceId: Id<"workspaces">) => {
    try {
      await restoreWorkspace({ workspaceId });
      toast.success("Workspace restored");
    } catch (error) {
      toast.error(
        error instanceof Error ? error.message : "Unable to restore workspace",
      );
    }
  };

  const confirmWorkspaceDeletion = async () => {
    const target = workspaceDeleteTarget;
    if (
      !target ||
      workspaceDeleteConfirmation.trim() !== target.name ||
      deletingWorkspace
    ) {
      return;
    }
    setDeletingWorkspace(true);
    try {
      await deleteWorkspace({ workspaceId: target.workspaceId });
      toast.success("Workspace deleted; backup preparation has started");
      setWorkspaceDeleteTarget(null);
      setWorkspaceDeleteConfirmation("");
    } catch (error) {
      toast.error(
        error instanceof Error ? error.message : "Unable to delete workspace",
      );
    } finally {
      setDeletingWorkspace(false);
    }
  };

  const rename = async (workspaceId: Id<"workspaces">, name: string) => {
    try {
      await renameWorkspace({ workspaceId, name });
      toast.success("Workspace renamed");
      return true;
    } catch (error) {
      toast.error(
        error instanceof Error ? error.message : "Unable to rename workspace",
      );
      return false;
    }
  };

  const transfer = async (
    workspaceId: Id<"workspaces">,
    newOwnerId: Id<"users">,
  ) => {
    try {
      await transferOwnership({ workspaceId, newOwnerId });
      toast.success("Workspace ownership transferred");
      return true;
    } catch (error) {
      toast.error(
        error instanceof Error ? error.message : "Unable to transfer ownership",
      );
      return false;
    }
  };

  const requests = workspaces.filter(
    (workspace) => workspace.status === "pending",
  );
  const managedWorkspaces = workspaces.filter(
    (workspace) => workspace.status !== "pending",
  );
  const activeCount = workspaces.filter(
    (workspace) => workspace.status === "active",
  ).length;
  const pausedCount = workspaces.filter(
    (workspace) =>
      workspace.status === "suspended" || workspace.status === "archived",
  ).length;
  const metrics = [
    { label: "Total workspaces", value: workspaces.length, icon: Building2 },
    { label: "Live storefronts", value: activeCount, icon: Activity },
    { label: "Awaiting review", value: requests.length, icon: Clock3 },
    { label: "Paused / archived", value: pausedCount, icon: Archive },
  ];

  return (
    <main className="relative min-h-screen overflow-hidden bg-background px-4 py-8 md:px-8">
      <div
        aria-hidden="true"
        className="pointer-events-none absolute inset-0 bg-[radial-gradient(ellipse_at_top_left,rgba(168,85,247,0.12),transparent_42%),radial-gradient(ellipse_at_top_right,rgba(96,165,250,0.08),transparent_35%)]"
      />
      <div className="relative mx-auto max-w-[1440px] space-y-8">
        <header className="relative overflow-hidden rounded-2xl border border-primary/20 bg-gradient-to-br from-card via-card/90 to-primary/5 p-6 shadow-[0_24px_80px_rgba(0,0,0,0.24)] md:p-8">
          <div className="absolute -right-12 -top-20 h-56 w-56 rounded-full bg-primary/10 blur-3xl" />
          <div className="relative flex flex-col gap-6 lg:flex-row lg:items-end lg:justify-between">
            <div className="flex items-start gap-4">
              <div className="flex h-14 w-14 shrink-0 items-center justify-center rounded-xl border border-primary/30 bg-primary/10 shadow-[0_0_30px_rgba(168,85,247,0.12)]">
                <Shield className="h-7 w-7 text-primary" />
              </div>
              <div>
                <p className="text-[11px] font-semibold uppercase tracking-[0.28em] text-primary">
                  Luxe platform / control plane
                </p>
                <h1 className="mt-2 text-3xl font-bold tracking-tight md:text-4xl">
                  Platform operations
                </h1>
                <p className="mt-2 max-w-2xl text-sm leading-6 text-muted-foreground">
                  Provision client workspaces, review access requests, and
                  monitor storefront health from one secure console.
                </p>
              </div>
            </div>
            <div className="flex w-fit items-center gap-2 rounded-full border border-primary/20 bg-primary/5 px-3 py-2 text-xs font-medium text-primary">
              <Shield className="h-3.5 w-3.5" />
              Platform owner access
              <ArrowUpRight className="h-3.5 w-3.5 opacity-70" />
            </div>
          </div>
        </header>

        <section
          aria-label="Workspace overview"
          className="grid gap-3 sm:grid-cols-2 xl:grid-cols-4"
        >
          {metrics.map(({ label, value, icon: Icon }) => (
            <GlassCard
              key={label}
              className="flex items-center justify-between gap-4 rounded-xl p-5 transition-colors hover:border-primary/30"
            >
              <div>
                <p className="text-xs font-medium uppercase tracking-[0.14em] text-muted-foreground">
                  {label}
                </p>
                <p className="mt-2 text-3xl font-semibold tabular-nums">
                  {value.toString().padStart(2, "0")}
                </p>
              </div>
              <div className="flex h-11 w-11 items-center justify-center rounded-lg border border-primary/20 bg-primary/5">
                <Icon className="h-5 w-5 text-primary" />
              </div>
            </GlassCard>
          ))}
        </section>

        <CreateWorkspacePanel
          onCreate={(name, email) => createWorkspace({ name, email })}
        />

        <StorefrontSyncPanel />

        <PlatformDiagnosticLogs />

        <section className="space-y-4">
          <div className="flex flex-wrap items-end justify-between gap-3">
            <div>
              <p className="text-[11px] font-semibold uppercase tracking-[0.22em] text-primary">
                Access queue
              </p>
              <h2 className="mt-1 text-xl font-semibold tracking-tight">
                Pending requests
              </h2>
            </div>
            <span className="rounded-full border border-border/70 bg-card/60 px-3 py-1.5 text-xs text-muted-foreground">
              {requests.length} awaiting review
            </span>
          </div>
          {requests.length === 0 ? (
            <GlassCard className="p-6 text-sm text-muted-foreground">
              No pending workspace requests.
            </GlassCard>
          ) : (
            requests.map((workspace) => (
              <WorkspaceCard
                key={workspace._id}
                workspace={workspace}
                onApprove={() => void decide(workspace._id, "approve")}
                onReject={() => void decide(workspace._id, "reject")}
                onArchive={() => {
                  if (
                    window.confirm(
                      `Archive "${workspace.name}"? Its storefront will be disabled, but its data will be retained and can be restored.`,
                    )
                  ) {
                    void archive(workspace._id);
                  }
                }}
                onRename={(name) => rename(workspace._id, name)}
                onTransfer={(userId) => transfer(workspace._id, userId)}
                onDelete={() =>
                  setWorkspaceDeleteTarget({
                    workspaceId: workspace._id,
                    name: workspace.name,
                  })
                }
              />
            ))
          )}
        </section>

        <section className="space-y-4">
          <div>
            <p className="text-[11px] font-semibold uppercase tracking-[0.22em] text-primary">
              Fleet management
            </p>
            <h2 className="mt-1 text-xl font-semibold tracking-tight">
              All workspaces
            </h2>
          </div>
          {managedWorkspaces.map((workspace) => (
            <WorkspaceCard
              key={workspace._id}
              workspace={workspace}
              onActivate={() => void setStatus(workspace._id, "active")}
              onSuspend={() => void setStatus(workspace._id, "suspended")}
              onReject={() => void setStatus(workspace._id, "rejected")}
              onReactivate={() => void reactivate(workspace._id)}
              onExtendTrial={(days) => extend(workspace._id, days)}
              onArchive={() => {
                if (
                  window.confirm(
                    `Archive "${workspace.name}"? Its storefront will be disabled, but its data will be retained and can be restored.`,
                  )
                ) {
                  void archive(workspace._id);
                }
              }}
              onRestore={() => void restore(workspace._id)}
              onRename={(name) => rename(workspace._id, name)}
              onTransfer={(userId) => transfer(workspace._id, userId)}
              onDelete={() =>
                setWorkspaceDeleteTarget({
                  workspaceId: workspace._id,
                  name: workspace.name,
                })
              }
            />
          ))}
        </section>

        <WorkspaceBackupsPanel
          onRestore={async (backupId, name, slug) =>
            restoreBackup({ backupId, name, slug })
          }
          onResume={async (backupId) => retryBackupPreparation({ backupId })}
          onPermanentDelete={async (backupId, expectedName) =>
            permanentlyDeleteBackup({
              backupId,
              expectedName,
              confirmation: "DELETE",
            })
          }
        />
      </div>
      <AlertDialog
        open={workspaceDeleteTarget !== null}
        onOpenChange={(open) => {
          if (!open && !deletingWorkspace) {
            setWorkspaceDeleteTarget(null);
            setWorkspaceDeleteConfirmation("");
          }
        }}
      >
        <AlertDialogContent className="border-destructive/25 bg-card">
          <AlertDialogHeader>
            <AlertDialogTitle>
              Delete {workspaceDeleteTarget?.name}?
            </AlertDialogTitle>
            <AlertDialogDescription>
              The workspace URL and live data will be removed. Its data will be
              preserved in a restorable backup while preparation completes. Type
              the workspace name below to confirm.
            </AlertDialogDescription>
          </AlertDialogHeader>
          <div className="space-y-2">
            <span className="text-xs font-semibold uppercase tracking-wider text-muted-foreground">
              Exact workspace name
            </span>
            <div className="flex items-center gap-2 rounded-md border border-border bg-secondary/60 p-2">
              <code className="min-w-0 flex-1 break-all text-sm font-medium">
                {workspaceDeleteTarget?.name}
              </code>
              <button
                type="button"
                onClick={async () => {
                  if (workspaceDeleteTarget) {
                    try {
                      await navigator.clipboard.writeText(
                        workspaceDeleteTarget.name,
                      );
                      toast.success("Workspace name copied");
                    } catch {
                      toast.error("Unable to copy the workspace name");
                    }
                  }
                }}
                aria-label="Copy exact workspace name"
                className="inline-flex shrink-0 items-center gap-1 rounded border border-border px-2 py-1.5 text-xs text-muted-foreground transition-colors hover:border-primary/40 hover:text-primary"
              >
                <Copy className="h-3.5 w-3.5" />
                Copy
              </button>
            </div>
          </div>
          <input
            autoComplete="off"
            value={workspaceDeleteConfirmation}
            onChange={(event) =>
              setWorkspaceDeleteConfirmation(event.target.value)
            }
            aria-label="Type workspace name to confirm deletion"
            placeholder="Paste the workspace name here"
            className="w-full rounded-md border border-border bg-secondary px-3 py-2 text-sm outline-none focus:border-primary"
          />
          <AlertDialogFooter>
            <AlertDialogCancel disabled={deletingWorkspace}>
              Cancel
            </AlertDialogCancel>
            <button
              type="button"
              onClick={() => void confirmWorkspaceDeletion()}
              disabled={
                !workspaceDeleteTarget ||
                workspaceDeleteConfirmation.trim() !==
                  workspaceDeleteTarget.name ||
                deletingWorkspace
              }
              className="inline-flex items-center justify-center rounded-md bg-destructive px-4 py-2 text-sm font-medium text-destructive-foreground transition-colors hover:bg-destructive/90 disabled:pointer-events-none disabled:opacity-50"
            >
              {deletingWorkspace ? "Deleting..." : "Delete and prepare backup"}
            </button>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </main>
  );
}

type WorkspaceCardProps = {
  workspace: {
    _id: Id<"workspaces">;
    name: string;
    slug: string;
    status: "pending" | "active" | "rejected" | "suspended" | "archived";
    isDefault: boolean;
    requesterName: string | null;
    requesterEmail: string | null;
    trialEndsAt: number | null;
    trialExpiredAt: number | null;
    billingMode: "trial" | "manual" | "paid" | null;
    suspensionReason: "trial_expired" | "manual" | null;
  };
  onApprove?: () => void;
  onReject?: () => void;
  onActivate?: () => void;
  onSuspend?: () => void;
  onReactivate?: () => void;
  onExtendTrial?: (days: number) => Promise<boolean>;
  onArchive?: () => void;
  onRestore?: () => void;
  onRename?: (name: string) => Promise<boolean>;
  onTransfer?: (userId: Id<"users">) => Promise<boolean>;
  onDelete?: () => void;
};

function WorkspaceCard({
  workspace,
  onApprove,
  onReject,
  onActivate,
  onSuspend,
  onReactivate,
  onExtendTrial,
  onArchive,
  onRestore,
  onRename,
  onTransfer,
  onDelete,
}: WorkspaceCardProps) {
  const [detailsOpen, setDetailsOpen] = useState(false);
  const [editingName, setEditingName] = useState(false);
  const [name, setName] = useState(workspace.name);
  const [selectedOwner, setSelectedOwner] = useState("");
  const [trialDays, setTrialDays] = useState("14");
  const [extendingTrial, setExtendingTrial] = useState(false);
  const details = useQuery(
    api.workspaces.getWorkspaceManagementDetails,
    detailsOpen && !workspace.isDefault
      ? { workspaceId: workspace._id }
      : "skip",
  );

  useEffect(() => setName(workspace.name), [workspace.name]);

  const submitName = async (event: React.FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    if (onRename && (await onRename(name))) setEditingName(false);
  };

  const transferOwner = async () => {
    if (!selectedOwner || !onTransfer) return;
    const member = details?.members.find(
      (candidate) => candidate.userId === selectedOwner,
    );
    if (!member) return;
    if (
      !window.confirm(
        `Transfer ownership of "${workspace.name}" to ${member.name ?? member.email ?? "this member"}?`,
      )
    )
      return;
    if (await onTransfer(member.userId)) setSelectedOwner("");
  };

  const submitTrialExtension = async (event: React.FormEvent) => {
    event.preventDefault();
    const days = Number(trialDays);
    if (!onExtendTrial || !Number.isInteger(days) || days < 1) return;
    setExtendingTrial(true);
    try {
      await onExtendTrial(days);
    } finally {
      setExtendingTrial(false);
    }
  };

  return (
    <GlassCard className="overflow-hidden rounded-xl p-0">
      <div className="flex flex-wrap items-center gap-4 p-5 md:justify-between">
        <div className="flex h-12 w-12 shrink-0 items-center justify-center rounded-xl border border-primary/30 bg-primary/10">
          <Store className="h-5 w-5 text-primary" />
        </div>
        <div className="min-w-[180px] flex-1">
          <p className="font-bold">{workspace.name}</p>
          <p className="text-xs text-muted-foreground">
            {workspace.isDefault
              ? "PD STORES · root storefront"
              : `/store/${workspace.slug}`}
          </p>
          {!workspace.isDefault && (
            <p className="mt-1 text-xs text-muted-foreground">
              Requested by{" "}
              {workspace.requesterName ?? workspace.requesterEmail ?? "Unknown"}
              {workspace.requesterName && workspace.requesterEmail
                ? ` · ${workspace.requesterEmail}`
                : ""}
            </p>
          )}
        </div>
        <span className="w-fit rounded-full border border-border px-3 py-1.5 text-[10px] font-semibold uppercase tracking-widest text-muted-foreground">
          {workspace.isDefault ? "Default" : workspace.status}
        </span>
        {!workspace.isDefault && workspace.trialEndsAt && (
          <span className="text-xs text-muted-foreground">
            Trial ends {new Date(workspace.trialEndsAt).toLocaleDateString()}
          </span>
        )}
        {workspace.status === "active" && !workspace.isDefault && (
          <div className="flex gap-2">
            <Link
              to={`/store/${workspace.slug}`}
              aria-label={`Open ${workspace.name} storefront`}
              className="rounded-lg border border-border p-2 text-muted-foreground transition-colors hover:border-primary/40 hover:text-primary"
            >
              <ExternalLink className="h-4 w-4" />
            </Link>
            <Link
              to={`/store/${workspace.slug}/admin`}
              className="rounded-lg border border-primary/30 bg-primary/5 px-3 py-2 text-xs font-medium text-primary"
            >
              Open admin
            </Link>
          </div>
        )}
      </div>
      {!workspace.isDefault && (
        <div className="flex flex-wrap gap-2 border-t border-border/50 bg-secondary/10 p-5">
          {onApprove && (
            <button
              type="button"
              onClick={onApprove}
              className="inline-flex items-center gap-1 rounded-sm border border-primary/30 px-3 py-2 text-xs uppercase tracking-wider text-primary"
            >
              <Check className="h-3.5 w-3.5" /> Approve
            </button>
          )}
          {onReject && (
            <button
              type="button"
              onClick={onReject}
              className="inline-flex items-center gap-1 rounded-sm border border-destructive/30 px-3 py-2 text-xs uppercase tracking-wider text-destructive"
            >
              <X className="h-3.5 w-3.5" /> Decline
            </button>
          )}
          {workspace.status === "active" && onSuspend && (
            <button
              type="button"
              onClick={onSuspend}
              className="rounded-sm border border-destructive/30 px-3 py-2 text-xs uppercase tracking-wider text-destructive"
            >
              Suspend
            </button>
          )}
          {workspace.status !== "pending" &&
            workspace.status !== "rejected" &&
            onExtendTrial && (
              <form
                onSubmit={submitTrialExtension}
                className="flex items-center gap-2"
              >
                <CalendarClock className="h-4 w-4 text-primary" />
                <input
                  type="number"
                  min="1"
                  max="365"
                  value={trialDays}
                  onChange={(event) => setTrialDays(event.target.value)}
                  aria-label="Trial extension days"
                  className="w-16 bg-secondary border border-border rounded-sm px-2 py-1.5 text-xs outline-none focus:border-primary"
                />
                <button
                  type="submit"
                  disabled={extendingTrial}
                  className="rounded-sm border border-primary/30 px-3 py-2 text-xs uppercase tracking-wider text-primary disabled:opacity-50"
                >
                  <Zap className="inline h-3.5 w-3.5 mr-1" />
                  Extend trial
                </button>
              </form>
            )}
          {workspace.status === "rejected" && onActivate && (
            <button
              type="button"
              onClick={onActivate}
              className="rounded-sm border border-primary/30 px-3 py-2 text-xs uppercase tracking-wider text-primary"
            >
              Activate
            </button>
          )}
          {(workspace.status === "suspended" ||
            workspace.status === "archived") &&
            onReactivate && (
              <button
                type="button"
                onClick={onReactivate}
                className="rounded-sm border border-accent/30 px-3 py-2 text-xs uppercase tracking-wider text-accent"
              >
                Reactivate
              </button>
            )}
          {workspace.status === "archived" && onRestore && (
            <button
              type="button"
              onClick={onRestore}
              className="inline-flex items-center gap-1 rounded-sm border border-primary/30 px-3 py-2 text-xs uppercase tracking-wider text-primary"
            >
              <RotateCcw className="h-3.5 w-3.5" /> Restore
            </button>
          )}
          {workspace.status !== "archived" && onArchive && (
            <button
              type="button"
              onClick={onArchive}
              className="inline-flex items-center gap-1 rounded-sm border border-destructive/30 px-3 py-2 text-xs uppercase tracking-wider text-destructive"
            >
              <Archive className="h-3.5 w-3.5" /> Archive
            </button>
          )}
          {onRename && (
            <button
              type="button"
              onClick={() => setEditingName((value) => !value)}
              className="inline-flex items-center gap-1 rounded-sm border border-border px-3 py-2 text-xs uppercase tracking-wider text-muted-foreground hover:text-primary"
            >
              <Pencil className="h-3.5 w-3.5" /> Rename
            </button>
          )}
          {onDelete && (
            <button
              type="button"
              onClick={onDelete}
              className="inline-flex items-center gap-1 rounded-sm border border-destructive/30 px-3 py-2 text-xs uppercase tracking-wider text-destructive"
            >
              <Trash2 className="h-3.5 w-3.5" /> Delete & backup
            </button>
          )}
          <button
            type="button"
            onClick={() => setDetailsOpen((value) => !value)}
            aria-expanded={detailsOpen}
            className="inline-flex items-center gap-1 rounded-sm border border-border px-3 py-2 text-xs uppercase tracking-wider text-muted-foreground hover:text-primary"
          >
            <History className="h-3.5 w-3.5" /> History & team
            <ChevronDown
              className={`h-3.5 w-3.5 transition-transform ${detailsOpen ? "rotate-180" : ""}`}
            />
          </button>
        </div>
      )}
      {!workspace.isDefault && editingName && onRename && (
        <form
          onSubmit={(event) => void submitName(event)}
          className="flex w-full gap-2"
        >
          <input
            aria-label="Workspace display name"
            required
            minLength={2}
            maxLength={60}
            value={name}
            onChange={(event) => setName(event.target.value)}
            className="min-w-0 flex-1 rounded-sm border border-border bg-secondary px-3 py-2 text-sm"
          />
          <button
            type="submit"
            className="rounded-sm border border-primary/30 px-3 py-2 text-xs uppercase text-primary"
          >
            Save name
          </button>
        </form>
      )}
      {!workspace.isDefault && detailsOpen && (
        <div className="w-full border-t border-border pt-4">
          {details === undefined ? (
            <p className="text-sm text-muted-foreground">
              Loading management details...
            </p>
          ) : !details ? (
            <p className="text-sm text-muted-foreground">
              Management details are unavailable.
            </p>
          ) : (
            <div className="grid gap-6 lg:grid-cols-2">
              <section className="space-y-3">
                <h3 className="flex items-center gap-2 text-xs font-bold uppercase tracking-widest">
                  <UserRoundCog className="h-4 w-4 text-primary" /> Team and
                  ownership
                </h3>
                <div className="space-y-2">
                  {details.members.map((member) => (
                    <div
                      key={member.userId}
                      className="rounded-sm border border-border p-3 text-sm"
                    >
                      <p className="font-semibold">
                        {member.name ?? member.email ?? "Workspace member"}
                        {member.isOwner && (
                          <span className="ml-2 text-xs text-primary">
                            Owner
                          </span>
                        )}
                      </p>
                      <p className="text-xs text-muted-foreground">
                        {member.email ?? "No email"} · {member.role}
                      </p>
                    </div>
                  ))}
                </div>
                {onTransfer && (
                  <div className="flex flex-col gap-2 sm:flex-row">
                    <select
                      aria-label="Choose new workspace owner"
                      value={selectedOwner}
                      onChange={(event) => setSelectedOwner(event.target.value)}
                      className="min-w-0 flex-1 rounded-sm border border-border bg-secondary px-3 py-2 text-sm"
                    >
                      <option value="">
                        Transfer ownership to a member...
                      </option>
                      {details.members
                        .filter((member) => !member.isOwner)
                        .map((member) => (
                          <option key={member.userId} value={member.userId}>
                            {member.name ?? member.email ?? member.userId}
                          </option>
                        ))}
                    </select>
                    <button
                      type="button"
                      onClick={() => void transferOwner()}
                      disabled={!selectedOwner}
                      className="rounded-sm border border-primary/30 px-3 py-2 text-xs uppercase text-primary disabled:opacity-50"
                    >
                      Transfer owner
                    </button>
                  </div>
                )}
              </section>
              <section className="space-y-3">
                <h3 className="text-xs font-bold uppercase tracking-widest">
                  Management history
                </h3>
                {details.history.length === 0 ? (
                  <p className="text-sm text-muted-foreground">
                    No management activity recorded yet.
                  </p>
                ) : (
                  <ol className="max-h-80 space-y-3 overflow-y-auto">
                    {details.history.map((entry, index) => (
                      <li
                        key={`${entry.createdAt}-${index}`}
                        className="border-l border-primary/30 pl-3"
                      >
                        <p className="text-sm">{entry.summary}</p>
                        <p className="mt-1 text-xs text-muted-foreground">
                          {entry.actorName} · {entry.actorEmail} ·{" "}
                          {new Date(entry.createdAt).toLocaleString()}
                        </p>
                      </li>
                    ))}
                  </ol>
                )}
              </section>
            </div>
          )}
        </div>
      )}
    </GlassCard>
  );
}

export default function PlatformAdminPage() {
  return (
    <div>
      <Authenticated>
        <PlatformAdminConsole />
      </Authenticated>
      <Unauthenticated>
        <div className="min-h-screen flex items-center justify-center px-4">
          <GlassCard className="max-w-lg p-8 text-center space-y-4">
            <h1 className="text-2xl font-black uppercase">
              Platform owner sign-in
            </h1>
            <SignInButton className="mx-auto" />
          </GlassCard>
        </div>
      </Unauthenticated>
    </div>
  );
}
