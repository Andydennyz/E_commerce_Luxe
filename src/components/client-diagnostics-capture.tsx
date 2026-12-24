import {
  Component,
  useCallback,
  useEffect,
  type ErrorInfo,
  type ReactNode,
} from "react";
import { useMutation } from "convex/react";
import { api } from "@/convex/_generated/api.js";

type ClientErrorSource = "window_error" | "unhandled_rejection" | "react_error";

type ErrorBoundaryProps = {
  children: ReactNode;
  onError: (error: Error, componentStack: string) => void;
};

class DiagnosticErrorBoundary extends Component<
  ErrorBoundaryProps,
  { hasError: boolean }
> {
  state = { hasError: false };

  static getDerivedStateFromError() {
    return { hasError: true };
  }

  componentDidCatch(error: Error, info: ErrorInfo) {
    this.props.onError(error, info.componentStack ?? "");
  }

  render() {
    if (this.state.hasError) {
      return (
        <main className="flex min-h-screen items-center justify-center bg-background px-4">
          <section className="max-w-lg rounded-xl border border-destructive/30 bg-card p-8 text-center">
            <h1 className="text-xl font-semibold">Something went wrong</h1>
            <p className="mt-2 text-sm text-muted-foreground">
              The error has been recorded. Reload the page to try again.
            </p>
            <button
              type="button"
              onClick={() => window.location.reload()}
              className="mt-5 rounded-lg border border-primary/30 px-4 py-2 text-sm text-primary"
            >
              Reload page
            </button>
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

export default function ClientDiagnosticsCapture({
  children,
}: {
  children: ReactNode;
}) {
  const captureError = useMutation(api.platformDiagnostics.reportClientError);
  const report = useCallback(
    (source: ClientErrorSource, message: string, stack?: string) => {
      void captureError({
        source,
        message,
        ...(stack ? { stack } : {}),
        route: window.location.pathname,
        userAgent: navigator.userAgent,
      }).catch((error: unknown) => {
        console.warn("Unable to record client diagnostic:", error);
      });
    },
    [captureError],
  );

  useEffect(() => {
    const onWindowError = (event: ErrorEvent) => {
      report(
        "window_error",
        event.message || "Uncaught browser error",
        event.error instanceof Error ? event.error.stack : undefined,
      );
    };
    const onUnhandledRejection = (event: PromiseRejectionEvent) => {
      const reason = event.reason;
      report(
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
      ),
    [report],
  );

  return (
    <DiagnosticErrorBoundary onError={onReactError}>
      {children}
    </DiagnosticErrorBoundary>
  );
}
