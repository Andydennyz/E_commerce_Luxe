import { useEffect } from "react";
import { Authenticated, Unauthenticated, useMutation, useQuery } from "convex/react";
import { Link } from "react-router-dom";
import { toast } from "sonner";
import { Check, ExternalLink, Shield, Store, X } from "lucide-react";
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
    status: "pending" | "active" | "rejected" | "suspended";
    isDefault: boolean;
    requesterName: string | null;
    requesterEmail: string | null;
  };
  onApprove?: () => void;
  onReject?: () => void;
  onActivate?: () => void;
  onSuspend?: () => void;
};

function WorkspaceCard({
  workspace,
  onApprove,
  onReject,
  onActivate,
  onSuspend,
}: WorkspaceCardProps) {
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
