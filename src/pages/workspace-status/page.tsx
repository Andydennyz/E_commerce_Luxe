import { useQuery } from "convex/react";
import { Link, useParams } from "react-router-dom";
import {
  ArrowRight,
  CheckCircle2,
  Clock3,
  CreditCard,
  Store,
  XCircle,
} from "lucide-react";
import { api } from "@/convex/_generated/api.js";
import GlassCard from "@/components/glass-card.tsx";
import { Skeleton } from "@/components/ui/skeleton.tsx";

function formatDate(timestamp: number) {
  return new Intl.DateTimeFormat(undefined, {
    dateStyle: "long",
    timeStyle: "short",
  }).format(timestamp);
}

export default function WorkspaceStatusPage() {
  const { workspaceSlug } = useParams();
  const workspace = useQuery(
    api.workspaces.getBySlug,
    workspaceSlug ? { slug: workspaceSlug } : "skip",
  );

  if (workspace === undefined) {
    return (
      <div className="min-h-screen flex items-center justify-center px-4">
        <Skeleton className="h-72 w-full max-w-xl" />
      </div>
    );
  }

  if (!workspace) {
    return (
      <div className="min-h-screen flex items-center justify-center px-4">
        <GlassCard className="max-w-xl w-full p-8 text-center">
          <XCircle className="w-12 h-12 text-destructive mx-auto" />
          <h1 className="mt-4 text-2xl font-black uppercase">
            Workspace not found
          </h1>
          <Link
            to="/workspaces"
            className="mt-6 inline-flex items-center gap-2 text-primary"
          >
            Back to your workspaces <ArrowRight className="w-4 h-4" />
          </Link>
        </GlassCard>
      </div>
    );
  }

  const isTrialExpired =
    workspace.trialExpiredAt !== null ||
    (workspace.suspensionReason === "trial_expired");
  const status = workspace.status;

  return (
    <div className="min-h-screen flex items-center justify-center px-4 py-16 bg-[radial-gradient(circle_at_top,_rgba(168,85,247,0.14),_transparent_45%)]">
      <GlassCard glow="purple" className="max-w-xl w-full p-8 md:p-10 text-center">
        <div className="w-16 h-16 rounded-full bg-primary/10 border border-primary/30 flex items-center justify-center mx-auto">
          {status === "pending" ? (
            <Clock3 className="w-8 h-8 text-primary" />
          ) : status === "active" ? (
            <CheckCircle2 className="w-8 h-8 text-accent" />
          ) : isTrialExpired ? (
            <CreditCard className="w-8 h-8 text-destructive" />
          ) : (
            <XCircle className="w-8 h-8 text-destructive" />
          )}
        </div>

        <p className="mt-5 text-xs uppercase tracking-[0.3em] text-primary">
          {workspace.name}
        </p>
        <h1
          className="mt-2 text-3xl font-black uppercase"
          style={{ fontFamily: "Orbitron, sans-serif" }}
        >
          {status === "pending"
            ? "Workspace request received"
            : status === "active"
              ? "Workspace approved"
              : isTrialExpired
                ? "Free trial ended"
                : status === "rejected"
                  ? "Request declined"
                  : "Workspace unavailable"}
        </h1>

        {status === "pending" && (
          <div className="mt-5 space-y-3">
            <p className="text-sm text-muted-foreground">
              Please wait while a platform administrator reviews your workspace.
            </p>
            <div className="rounded-sm border border-primary/30 bg-primary/10 px-4 py-3 text-sm text-primary">
              Your store is being approved. This page will show your approval
              status automatically.
            </div>
          </div>
        )}

        {status === "active" && (
          <div className="mt-5 space-y-4">
            <p className="text-sm text-muted-foreground">
              Your workspace is approved and ready to use.
            </p>
            {workspace.billingMode === "trial" &&
              workspace.trialEndsAt !== null && (
                <p className="text-xs text-muted-foreground">
                  Free trial ends {formatDate(workspace.trialEndsAt)}
                </p>
              )}
            <div className="flex flex-col sm:flex-row gap-3 justify-center">
              <Link
                to={`/store/${workspace.slug}`}
                className="inline-flex items-center justify-center gap-2 px-4 py-3 border border-border rounded-sm hover:border-primary"
              >
                <Store className="w-4 h-4" />
                Open storefront
              </Link>
              <Link
                to={`/store/${workspace.slug}/admin`}
                className="inline-flex items-center justify-center gap-2 px-4 py-3 bg-primary text-primary-foreground rounded-sm"
              >
                Open admin <ArrowRight className="w-4 h-4" />
              </Link>
            </div>
          </div>
        )}

        {isTrialExpired && status !== "active" && (
          <div className="mt-5 space-y-3">
            <p className="text-sm text-muted-foreground">
              Your 14-day free trial has ended. Your workspace data is safely
              retained, but access is paused until the workspace is renewed.
            </p>
            <div className="rounded-sm border border-destructive/30 bg-destructive/10 px-4 py-3 text-sm text-destructive">
              Please contact the platform administrator to pay and continue
              using your workspace.
            </div>
          </div>
        )}

        {status === "rejected" && (
          <p className="mt-5 text-sm text-muted-foreground">
            This workspace request was declined. You can submit a new request
            from your workspaces page.
          </p>
        )}

        {status === "suspended" && !isTrialExpired && (
          <p className="mt-5 text-sm text-muted-foreground">
            This workspace is temporarily suspended. Contact the platform
            administrator for assistance.
          </p>
        )}

        <Link
          to="/workspaces"
          className="mt-7 inline-flex items-center gap-2 text-sm text-primary"
        >
          Back to your workspaces <ArrowRight className="w-4 h-4" />
        </Link>
      </GlassCard>
    </div>
  );
}
