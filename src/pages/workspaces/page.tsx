import { useState } from "react";
import { Authenticated, Unauthenticated, useMutation, useQuery } from "convex/react";
import { Link } from "react-router-dom";
import { toast } from "sonner";
import { ArrowRight, Store } from "lucide-react";
import { api } from "@/convex/_generated/api.js";
import GlassCard from "@/components/glass-card.tsx";
import { SignInButton } from "@/components/ui/signin.tsx";
import { workspacePath } from "@/components/providers/workspace.tsx";

function WorkspaceList() {
  const workspaces = useQuery(api.workspaces.getMyWorkspaces);
  const requestWorkspace = useMutation(api.workspaces.requestWorkspace);
  const [name, setName] = useState("");
  const [submitting, setSubmitting] = useState(false);

  const submit = async (event: React.FormEvent) => {
    event.preventDefault();
    setSubmitting(true);
    try {
      const request = await requestWorkspace({ name });
      setName("");
      toast.success(`Workspace request sent. Your URL will be /store/${request.slug}.`);
    } catch (error) {
      toast.error(error instanceof Error ? error.message : "Unable to request workspace");
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="space-y-8">
      <GlassCard glow="purple" className="p-6 md:p-8">
        <p className="text-xs uppercase tracking-[0.3em] text-primary font-semibold">Sell with Luxe</p>
        <h1 className="mt-2 text-3xl font-black uppercase" style={{ fontFamily: "Orbitron, sans-serif" }}>
          Create a workspace
        </h1>
        <p className="mt-3 text-sm text-muted-foreground">
          Choose your store name. A platform admin must approve your request before your storefront and admin panel become available.
        </p>
        <form onSubmit={submit} className="mt-6 flex flex-col sm:flex-row gap-3">
          <input
            required
            minLength={2}
            maxLength={60}
            value={name}
            onChange={(event) => setName(event.target.value)}
            placeholder="Your workspace name"
            className="flex-1 bg-secondary border border-border rounded-sm px-4 py-3 text-sm outline-none focus:border-primary"
          />
          <button
            type="submit"
            disabled={submitting || !name.trim()}
            className="px-5 py-3 bg-primary text-primary-foreground rounded-sm text-sm font-bold uppercase tracking-widest disabled:opacity-50"
          >
            {submitting ? "Sending..." : "Request workspace"}
          </button>
        </form>
      </GlassCard>

      <section>
        <h2 className="mb-4 text-lg font-black uppercase tracking-widest">Your workspaces</h2>
        {workspaces === undefined ? (
          <p className="text-sm text-muted-foreground">Loading your workspaces…</p>
        ) : workspaces.length === 0 ? (
          <GlassCard className="p-6 text-sm text-muted-foreground">
            You have no workspace requests yet.
          </GlassCard>
        ) : (
          <div className="space-y-3">
            {workspaces.map((workspace) => (
              <GlassCard key={workspace._id} className="p-5 flex flex-col sm:flex-row sm:items-center gap-4">
                <div className="w-11 h-11 rounded-sm bg-primary/10 border border-primary/30 flex items-center justify-center">
                  <Store className="w-5 h-5 text-primary" />
                </div>
                <div className="flex-1 min-w-0">
                  <h3 className="font-bold">{workspace.name}</h3>
                  <p className="text-xs text-muted-foreground">
                    {workspace.isDefault ? "Your original PD STORES profile" : `/store/${workspace.slug}`}
                  </p>
                </div>
                {workspace.status === "pending" && !workspace.isDefault ? (
                  <Link
                    to={`/store/${workspace.slug}/status`}
                    className="px-3 py-2 border border-primary/30 text-primary rounded-sm text-xs uppercase tracking-wider hover:bg-primary/10"
                  >
                    View waiting page
                  </Link>
                ) : (
                  <span className="px-2.5 py-1 text-xs uppercase tracking-widest border border-border rounded-sm text-muted-foreground">
                    {workspace.isDefault ? "Default store" : workspace.status}
                  </span>
                )}
                {workspace.status === "active" && !workspace.isDefault && (
                  <div className="flex gap-2">
                    <Link
                      to={workspacePath(workspace.slug, "/")}
                      className="px-3 py-2 border border-border rounded-sm text-xs uppercase tracking-wider hover:border-primary"
                    >
                      Storefront
                    </Link>
                    <Link
                      to={workspacePath(workspace.slug, "/admin")}
                      className="flex items-center gap-2 px-3 py-2 bg-primary/10 border border-primary/30 text-primary rounded-sm text-xs uppercase tracking-wider"
                    >
                      Admin <ArrowRight className="w-3 h-3" />
                    </Link>
                  </div>
                )}
              </GlassCard>
            ))}
          </div>
        )}
      </section>
    </div>
  );
}

export default function WorkspacesPage() {
  return (
    <div className="min-h-screen pt-24 px-4 md:px-6">
      <div className="max-w-4xl mx-auto py-8">
        <Authenticated>
          <WorkspaceList />
        </Authenticated>
        <Unauthenticated>
          <GlassCard className="max-w-lg mx-auto p-8 text-center space-y-4">
            <h1 className="text-2xl font-black uppercase">Sign in to create a workspace</h1>
            <SignInButton className="mx-auto" />
          </GlassCard>
        </Unauthenticated>
      </div>
    </div>
  );
}
