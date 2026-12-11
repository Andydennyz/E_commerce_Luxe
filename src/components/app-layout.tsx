import { Outlet } from "react-router-dom";
import Navbar from "@/components/navbar.tsx";
import Footer from "@/components/footer.tsx";
import { WorkspaceProvider, useWorkspace } from "@/components/providers/workspace.tsx";
import { Skeleton } from "@/components/ui/skeleton.tsx";
import { GuestCartProvider } from "@/components/providers/guest-cart.tsx";

function StorefrontLayout() {
  const { slug, workspace } = useWorkspace();
  if (slug && workspace === undefined) {
    return <div className="min-h-screen pt-24 px-4"><Skeleton className="h-64 max-w-7xl mx-auto" /></div>;
  }
  if (slug && (!workspace || workspace.status !== "active")) {
    return (
      <div className="min-h-screen flex items-center justify-center px-4 pt-24">
        <div className="max-w-lg text-center">
          <h1 className="text-2xl font-black uppercase">Store unavailable</h1>
          <p className="mt-3 text-muted-foreground">
            This workspace has not been approved or is no longer available.
          </p>
        </div>
      </div>
    );
  }

  return (
    <GuestCartProvider>
      <div className="min-h-screen flex flex-col bg-background">
        <Navbar />
        <main className="flex-1">
          <Outlet />
        </main>
        <Footer />
      </div>
    </GuestCartProvider>
  );
}

export default function AppLayout() {
  return (
    <WorkspaceProvider>
      <StorefrontLayout />
    </WorkspaceProvider>
  );
}
