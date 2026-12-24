import {
  Component,
  useCallback,
  useEffect,
  useRef,
  useState,
  type ErrorInfo,
  type FormEvent,
  type ReactNode,
} from "react";
import { useMutation } from "convex/react";
import { Bug, Mail, Send } from "lucide-react";
import { toast } from "sonner";
import { api } from "@/convex/_generated/api.js";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog.tsx";

type ClientErrorSource = "window_error" | "unhandled_rejection" | "react_error";
type SubmissionResult = "sent" | "rate_limited" | "failed";

type ErrorBoundaryProps = {
  children: ReactNode;
  onError: (error: Error, componentStack: string) => Promise<SubmissionResult>;
};

class DiagnosticErrorBoundary extends Component<
  ErrorBoundaryProps,
  { hasError: boolean; reportStatus: "sending" | SubmissionResult }
> {
  state: { hasError: boolean; reportStatus: "sending" | SubmissionResult } = {
    hasError: false,
    reportStatus: "sending",
  };

  static getDerivedStateFromError() {
    return { hasError: true };
  }

  componentDidCatch(error: Error, info: ErrorInfo) {
    void this.props
      .onError(error, info.componentStack ?? "")
      .then((reportStatus) => this.setState({ reportStatus }));
  }

  render() {
    if (this.state.hasError) {
      const { reportStatus } = this.state;
      return (
        <main className="flex min-h-screen items-center justify-center bg-background px-4">
          <section className="max-w-lg rounded-xl border border-destructive/30 bg-card p-8 text-center">
            <h1 className="text-xl font-semibold">Something went wrong</h1>
            <p className="mt-2 text-sm text-muted-foreground" role="status">
              {reportStatus === "sending"
                ? "Sending an error report..."
                : reportStatus === "sent"
                  ? "We've sent an error report to the developer for review."
                  : "We couldn't send the report automatically. Please use Report a problem or contact the developer."}
            </p>
            <a
              href="mailto:khaliddina688@gmail.com?subject=Website%20problem"
              className="mt-3 inline-flex items-center gap-2 text-sm text-primary underline"
            >
              <Mail className="h-4 w-4" /> khaliddina688@gmail.com
            </a>
            <div>
              <button
                type="button"
                onClick={() => window.location.reload()}
                className="mt-5 rounded-lg border border-primary/30 px-4 py-2 text-sm text-primary"
              >
                Reload page
              </button>
            </div>
          </section>
        </main>
      );
    }
    return this.props.children;
  }
}

function errorMessage(reason: unknown): string {
  if (reason instanceof Error) return reason.message || reason.name;
  if (typeof reason === "string") return reason;
  try {
    return JSON.stringify(reason) ?? String(reason);
  } catch {
    return String(reason);
  }
}

function createClientId() {
  const createId = () =>
    typeof crypto !== "undefined" && typeof crypto.randomUUID === "function"
      ? crypto.randomUUID()
      : `${Date.now()}-${Math.random().toString(36).slice(2)}`;
  try {
    const storedId = window.localStorage.getItem("luxe-client-report-id");
    if (storedId && storedId.length >= 16 && storedId.length <= 80) {
      return storedId;
    }
    const clientId = createId();
    window.localStorage.setItem("luxe-client-report-id", clientId);
    return clientId;
  } catch {
    return createId();
  }
}

function ClientProblemReport({ clientId }: { clientId: string }) {
  const submitReport = useMutation(
    api.platformDiagnostics.submitClientProblemReport,
  );
  const [open, setOpen] = useState(false);
  const [message, setMessage] = useState("");
  const [contactEmail, setContactEmail] = useState("");
  const [sending, setSending] = useState(false);

  const submit = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    if (sending) return;
    setSending(true);
    try {
      const result = await submitReport({
        message,
        ...(contactEmail.trim() ? { contactEmail: contactEmail.trim() } : {}),
        route: window.location.pathname,
        userAgent: navigator.userAgent,
        clientId,
      });
      if (result === "rate_limited") {
        toast.error(
          "You've sent several reports recently. Please email the developer if this is urgent.",
        );
        return;
      }
      toast.success("Your report was sent to the developer for review.");
      setMessage("");
      setContactEmail("");
      setOpen(false);
    } catch (error) {
      console.error("Unable to submit client problem report:", error);
      toast.error(
        error instanceof Error
          ? error.message
          : "Unable to send your report. Please email the developer.",
      );
    } finally {
      setSending(false);
    }
  };

  return (
    <>
      <button
        type="button"
        onClick={() => setOpen(true)}
        className="fixed bottom-4 left-4 z-40 inline-flex items-center gap-2 rounded-full border border-primary/40 bg-card/95 px-4 py-2.5 text-xs font-semibold text-primary shadow-lg backdrop-blur transition-colors hover:bg-primary/10"
      >
        <Bug className="h-4 w-4" />
        Report a problem
      </button>
      <Dialog
        open={open}
        onOpenChange={(nextOpen) => {
          if (!sending) setOpen(nextOpen);
        }}
      >
        <DialogContent
          className="border-primary/20 bg-card sm:max-w-lg"
          showCloseButton={!sending}
        >
          <DialogHeader>
            <DialogTitle>Report a problem</DialogTitle>
            <DialogDescription>
              Tell us what happened and we’ll review it. The current page and
              browser details are included; automatic error reports also include
              technical error details. A random browser ID helps limit spam.
              Don’t include passwords or payment information.
            </DialogDescription>
          </DialogHeader>
          <form onSubmit={(event) => void submit(event)} className="space-y-4">
            <label className="block space-y-2 text-sm">
              <span>What went wrong?</span>
              <textarea
                required
                minLength={5}
                maxLength={2000}
                rows={5}
                value={message}
                onChange={(event) => setMessage(event.target.value)}
                placeholder="Describe the issue and what you were trying to do..."
                className="w-full resize-y rounded-md border border-border bg-background px-3 py-2 outline-none focus:border-primary"
              />
            </label>
            <label className="block space-y-2 text-sm">
              <span>Email for follow-up (optional)</span>
              <input
                type="email"
                maxLength={254}
                value={contactEmail}
                onChange={(event) => setContactEmail(event.target.value)}
                placeholder="you@example.com"
                className="w-full rounded-md border border-border bg-background px-3 py-2 outline-none focus:border-primary"
              />
            </label>
            <div className="flex flex-col gap-3 border-t border-border/60 pt-4 sm:flex-row sm:items-center sm:justify-between">
              <a
                href="mailto:khaliddina688@gmail.com?subject=Website%20problem"
                className="inline-flex items-center gap-2 text-sm text-muted-foreground underline hover:text-primary"
              >
                <Mail className="h-4 w-4" />
                Email Khalid · khaliddina688@gmail.com
              </a>
              <DialogFooter className="sm:justify-end">
                <button
                  type="button"
                  onClick={() => setOpen(false)}
                  disabled={sending}
                  className="rounded-md border border-border px-4 py-2 text-sm text-muted-foreground disabled:opacity-50"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={sending || message.trim().length < 5}
                  className="inline-flex items-center justify-center gap-2 rounded-md bg-primary px-4 py-2 text-sm font-medium text-primary-foreground disabled:opacity-50"
                >
                  <Send className="h-4 w-4" />
                  {sending ? "Sending..." : "Send report"}
                </button>
              </DialogFooter>
            </div>
          </form>
        </DialogContent>
      </Dialog>
    </>
  );
}

export default function ClientDiagnosticsCapture({
  children,
}: {
  children: ReactNode;
}) {
  const captureError = useMutation(api.platformDiagnostics.reportClientError);
  const [clientId] = useState(createClientId);
  const lastErrorNoticeAt = useRef(0);

  const report = useCallback(
    async (
      source: ClientErrorSource,
      message: string,
      stack?: string,
      notifyUser = true,
    ): Promise<SubmissionResult> => {
      try {
        const result = await captureError({
          source,
          message,
          ...(stack ? { stack } : {}),
          route: window.location.pathname,
          userAgent: navigator.userAgent,
          clientId,
        });
        if (notifyUser && Date.now() - lastErrorNoticeAt.current >= 5000) {
          lastErrorNoticeAt.current = Date.now();
          toast[result === "sent" ? "info" : "error"](
            result === "sent"
              ? "We sent an error report to the developer for review."
              : "We couldn't send the error report automatically. Use Report a problem to tell us what happened.",
          );
        }
        return result;
      } catch (error) {
        console.warn("Unable to record client diagnostic:", error);
        if (notifyUser && Date.now() - lastErrorNoticeAt.current >= 5000) {
          lastErrorNoticeAt.current = Date.now();
          toast.error(
            "We couldn't send the error report automatically. Use Report a problem or email the developer.",
          );
        }
        return "failed";
      }
    },
    [captureError, clientId],
  );

  useEffect(() => {
    const onWindowError = (event: ErrorEvent) => {
      void report(
        "window_error",
        event.message || "Uncaught browser error",
        event.error instanceof Error ? event.error.stack : undefined,
      );
    };
    const onUnhandledRejection = (event: PromiseRejectionEvent) => {
      const reason = event.reason;
      void report(
        "unhandled_rejection",
        errorMessage(reason) || "Unhandled promise rejection",
        reason instanceof Error ? reason.stack : undefined,
      );
    };

    window.addEventListener("error", onWindowError);
    window.addEventListener("unhandledrejection", onUnhandledRejection);
    return () => {
      window.removeEventListener("error", onWindowError);
      window.removeEventListener("unhandledrejection", onUnhandledRejection);
    };
  }, [report]);

  const onReactError = useCallback(
    (error: Error, componentStack: string) =>
      report(
        "react_error",
        error.message || error.name,
        [error.stack, componentStack].filter(Boolean).join("\n\n"),
        false,
      ),
    [report],
  );

  return (
    <>
      <DiagnosticErrorBoundary onError={onReactError}>
        {children}
      </DiagnosticErrorBoundary>
      <ClientProblemReport clientId={clientId} />
    </>
  );
}
