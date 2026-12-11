import { useEffect, useState } from "react";
import { Authenticated, Unauthenticated, useMutation, useQuery } from "convex/react";
import { Link } from "react-router-dom";
import { toast } from "sonner";
import {
  Archive,
  Check,
  ChevronDown,
  ExternalLink,
  History,
  Pencil,
  RotateCcw,
  Shield,
  Store,
  UserRoundCog,
  X,
} from "lucide-react";
import { api } from "@/convex/_generated/api.js";
import type { Id } from "@/convex/_generated/dataModel.d.ts";
import GlassCard from "@/components/glass-card.tsx";
import { Skeleton } from "@/components/ui/skeleton.tsx";
import { SignInButton } from "@/components/ui/signin.tsx";

function PlatformAdminConsole() {
  const isPlatformAdmin = useQuery(api.workspaces.isPlatformAdmin);
  const workspaces = useQuery(
    api.workspaces.listForPlatformAdmin,
    isPlatformAdmin ? {} : "skip",
  );
  const ensureDefault = useMutation(api.workspaces.ensureDefault);
  const reviewRequest = useMutation(api.workspaces.reviewRequest);
  const setWorkspaceStatus = useMutation(api.workspaces.setWorkspaceStatus);
  const archiveWorkspace = useMutation(api.workspaces.archiveWorkspace);
  const restoreWorkspace = useMutation(api.workspaces.restoreWorkspace);
  const renameWorkspace = useMutation(api.workspaces.renameWorkspace);
  const transferOwnership = useMutation(api.workspaces.transferWorkspaceOwnership);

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
      toast.success(decision === "approve" ? "Workspace approved" : "Workspace declined");
    } catch (error) {
      toast.error(error instanceof Error ? error.message : "Unable to review workspace");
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
      toast.error(error instanceof Error ? error.message : "Unable to update workspace");
    }
  };

  const archive = async (workspaceId: Id<"workspaces">) => {
    try {
      await archiveWorkspace({ workspaceId });
      toast.success("Workspace archived; its data is retained");
    } catch (error) {
      toast.error(error instanceof Error ? error.message : "Unable to archive workspace");
    }
  };

  const restore = async (workspaceId: Id<"workspaces">) => {
    try {
      await restoreWorkspace({ workspaceId });
      toast.success("Workspace restored");
    } catch (error) {
      toast.error(error instanceof Error ? error.message : "Unable to restore workspace");
    }
  };

  const rename = async (workspaceId: Id<"workspaces">, name: string) => {
    try {
      await renameWorkspace({ workspaceId, name });
      toast.success("Workspace renamed");
      return true;
    } catch (error) {
      toast.error(error instanceof Error ? error.message : "Unable to rename workspace");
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
      toast.error(error instanceof Error ? error.message : "Unable to transfer ownership");
      return false;
    }
  };

  const requests = workspaces.filter((workspace) => workspace.status === "pending");
  const managedWorkspaces = workspaces.filter((workspace) => workspace.status !== "pending");

  return (
    <main className="min-h-screen bg-background px-4 py-8 md:px-8">
      <div className="mx-auto max-w-6xl space-y-8">
        <header className="flex items-start gap-4 border-b border-border pb-6">
          <div className="flex h-12 w-12 items-center justify-center rounded-sm border border-primary/30 bg-primary/10">
            <Shield className="h-6 w-6 text-primary" />
          </div>
          <div>
            <p className="text-xs uppercase tracking-[0.3em] text-primary">Luxe platform</p>
            <h1 className="mt-1 text-2xl font-black uppercase md:text-3xl">Owner console</h1>
            <p className="mt-2 text-sm text-muted-foreground">
              Review client requests and manage workspace availability. This console is separate from PD STORES administration.
            </p>
          </div>
        </header>

        <section className="space-y-4">
          <div className="flex items-center justify-between">
            <h2 className="text-lg font-black uppercase tracking-widest">Pending requests</h2>
            <span className="text-xs text-muted-foreground">{requests.length} pending</span>
          </div>
          {requests.length === 0 ? (
            <GlassCard className="p-6 text-sm text-muted-foreground">No pending workspace requests.</GlassCard>
          ) : requests.map((workspace) => (
            <WorkspaceCard
              key={workspace._id}
              workspace={workspace}
              onApprove={() => void decide(workspace._id, "approve")}
              onReject={() => void decide(workspace._id, "reject")}
              onArchive={() => {
                if (window.confirm(`Archive "${workspace.name}"? Its storefront will be disabled, but its data will be retained and can be restored.`)) {
                  void archive(workspace._id);
                }
              }}
              onRename={(name) => rename(workspace._id, name)}
              onTransfer={(userId) => transfer(workspace._id, userId)}
            />
          ))}
        </section>

        <section className="space-y-4">
          <h2 className="text-lg font-black uppercase tracking-widest">All workspaces</h2>
          {managedWorkspaces.map((workspace) => (
            <WorkspaceCard
              key={workspace._id}
              workspace={workspace}
              onActivate={() => void setStatus(workspace._id, "active")}
              onSuspend={() => void setStatus(workspace._id, "suspended")}
              onReject={() => void setStatus(workspace._id, "rejected")}
              onArchive={() => {
                if (window.confirm(`Archive "${workspace.name}"? Its storefront will be disabled, but its data will be retained and can be restored.`)) {
                  void archive(workspace._id);
                }
              }}
              onRestore={() => void restore(workspace._id)}
              onRename={(name) => rename(workspace._id, name)}
              onTransfer={(userId) => transfer(workspace._id, userId)}
            />
          ))}
        </section>
      </div>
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
  };
  onApprove?: () => void;
  onReject?: () => void;
  onActivate?: () => void;
  onSuspend?: () => void;
  onArchive?: () => void;
  onRestore?: () => void;
  onRename?: (name: string) => Promise<boolean>;
  onTransfer?: (userId: Id<"users">) => Promise<boolean>;
};

function WorkspaceCard({
  workspace,
  onApprove,
  onReject,
  onActivate,
  onSuspend,
  onArchive,
  onRestore,
  onRename,
  onTransfer,
}: WorkspaceCardProps) {
  const [detailsOpen, setDetailsOpen] = useState(false);
  const [editingName, setEditingName] = useState(false);
  const [name, setName] = useState(workspace.name);
  const [selectedOwner, setSelectedOwner] = useState("");
  const details = useQuery(
    api.workspaces.getWorkspaceManagementDetails,
    detailsOpen && !workspace.isDefault ? { workspaceId: workspace._id } : "skip",
  );

  useEffect(() => setName(workspace.name), [workspace.name]);

  const submitName = async (event: React.FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    if (onRename && await onRename(name)) setEditingName(false);
  };

  const transferOwner = async () => {
    if (!selectedOwner || !onTransfer) return;
    const member = details?.members.find((candidate) => candidate.userId === selectedOwner);
    if (!member) return;
    if (!window.confirm(`Transfer ownership of "${workspace.name}" to ${member.name ?? member.email ?? "this member"}?`)) return;
    if (await onTransfer(member.userId)) setSelectedOwner("");
  };

  return (
    <GlassCard className="flex flex-col gap-4 p-5 md:flex-row md:items-center">
      <div className="flex h-11 w-11 shrink-0 items-center justify-center rounded-sm border border-primary/30 bg-primary/10">
        <Store className="h-5 w-5 text-primary" />
      </div>
      <div className="min-w-0 flex-1">
        <p className="font-bold">{workspace.name}</p>
        <p className="text-xs text-muted-foreground">
          {workspace.isDefault ? "PD STORES · root storefront" : `/store/${workspace.slug}`}
        </p>
        {!workspace.isDefault && (
          <p className="mt-1 text-xs text-muted-foreground">
            Requested by {workspace.requesterName ?? workspace.requesterEmail ?? "Unknown"}
            {workspace.requesterName && workspace.requesterEmail ? ` · ${workspace.requesterEmail}` : ""}
          </p>
        )}
      </div>
      <span className="w-fit rounded-sm border border-border px-2.5 py-1 text-xs uppercase tracking-widest text-muted-foreground">
        {workspace.isDefault ? "Default" : workspace.status}
      </span>
      {workspace.status === "active" && !workspace.isDefault && (
        <div className="flex gap-2">
          <Link
            to={`/store/${workspace.slug}`}
            aria-label={`Open ${workspace.name} storefront`}
            className="rounded-sm border border-border p-2 text-muted-foreground hover:text-primary"
          >
            <ExternalLink className="h-4 w-4" />
          </Link>
          <Link
            to={`/store/${workspace.slug}/admin`}
            className="px-3 py-2 border border-primary/30 text-primary rounded-sm text-xs uppercase tracking-wider"
          >
            Open admin
          </Link>
        </div>
      )}
      {!workspace.isDefault && (
        <div className="flex flex-wrap gap-2">
          {onApprove && (
            <button type="button" onClick={onApprove} className="inline-flex items-center gap-1 rounded-sm border border-primary/30 px-3 py-2 text-xs uppercase tracking-wider text-primary">
              <Check className="h-3.5 w-3.5" /> Approve
            </button>
          )}
          {onReject && (
            <button type="button" onClick={onReject} className="inline-flex items-center gap-1 rounded-sm border border-destructive/30 px-3 py-2 text-xs uppercase tracking-wider text-destructive">
              <X className="h-3.5 w-3.5" /> Decline
            </button>
          )}
          {workspace.status === "active" && onSuspend && (
            <button type="button" onClick={onSuspend} className="rounded-sm border border-destructive/30 px-3 py-2 text-xs uppercase tracking-wider text-destructive">
              Suspend
            </button>
          )}
          {(workspace.status === "suspended" || workspace.status === "rejected") && onActivate && (
            <button type="button" onClick={onActivate} className="rounded-sm border border-primary/30 px-3 py-2 text-xs uppercase tracking-wider text-primary">
              Activate
            </button>
          )}
          {workspace.status === "archived" && onRestore && (
            <button type="button" onClick={onRestore} className="inline-flex items-center gap-1 rounded-sm border border-primary/30 px-3 py-2 text-xs uppercase tracking-wider text-primary">
              <RotateCcw className="h-3.5 w-3.5" /> Restore
            </button>
          )}
          {workspace.status !== "archived" && onArchive && (
            <button type="button" onClick={onArchive} className="inline-flex items-center gap-1 rounded-sm border border-destructive/30 px-3 py-2 text-xs uppercase tracking-wider text-destructive">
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
          <button
            type="button"
            onClick={() => setDetailsOpen((value) => !value)}
            aria-expanded={detailsOpen}
            className="inline-flex items-center gap-1 rounded-sm border border-border px-3 py-2 text-xs uppercase tracking-wider text-muted-foreground hover:text-primary"
          >
            <History className="h-3.5 w-3.5" /> History & team
            <ChevronDown className={`h-3.5 w-3.5 transition-transform ${detailsOpen ? "rotate-180" : ""}`} />
          </button>
        </div>
      )}
      {!workspace.isDefault && editingName && onRename && (
        <form onSubmit={(event) => void submitName(event)} className="flex w-full gap-2">
          <input
            aria-label="Workspace display name"
            required
            minLength={2}
            maxLength={60}
            value={name}
            onChange={(event) => setName(event.target.value)}
            className="min-w-0 flex-1 rounded-sm border border-border bg-secondary px-3 py-2 text-sm"
          />
          <button type="submit" className="rounded-sm border border-primary/30 px-3 py-2 text-xs uppercase text-primary">
            Save name
          </button>
        </form>
      )}
      {!workspace.isDefault && detailsOpen && (
        <div className="w-full border-t border-border pt-4">
          {details === undefined ? (
            <p className="text-sm text-muted-foreground">Loading management details...</p>
          ) : !details ? (
            <p className="text-sm text-muted-foreground">Management details are unavailable.</p>
          ) : (
            <div className="grid gap-6 lg:grid-cols-2">
              <section className="space-y-3">
                <h3 className="flex items-center gap-2 text-xs font-bold uppercase tracking-widest">
                  <UserRoundCog className="h-4 w-4 text-primary" /> Team and ownership
                </h3>
                <div className="space-y-2">
                  {details.members.map((member) => (
                    <div key={member.userId} className="rounded-sm border border-border p-3 text-sm">
                      <p className="font-semibold">
                        {member.name ?? member.email ?? "Workspace member"}
                        {member.isOwner && <span className="ml-2 text-xs text-primary">Owner</span>}
                      </p>
                      <p className="text-xs text-muted-foreground">{member.email ?? "No email"} · {member.role}</p>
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
                      <option value="">Transfer ownership to a member...</option>
                      {details.members.filter((member) => !member.isOwner).map((member) => (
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
                <h3 className="text-xs font-bold uppercase tracking-widest">Management history</h3>
                {details.history.length === 0 ? (
                  <p className="text-sm text-muted-foreground">No management activity recorded yet.</p>
                ) : (
                  <ol className="max-h-80 space-y-3 overflow-y-auto">
                    {details.history.map((entry, index) => (
                      <li key={`${entry.createdAt}-${index}`} className="border-l border-primary/30 pl-3">
                        <p className="text-sm">{entry.summary}</p>
                        <p className="mt-1 text-xs text-muted-foreground">
                          {entry.actorName} · {entry.actorEmail} · {new Date(entry.createdAt).toLocaleString()}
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
            <h1 className="text-2xl font-black uppercase">Platform owner sign-in</h1>
            <SignInButton className="mx-auto" />
          </GlassCard>
        </div>
      </Unauthenticated>
    </div>
  );
}
