import { useState } from "react";
import { Authenticated, Unauthenticated, useMutation, useQuery } from "convex/react";
import { useNavigate, useParams } from "react-router-dom";
import { toast } from "sonner";
import { Check, Mail } from "lucide-react";
import { api } from "@/convex/_generated/api.js";
import GlassCard from "@/components/glass-card.tsx";
import { SignInButton } from "@/components/ui/signin.tsx";
import { Skeleton } from "@/components/ui/skeleton.tsx";

function InvitationDetails({ token }: { token: string }) {
  const navigate = useNavigate();
  const [accepting, setAccepting] = useState(false);
  const [now] = useState(Date.now);
  const user = useQuery(api.users.getCurrentUser);
  const preview = useQuery(api.workspaces.getInvitationPreview, {
    token,
    now,
  });
  const acceptInvitation = useMutation(api.workspaces.acceptWorkspaceInvitation);

  if (preview === undefined || user === undefined) {
    return <Skeleton className="h-56 w-full" />;
  }
  if (!preview) {
    return (
      <GlassCard className="p-8 text-center space-y-3">
        <h1 className="text-xl font-black uppercase">Invitation unavailable</h1>
        <p className="text-sm text-muted-foreground">
          This invitation may have expired, been revoked, or the workspace may be inactive.
        </p>
      </GlassCard>
    );
  }

  const signedInEmail = user?.email?.trim().toLowerCase();
  const emailMatches = signedInEmail === preview.email;

  const accept = async () => {
    setAccepting(true);
    try {
      const workspace = await acceptInvitation({ token });
      toast.success(`You joined ${workspace.workspaceName}`);
      navigate(`/store/${workspace.workspaceSlug}/admin`, { replace: true });
    } catch (error) {
      toast.error(error instanceof Error ? error.message : "Unable to accept invitation");
    } finally {
      setAccepting(false);
    }
  };

  return (
    <GlassCard className="p-8 text-center space-y-5">
      <div className="mx-auto flex h-12 w-12 items-center justify-center rounded-full border border-primary/30 bg-primary/10">
        <Mail className="h-5 w-5 text-primary" />
      </div>
      <div>
        <p className="text-xs uppercase tracking-[0.3em] text-primary">Workspace invitation</p>
        <h1 className="mt-2 text-2xl font-black uppercase">{preview.workspaceName}</h1>
        <p className="mt-2 text-sm text-muted-foreground">
          You were invited as staff using <strong>{preview.email}</strong>.
        </p>
      </div>
      {!emailMatches ? (
        <div className="space-y-3">
          <p className="text-sm text-destructive">
            Sign in with {preview.email} to accept this invitation.
            {signedInEmail ? ` You are currently signed in as ${signedInEmail}.` : ""}
          </p>
          <SignInButton className="mx-auto" signOutText="Switch account" />
        </div>
      ) : (
        <button
          type="button"
          onClick={() => void accept()}
          disabled={accepting}
          className="mx-auto inline-flex items-center gap-2 rounded-sm bg-primary px-5 py-3 text-sm font-bold uppercase tracking-widest text-primary-foreground disabled:opacity-50"
        >
          <Check className="h-4 w-4" /> {accepting ? "Joining..." : "Accept invitation"}
        </button>
      )}
    </GlassCard>
  );
}

export default function WorkspaceInvitePage() {
  const { token } = useParams();

  return (
    <main className="min-h-screen flex items-center justify-center bg-background px-4 py-10">
      <div className="w-full max-w-xl">
        {token ? (
          <>
            <Authenticated>
              <InvitationDetails token={token} />
            </Authenticated>
            <Unauthenticated>
              <GlassCard className="p-8 text-center space-y-4">
                <h1 className="text-2xl font-black uppercase">Sign in to accept</h1>
                <p className="text-sm text-muted-foreground">
                  Sign in with the email address that received this workspace invitation.
                </p>
                <SignInButton className="mx-auto" />
              </GlassCard>
            </Unauthenticated>
          </>
        ) : (
          <GlassCard className="p-8 text-center">
            <h1 className="text-xl font-black uppercase">Invalid invitation link</h1>
          </GlassCard>
        )}
      </div>
    </main>
  );
}
