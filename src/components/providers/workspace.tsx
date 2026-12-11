import { createContext, useContext, type ReactNode } from "react";
import { useParams } from "react-router-dom";
import { useQuery } from "convex/react";
import { api } from "@/convex/_generated/api.js";
import type { Id } from "@/convex/_generated/dataModel.d.ts";

interface WorkspaceContextValue {
  slug?: string;
  name: string;
  workspace: {
    _id: Id<"workspaces">;
    name: string;
    slug: string;
    status: "pending" | "active" | "rejected" | "suspended" | "archived";
    isDefault: boolean;
  } | null | undefined;
}

const WorkspaceContext = createContext<WorkspaceContextValue | null>(null);

export function WorkspaceProvider({ children }: { children: ReactNode }) {
  const { workspaceSlug } = useParams();
  const slug = workspaceSlug || undefined;
  const workspace = useQuery(
    api.workspaces.getBySlug,
    slug ? { slug } : "skip",
  );

  return (
    <WorkspaceContext.Provider
      value={{
        slug,
        name: workspace?.name ?? (slug ? "Workspace" : "PD STORES"),
        workspace,
      }}
    >
      {children}
    </WorkspaceContext.Provider>
  );
}

export function useWorkspace() {
  const context = useContext(WorkspaceContext);
  if (!context) throw new Error("useWorkspace must be used within WorkspaceProvider");
  return context;
}

export function workspacePath(slug: string | undefined, path: string) {
  const normalizedPath = path.startsWith("/") ? path : `/${path}`;
  return slug ? `/store/${slug}${normalizedPath}` : normalizedPath;
}
