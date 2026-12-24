import { BrowserRouter, Route, Routes } from "react-router-dom";
import { DefaultProviders } from "./components/providers/default.tsx";
import AuthCallback from "./pages/auth/Callback.tsx";
import Index from "./pages/Index.tsx";
import NotFound from "./pages/NotFound.tsx";
import AppLayout from "./components/app-layout.tsx";
import ClientDiagnosticsCapture from "./components/client-diagnostics-capture.tsx";
import { lazy, Suspense } from "react";
import { Skeleton } from "@/components/ui/skeleton.tsx";

const ShopPage = lazy(() => import("./pages/shop/page.tsx"));
const ProductPage = lazy(() => import("./pages/product/page.tsx"));
const CartPage = lazy(() => import("./pages/cart/page.tsx"));
const CheckoutPage = lazy(() => import("./pages/checkout/page.tsx"));
const OrderConfirmPage = lazy(() => import("./pages/checkout/confirm.tsx"));
const AdminPage = lazy(() => import("./pages/admin/page.tsx"));
const SearchPage = lazy(() => import("./pages/search/page.tsx"));
const AboutPage = lazy(() => import("./pages/about/page.tsx"));
const LookbookPage = lazy(() => import("./pages/lookbook/page.tsx"));
const CollectionsPage = lazy(() => import("./pages/collections/page.tsx"));
const ProductCollectionPage = lazy(
  () => import("./pages/product-collection/page.tsx"),
);
const WishlistPage = lazy(() => import("./pages/wishlist/page.tsx"));
const DashboardPage = lazy(() => import("./pages/dashboard/page.tsx"));
const WorkspacePage = lazy(() => import("./pages/workspaces/page.tsx"));
const PlatformAdminPage = lazy(() => import("./pages/platform-admin/page.tsx"));
const WorkspaceInvitePage = lazy(() => import("./pages/workspace-invite/page.tsx"));
const WorkspaceStatusPage = lazy(
  () => import("./pages/workspace-status/page.tsx"),
);

function PageLoader() {
  return (
    <div className="min-h-screen pt-24 px-4 space-y-4 max-w-7xl mx-auto">
      <Skeleton className="h-8 w-48" />
      <div className="grid grid-cols-4 gap-4">
        {Array.from({ length: 8 }).map((_, i) => (
          <Skeleton key={i} className="aspect-[3/4]" />
        ))}
      </div>
    </div>
  );
}

function StoreRoutes() {
  return (
    <Routes>
      <Route element={<AppLayout />}>
        <Route index element={<Index />} />
        <Route path="collections" element={<Suspense fallback={<PageLoader />}><CollectionsPage /></Suspense>} />
        <Route path="shop" element={<Suspense fallback={<PageLoader />}><ShopPage /></Suspense>} />
        <Route path="featured" element={<Suspense fallback={<PageLoader />}><ProductCollectionPage collection="featured" /></Suspense>} />
        <Route path="trending" element={<Suspense fallback={<PageLoader />}><ProductCollectionPage collection="trending" /></Suspense>} />
        <Route path="new-arrivals" element={<Suspense fallback={<PageLoader />}><ProductCollectionPage collection="newArrival" /></Suspense>} />
        <Route path="product/:slug" element={<Suspense fallback={<PageLoader />}><ProductPage /></Suspense>} />
        <Route path="cart" element={<Suspense fallback={<PageLoader />}><CartPage /></Suspense>} />
        <Route path="checkout" element={<Suspense fallback={<PageLoader />}><CheckoutPage /></Suspense>} />
        <Route path="order/confirm" element={<Suspense fallback={<PageLoader />}><OrderConfirmPage /></Suspense>} />
        <Route path="dashboard" element={<Suspense fallback={<PageLoader />}><DashboardPage /></Suspense>} />
        <Route path="profile" element={<Suspense fallback={<PageLoader />}><DashboardPage /></Suspense>} />
        <Route path="wishlist" element={<Suspense fallback={<PageLoader />}><WishlistPage /></Suspense>} />
        <Route path="admin" element={<Suspense fallback={<PageLoader />}><AdminPage /></Suspense>} />
        <Route path="search" element={<Suspense fallback={<PageLoader />}><SearchPage /></Suspense>} />
        <Route path="about" element={<Suspense fallback={<PageLoader />}><AboutPage /></Suspense>} />
        <Route path="lookbook" element={<Suspense fallback={<PageLoader />}><LookbookPage /></Suspense>} />
        <Route path="workspaces" element={<Suspense fallback={<PageLoader />}><WorkspacePage /></Suspense>} />
      </Route>
      <Route path="*" element={<NotFound />} />
    </Routes>
  );
}

export default function App() {
  return (
    <DefaultProviders>
      <BrowserRouter>
        <ClientDiagnosticsCapture>
          <Routes>
            <Route path="/auth/callback" element={<AuthCallback />} />
            <Route
              path="/platform-admin"
              element={<Suspense fallback={<PageLoader />}><PlatformAdminPage /></Suspense>}
            />
            <Route
              path="/workspace-invite/:token"
              element={<Suspense fallback={<PageLoader />}><WorkspaceInvitePage /></Suspense>}
            />
            <Route
              path="/store/:workspaceSlug/status"
              element={<Suspense fallback={<PageLoader />}><WorkspaceStatusPage /></Suspense>}
            />
            <Route path="/store/:workspaceSlug/*" element={<StoreRoutes />} />
            <Route path="/*" element={<StoreRoutes />} />
          </Routes>
        </ClientDiagnosticsCapture>
      </BrowserRouter>
    </DefaultProviders>
  );
}
