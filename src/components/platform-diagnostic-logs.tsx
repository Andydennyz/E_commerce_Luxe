import { useMemo, useState } from "react";
import { useMutation, useQuery } from "convex/react";
import {
  Bug,
  Check,
  CheckCircle2,
  ClipboardCopy,
  Search,
  ShieldAlert,
} from "lucide-react";
import { toast } from "sonner";
import { api } from "@/convex/_generated/api.js";
import type { Id } from "@/convex/_generated/dataModel.d.ts";
import GlassCard from "@/components/glass-card.tsx";
import { Skeleton } from "@/components/ui/skeleton.tsx";

type StatusFilter = "all" | "open" | "resolved";

const sourceLabels = {
  window_error: "Browser error",
  unhandled_rejection: "Unhandled promise",
  react_error: "React render error",
  user_report: "User-reported problem",
} as const;

export default function PlatformDiagnosticLogs() {
  const logs = useQuery(api.platformDiagnostics.listRecentClientErrors);
  const resolveLog = useMutation(api.platformDiagnostics.resolveClientError);
  const [statusFilter, setStatusFilter] = useState<StatusFilter>("open");
  const [search, setSearch] = useState("");
  const [workingId, setWorkingId] = useState<Id<"platformClientErrors"> | null>(
    null,
  );

  const visibleLogs = useMemo(() => {
    if (!logs) return [];
    const term = search.trim().toLowerCase();
    return logs.filter((log) => {
      if (statusFilter !== "all" && log.status !== statusFilter) return false;
      if (!term) return true;
      return [log.message, log.route, log.actorEmail, sourceLabels[log.source]]
        .join(" ")
        .toLowerCase()
        .includes(term);
    });
  }, [logs, search, statusFilter]);

  const markResolved = async (errorId: Id<"platformClientErrors">) => {
    setWorkingId(errorId);
    try {
      await resolveLog({ errorId });
      toast.success("Diagnostic marked as resolved");
    } catch (error) {
      toast.error(
        error instanceof Error
          ? error.message
          : "Unable to update diagnostic status",
      );
    } finally {
      setWorkingId(null);
    }
  };

  const copyDetails = async (log: NonNullable<typeof logs>[number]) => {
    try {
      await navigator.clipboard.writeText(
        [
          `${sourceLabels[log.source]} · ${new Date(log.createdAt).toISOString()}`,
          `Route: ${log.route}`,
          `User: ${log.actorEmail ?? "unknown"}`,
          `Message: ${log.message}`,
          log.stack ? `Stack:\n${log.stack}` : "",
          log.userAgent ? `Browser: ${log.userAgent}` : "",
        ]
          .filter(Boolean)
          .join("\n"),
      );
      toast.success("Diagnostic details copied");
    } catch (error) {
      console.error("Unable to copy diagnostic details:", error);
      toast.error("Unable to copy diagnostic details");
    }
  };

  const openCount = logs?.filter((log) => log.status === "open").length ?? 0;
  const resolvedCount =
    logs?.filter((log) => log.status === "resolved").length ?? 0;

  return (
    <section className="space-y-4">
      <div className="flex flex-col gap-4 sm:flex-row sm:items-end sm:justify-between">
        <div>
          <p className="text-[11px] font-semibold uppercase tracking-[0.22em] text-primary">
            Observability
          </p>
          <h2 className="mt-1 flex items-center gap-2 text-xl font-semibold tracking-tight">
            <Bug className="h-5 w-5 text-primary" />
            Diagnostics &amp; client errors
          </h2>
          <p className="mt-1 max-w-2xl text-sm text-muted-foreground">
            Browser exceptions, unhandled promises, React render failures, and
            reports from signed-in or anonymous visitors. Keeps the latest 100
            logs; records expire after 30 days.
          </p>
        </div>
        <div className="flex gap-2 text-xs">
          <span className="rounded-full border border-destructive/25 bg-destructive/5 px-3 py-1.5 text-destructive">
            {openCount} open
          </span>
          <span className="rounded-full border border-emerald-400/20 bg-emerald-400/5 px-3 py-1.5 text-emerald-300">
            {resolvedCount} resolved
          </span>
        </div>
      </div>

      <GlassCard className="overflow-hidden rounded-xl">
        <div className="flex flex-col gap-3 border-b border-border/60 p-4 sm:flex-row">
          <label className="relative min-w-0 flex-1">
            <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" />
            <input
              value={search}
              onChange={(event) => setSearch(event.target.value)}
              placeholder="Search message, route, or user"
              aria-label="Search diagnostic logs"
              className="w-full rounded-lg border border-border bg-background/70 py-2.5 pl-9 pr-3 text-sm outline-none focus:border-primary/60"
            />
          </label>
          <select
            value={statusFilter}
            onChange={(event) =>
              setStatusFilter(event.target.value as StatusFilter)
            }
            aria-label="Filter diagnostic logs by status"
            className="rounded-lg border border-border bg-background px-3 py-2.5 text-sm outline-none focus:border-primary/60"
          >
            <option value="open">Open only</option>
            <option value="resolved">Resolved</option>
            <option value="all">All statuses</option>
          </select>
        </div>

        {logs === undefined ? (
          <div className="space-y-3 p-5">
            <Skeleton className="h-16 w-full" />
            <Skeleton className="h-16 w-full" />
          </div>
        ) : visibleLogs.length === 0 ? (
          <div className="flex flex-col items-center px-5 py-12 text-center">
            {openCount === 0 && statusFilter === "open" && !search ? (
              <CheckCircle2 className="h-8 w-8 text-emerald-300" />
            ) : (
              <ShieldAlert className="h-8 w-8 text-muted-foreground" />
            )}
            <p className="mt-3 font-medium">
              {openCount === 0 && statusFilter === "open" && !search
                ? "No open client errors"
                : "No matching diagnostics"}
            </p>
            <p className="mt-1 text-sm text-muted-foreground">
              Browser and React errors will appear here when captured.
            </p>
          </div>
        ) : (
          <ol className="divide-y divide-border/50">
            {visibleLogs.map((log) => (
              <li key={log._id} className="space-y-3 p-4 sm:p-5">
                <div className="flex flex-col gap-3 sm:flex-row sm:items-start sm:justify-between">
                  <div className="flex min-w-0 gap-3">
                    <span className="mt-0.5 flex h-8 w-8 shrink-0 items-center justify-center rounded-lg border border-destructive/20 bg-destructive/5">
                      <Bug className="h-4 w-4 text-destructive" />
                    </span>
                    <div className="min-w-0">
                      <div className="flex flex-wrap items-center gap-2">
                        <span className="text-xs font-semibold uppercase tracking-wider text-primary">
                          {sourceLabels[log.source]}
                        </span>
                        <span
                          className={`rounded-full border px-2 py-0.5 text-[10px] uppercase tracking-wider ${
                            log.status === "open"
                              ? "border-destructive/25 bg-destructive/5 text-destructive"
                              : "border-emerald-400/20 bg-emerald-400/5 text-emerald-300"
                          }`}
                        >
                          {log.status}
                        </span>
                      </div>
                      <p className="mt-2 break-words text-sm font-medium">
                        {log.message}
                      </p>
                      <p className="mt-1 break-all font-mono text-xs text-muted-foreground">
                        {log.route}
                      </p>
                      <p className="mt-1 text-xs text-muted-foreground">
                        {new Date(log.createdAt).toLocaleString()}
                        {" · "}
                        {log.actorEmail ?? "Anonymous visitor"}
                      </p>
                    </div>
                  </div>

                  <div className="flex shrink-0 gap-2 sm:pl-3">
                    <button
                      type="button"
                      onClick={() => void copyDetails(log)}
                      className="inline-flex items-center gap-1.5 rounded-lg border border-border px-3 py-2 text-xs text-muted-foreground transition-colors hover:border-primary/40 hover:text-primary"
                    >
                      <ClipboardCopy className="h-3.5 w-3.5" />
                      Copy
                    </button>
                    {log.status === "open" && (
                      <button
                        type="button"
                        onClick={() => void markResolved(log._id)}
                        disabled={workingId === log._id}
                        className="inline-flex items-center gap-1.5 rounded-lg border border-emerald-400/20 px-3 py-2 text-xs text-emerald-300 transition-colors hover:bg-emerald-400/5 disabled:opacity-50"
                      >
                        <Check className="h-3.5 w-3.5" />
                        {workingId === log._id ? "Saving..." : "Resolve"}
                      </button>
                    )}
                  </div>
                </div>

                {(log.stack || log.userAgent) && (
                  <details className="ml-11 rounded-lg border border-border/60 bg-background/50 px-3 py-2">
                    <summary className="cursor-pointer text-xs text-muted-foreground">
                      Technical details
                    </summary>
                    {log.stack && (
                      <pre className="mt-3 max-h-64 overflow-auto whitespace-pre-wrap break-words font-mono text-[11px] leading-5 text-muted-foreground">
                        {log.stack}
                      </pre>
                    )}
                    {log.userAgent && (
                      <p className="mt-3 break-all text-[11px] leading-5 text-muted-foreground">
                        {log.userAgent}
                      </p>
                    )}
                  </details>
                )}
              </li>
            ))}
          </ol>
        )}
      </GlassCard>
      <p className="text-xs text-muted-foreground">
        Convex server function logs are available in the Convex deployment
        dashboard. Storefront sync failures remain listed in the replica panel.
      </p>
    </section>
  );
}
