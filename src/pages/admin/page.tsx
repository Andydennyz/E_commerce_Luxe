import { useQuery, useMutation, usePaginatedQuery } from "convex/react";
import { api } from "@/convex/_generated/api.js";
import { useEffect, useRef, useState } from "react";
import { motion, AnimatePresence } from "motion/react";
import { toast } from "sonner";
import { Authenticated, Unauthenticated } from "convex/react";
import { SignInButton } from "@/components/ui/signin.tsx";
import GlassCard from "@/components/glass-card.tsx";
import { Skeleton } from "@/components/ui/skeleton.tsx";
import { useAuth } from "@usehercules/auth/react";
import {
  LayoutDashboard,
  Package,
  ShoppingBag,
  Users,
  Tag,
  Plus,
  Trash2,
  Edit2,
  X,
  TrendingUp,
  DollarSign,
  ShoppingCart,
  Search,
  Shield,
  Check,
  BarChart3,
  Video,
  LogOut,
  Gift,
  Globe,
  Copy,
  UserPlus,
  MessageCircle,
} from "lucide-react";
import { cn } from "@/lib/utils.ts";
import NeonButton from "@/components/neon-button.tsx";
import type { Doc, Id } from "@/convex/_generated/dataModel.d.ts";
import {
  BarChart,
  Bar,
  XAxis,
  YAxis,
  Tooltip,
  ResponsiveContainer,
  CartesianGrid,
} from "recharts";
import AdminImageUploader from "@/components/admin-image-uploader.tsx";
import VideosTab from "./_components/videos-tab.tsx";
import AboutSocialsTab from "./_components/about-socials-tab.tsx";
import { useWorkspace, workspacePath } from "@/components/providers/workspace.tsx";
import MessageThread from "@/components/message-thread.tsx";

type AdminTab = "dashboard" | "orders" | "messages" | "products" | "users" | "categories" | "videos" | "referrals" | "about" | "team";

const ORDER_STATUSES = [
  "pending",
  "confirmed",
  "processing",
  "shipped",
  "delivered",
  "cancelled",
] as const;

const STATUS_COLORS: Record<string, string> = {
  pending: "text-[oklch(0.75_0.15_60)] bg-[oklch(0.75_0.15_60)]/10 border-[oklch(0.75_0.15_60)]/30",
  confirmed: "text-accent bg-accent/10 border-accent/30",
  processing: "text-primary bg-primary/10 border-primary/30",
  shipped: "text-[oklch(0.72_0.2_220)] bg-[oklch(0.72_0.2_220)]/10 border-[oklch(0.72_0.2_220)]/30",
  delivered: "text-[oklch(0.7_0.18_190)] bg-[oklch(0.7_0.18_190)]/10 border-[oklch(0.7_0.18_190)]/30",
  cancelled: "text-destructive bg-destructive/10 border-destructive/30",
};

function AdminGuard({ children }: { children: React.ReactNode }) {
  const user = useQuery(api.users.getCurrentUser);
  const unauthorizedAlertShown = useRef(false);

  useEffect(() => {
    const authorized = user?.role === "admin";
    if (authorized === false && !unauthorizedAlertShown.current) {
      unauthorizedAlertShown.current = true;
      toast.error("You are not authorized to access the admin page.");
    }
  }, [user]);

  if (user === undefined) {
    return <Skeleton className="h-64 w-full" />;
  }
  const authorized = user?.role === "admin";
  if (!authorized) {
    return (
      <div className="text-center py-20" role="alert">
        <div className="w-16 h-16 rounded-full bg-destructive/10 border border-destructive/30 flex items-center justify-center mx-auto mb-4">
          <Shield className="w-8 h-8 text-destructive" />
        </div>
        <p className="text-xl font-bold mb-2">Not Authorized</p>
        <p className="text-muted-foreground">This email is not authorized to access the admin page.</p>
        <SignInButton
          className="mt-4"
          signOutText="Sign out / switch account"
        />
      </div>
    );
  }
  return <>{children}</>;
}

/* ─── DASHBOARD TAB ─────────────────────────────────────────── */
function DashboardTab() {
  const { slug } = useWorkspace();
  const workspaceArgs = slug ? { workspaceSlug: slug } : {};
  const stats = useQuery(api.orders.getAdminStats, workspaceArgs);
  const forceSeed = useMutation(api.seed.forceSeedData);
  const [seeding, setSeeding] = useState(false);

  const handleRestoreDemoData = async () => {
    setSeeding(true);
    try {
      const result = await forceSeed({});
      toast.success(`Demo data restored! (${(result as { count: number }).count} products added)`);
    } catch {
      toast.error("Failed to restore demo data");
    } finally {
      setSeeding(false);
    }
  };

  if (!stats) {
    return (
      <div className="space-y-6">
        <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
          {Array.from({ length: 4 }).map((_, i) => <Skeleton key={i} className="h-28 w-full" />)}
        </div>
        <Skeleton className="h-64 w-full" />
      </div>
    );
  }

  const statCards = [
    { label: "Total Revenue", value: `Ksh ${stats.totalRevenue.toFixed(2)}`, icon: DollarSign, color: "text-primary", glow: "purple" as const },
    { label: "Total Orders", value: stats.totalOrders, icon: ShoppingCart, color: "text-accent", glow: "blue" as const },
    { label: "Total Users", value: stats.totalUsers, icon: Users, color: "text-[oklch(0.72_0.2_330)]", glow: "pink" as const },
    { label: "Products", value: stats.totalProducts, icon: Package, color: "text-[oklch(0.7_0.18_190)]", glow: "none" as const },
  ];

  return (
    <div className="space-y-6">
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
        {statCards.map((stat, i) => (
          <motion.div key={stat.label} initial={{ opacity: 0, y: 10 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: i * 0.07 }}>
            <GlassCard glow={stat.glow} className="p-5">
              <div className="flex items-start justify-between mb-3">
                <stat.icon className={cn("w-5 h-5", stat.color)} />
                <TrendingUp className="w-3 h-3 text-muted-foreground" />
              </div>
              <p className={cn("text-2xl font-black", stat.color)} style={{ fontFamily: "Orbitron, sans-serif" }}>
                {stat.value}
              </p>
              <p className="text-xs uppercase tracking-widest text-muted-foreground mt-1">{stat.label}</p>
            </GlassCard>
          </motion.div>
        ))}
      </div>

      {/* Revenue Chart */}
      {!slug && <GlassCard className="p-6">
        <h3 className="font-black uppercase tracking-widest text-sm mb-5 flex items-center gap-2">
          <BarChart3 className="w-4 h-4 text-primary" /> Revenue — Last 6 Months
        </h3>
        <ResponsiveContainer width="100%" height={200}>
          <BarChart data={stats.monthlyRevenue} margin={{ top: 0, right: 0, left: -20, bottom: 0 }}>
            <CartesianGrid strokeDasharray="3 3" stroke="rgba(255,255,255,0.05)" />
            <XAxis dataKey="month" tick={{ fill: "hsl(var(--muted-foreground))", fontSize: 11 }} axisLine={false} tickLine={false} />
            <YAxis tick={{ fill: "hsl(var(--muted-foreground))", fontSize: 11 }} axisLine={false} tickLine={false} />
            <Tooltip
              contentStyle={{ background: "hsl(var(--background))", border: "1px solid hsl(var(--border))", borderRadius: "4px", fontSize: 12 }}
              formatter={(v: number) => [`Ksh ${v.toFixed(2)}`, "Revenue"]}
            />
            <Bar dataKey="revenue" fill="hsl(var(--primary))" radius={[3, 3, 0, 0]} />
          </BarChart>
        </ResponsiveContainer>
      </GlassCard>}

      {/* Order Status Breakdown */}
      {!slug && <GlassCard className="p-6">
        <h3 className="font-black uppercase tracking-widest text-sm mb-5">Order Status Breakdown</h3>
        <div className="grid grid-cols-2 md:grid-cols-3 gap-3">
          {ORDER_STATUSES.map((s) => (
            <div key={s} className={cn("p-3 rounded-sm border text-center", STATUS_COLORS[s])}>
              <p className="text-xl font-black" style={{ fontFamily: "Orbitron, sans-serif" }}>
                {stats.statusBreakdown[s] ?? 0}
              </p>
              <p className="text-xs uppercase tracking-widest mt-0.5 capitalize">{s}</p>
            </div>
          ))}
        </div>
      </GlassCard>}

      {/* Demo Data */}
      {!slug && (
        <div hidden>
          <GlassCard className="p-6">
            <h3 className="font-black uppercase tracking-widest text-sm mb-3 flex items-center gap-2">
              <Package className="w-4 h-4 text-primary" /> Demo Data
            </h3>
            <p className="text-sm text-muted-foreground mb-4">Restore the original 11 demo products and 4 categories. This will replace all existing products and categories.</p>
            <NeonButton variant="purple" size="sm" onClick={handleRestoreDemoData} disabled={seeding}>
              {seeding ? "Restoring..." : "Restore Demo Products"}
            </NeonButton>
          </GlassCard>
        </div>
      )}
    </div>
  );
}

/* ─── ORDERS TAB ─────────────────────────────────────────────── */
function DeliveryFeeEditor({
  orderId,
  deliveryFee,
  workspaceSlug,
}: {
  orderId: Id<"orders">;
  deliveryFee: number;
  workspaceSlug?: string;
}) {
  const updateDeliveryFee = useMutation(api.orders.updateDeliveryFee);
  const [value, setValue] = useState(deliveryFee.toFixed(2));
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    setValue(deliveryFee.toFixed(2));
  }, [deliveryFee]);

  const handleSave = async (event: React.FormEvent) => {
    event.preventDefault();
    const parsed = Number(value);
    if (!Number.isFinite(parsed) || parsed < 0) {
      toast.error("Enter a valid delivery fee");
      return;
    }
    setSaving(true);
    try {
      await updateDeliveryFee({
        orderId,
        deliveryFee: parsed,
        ...(workspaceSlug ? { workspaceSlug } : {}),
      });
      toast.success("Delivery fee updated");
    } catch (error) {
      toast.error(
        error instanceof Error ? error.message : "Unable to update delivery fee",
      );
    } finally {
      setSaving(false);
    }
  };

  return (
    <form onSubmit={handleSave} className="flex items-center gap-2">
      <label className="text-xs text-muted-foreground whitespace-nowrap">
        Delivery fee
      </label>
      <input
        type="number"
        min="0"
        step="0.01"
        value={value}
        onChange={(event) => setValue(event.target.value)}
        className="w-24 bg-secondary border border-border rounded-sm px-2 py-1.5 text-xs outline-none focus:border-primary"
      />
      <button
        type="submit"
        disabled={saving}
        className="px-3 py-1.5 border border-primary/40 text-primary rounded-sm text-xs uppercase tracking-wider disabled:opacity-50"
      >
        {saving ? "Saving..." : "Save"}
      </button>
    </form>
  );
}

function OrdersTab() {
  const { slug } = useWorkspace();
  const workspaceArgs = slug ? { workspaceSlug: slug } : {};
  const orders = useQuery(api.orders.getAllOrders, workspaceArgs);
  const updateStatus = useMutation(api.orders.updateOrderStatus);
  const [search, setSearch] = useState("");
  const [filterStatus, setFilterStatus] = useState<string>("all");

  if (orders === undefined) {
    return <div className="space-y-3">{Array.from({ length: 5 }).map((_, i) => <Skeleton key={i} className="h-24 w-full" />)}</div>;
  }

  const filtered = (orders ?? []).filter((o) => {
    const matchSearch =
      !search ||
      o._id.toLowerCase().includes(search.toLowerCase()) ||
      (o.shippingAddress.fullName ?? o.customer?.name ?? "").toLowerCase().includes(search.toLowerCase()) ||
      o.shippingAddress.phone.toLowerCase().includes(search.toLowerCase());
    const matchStatus = filterStatus === "all" || o.status === filterStatus;
    return matchSearch && matchStatus;
  });

  return (
    <div className="space-y-4">
      {/* Filters */}
      <div className="flex flex-col sm:flex-row gap-3">
        <div className="relative flex-1">
          <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-muted-foreground" />
          <input
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Search by order ID or customer..."
            className="w-full bg-secondary border border-border rounded-sm pl-9 pr-4 py-2.5 text-sm text-foreground placeholder-muted-foreground outline-none focus:border-primary transition-all"
          />
        </div>
        <select
          value={filterStatus}
          onChange={(e) => setFilterStatus(e.target.value)}
          className="bg-secondary border border-border rounded-sm px-3 py-2.5 text-sm text-foreground outline-none focus:border-primary transition-all cursor-pointer"
        >
          <option value="all">All Statuses</option>
          {ORDER_STATUSES.map((s) => <option key={s} value={s}>{s.charAt(0).toUpperCase() + s.slice(1)}</option>)}
        </select>
      </div>

      <p className="text-xs text-muted-foreground uppercase tracking-widest">{filtered.length} orders</p>

      {filtered.length === 0 ? (
        <GlassCard className="p-12 text-center">
          <ShoppingBag className="w-12 h-12 text-muted-foreground mx-auto mb-3" />
          <p className="text-muted-foreground">No orders found</p>
        </GlassCard>
      ) : (
        filtered.map((order, i) => (
          <motion.div key={order._id} initial={{ opacity: 0, y: 6 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: i * 0.03 }}>
            <GlassCard className="p-4">
              <div className="flex flex-col md:flex-row gap-4 items-start md:items-center justify-between">
                <div className="flex items-center gap-3">
                  <div className="hidden sm:flex gap-2">
                    {order.items.slice(0, 2).map((item) => (
                      <img key={item._id} src={item.productImage} alt="" className="w-10 h-12 object-cover rounded-sm shrink-0" />
                    ))}
                  </div>
                  <div>
                    <p className="font-mono text-xs text-muted-foreground">#{order._id.slice(-10).toUpperCase()}</p>
                    <p className="font-semibold text-sm">{order.shippingAddress.fullName || order.customer?.name || "Guest Customer"}</p>
                    <p className="text-xs text-muted-foreground">{order.shippingAddress.phone}</p>
                    <p className="text-xs text-muted-foreground">{order.shippingAddress.location ?? [order.shippingAddress.city, order.shippingAddress.country].filter(Boolean).join(", ")}</p>
                    <p className="text-xs text-muted-foreground">{order.shippingAddress.destination ?? order.shippingAddress.address}</p>
                    <p className="text-xs text-muted-foreground">{new Date(order._creationTime).toLocaleDateString()}</p>
                  </div>
                </div>
                <div className="flex items-center gap-3 flex-wrap">
                  <span className="text-primary font-black text-sm" style={{ fontFamily: "Orbitron, sans-serif" }}>
                    Ksh {order.total.toFixed(2)}
                  </span>
                  <span className={cn("text-xs px-2 py-0.5 rounded-sm border font-bold uppercase tracking-wider", STATUS_COLORS[order.paymentStatus === "paid" ? "delivered" : "pending"])}>
                    {order.paymentStatus}
                  </span>
                  {order.customerReceivedAt && (
                    <span className="text-xs px-2 py-0.5 rounded-sm border border-accent/30 bg-accent/10 text-accent font-bold uppercase tracking-wider">
                      Customer received
                    </span>
                  )}
                  <select
                    value={order.status}
                    onChange={async (e) => {
                      try {
                        await updateStatus({ orderId: order._id, status: e.target.value as typeof ORDER_STATUSES[number], ...workspaceArgs });
                        toast.success("Status updated");
                      } catch { toast.error("Failed to update"); }
                    }}
                    className="bg-secondary border border-border rounded-sm px-3 py-1.5 text-xs text-foreground outline-none focus:border-primary transition-all cursor-pointer"
                  >
                    {ORDER_STATUSES.map((s) => <option key={s} value={s}>{s.charAt(0).toUpperCase() + s.slice(1)}</option>)}
                  </select>
                </div>
              </div>
              <div className="mt-4 pt-3 border-t border-border/50">
                <DeliveryFeeEditor
                  orderId={order._id}
                  deliveryFee={order.deliveryFee}
                  workspaceSlug={slug}
                />
              </div>
            </GlassCard>
          </motion.div>
        ))
      )}
    </div>
  );
}

/* ─── MESSAGES TAB ───────────────────────────────────────────── */
function MessagesTab() {
  const { slug } = useWorkspace();
  const workspaceArgs = slug ? { workspaceSlug: slug } : {};
  const conversations = useQuery(
    api.messages.listAdminConversations,
    workspaceArgs,
  );
  const [selectedUserId, setSelectedUserId] = useState<Id<"users"> | null>(
    null,
  );
  const [draft, setDraft] = useState("");
  const [sending, setSending] = useState(false);
  const messages = useQuery(
    api.messages.listConversationMessages,
    selectedUserId
      ? { userId: selectedUserId, ...workspaceArgs }
      : "skip",
  );
  const sendMessage = useMutation(api.messages.sendAdminMessage);
  const markRead = useMutation(api.messages.markConversationRead);

  useEffect(() => {
    if (!selectedUserId) return;
    void markRead({ userId: selectedUserId, ...workspaceArgs });
  }, [markRead, selectedUserId, slug]);

  const selectedConversation = conversations?.find(
    ({ user }) => user._id === selectedUserId,
  );

  const handleSend = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!selectedUserId || !draft.trim()) return;
    setSending(true);
    try {
      await sendMessage({
        userId: selectedUserId,
        text: draft,
        ...workspaceArgs,
      });
      setDraft("");
    } catch (error) {
      toast.error(
        error instanceof Error ? error.message : "Unable to send message",
      );
    } finally {
      setSending(false);
    }
  };

  if (conversations === undefined) {
    return <Skeleton className="h-96 w-full" />;
  }

  return (
    <div className="grid md:grid-cols-3 gap-4 min-h-[560px]">
      <GlassCard className="p-3 md:col-span-1">
        <p className="text-xs uppercase tracking-widest text-muted-foreground px-2 py-2">
          Customer conversations
        </p>
        <div className="space-y-2">
          {conversations.map(({ user, latestMessage, unreadCount }) => (
            <button
              key={user._id}
              type="button"
              onClick={() => setSelectedUserId(user._id)}
              className={cn(
                "w-full text-left p-3 rounded-sm border transition-colors",
                selectedUserId === user._id
                  ? "border-primary/50 bg-primary/10"
                  : "border-border hover:border-primary/30",
              )}
            >
              <div className="flex items-center justify-between gap-2">
                <p className="font-semibold text-sm truncate">
                  {user.name || user.email || "Customer"}
                </p>
                {unreadCount > 0 && (
                  <span className="min-w-5 h-5 px-1.5 rounded-full bg-primary text-primary-foreground text-[10px] font-bold flex items-center justify-center">
                    {unreadCount}
                  </span>
                )}
              </div>
              <p className="mt-1 text-xs text-muted-foreground truncate">
                {latestMessage?.text ?? "Start a conversation"}
              </p>
            </button>
          ))}
          {conversations.length === 0 && (
            <p className="text-sm text-muted-foreground p-3">
              No customers found.
            </p>
          )}
        </div>
      </GlassCard>

      <GlassCard className="p-4 md:col-span-2 flex flex-col">
        {!selectedConversation ? (
          <div className="flex-1 flex items-center justify-center text-center text-muted-foreground">
            <div>
              <MessageCircle className="w-10 h-10 mx-auto mb-3 opacity-60" />
              <p>Select a customer to view messages.</p>
            </div>
          </div>
        ) : (
          <>
            <MessageThread
              messages={messages ?? []}
              draft={draft}
              onDraftChange={setDraft}
              onSend={handleSend}
              sending={sending}
              selfSender="admin"
              headerName={
                selectedConversation.user.name ||
                selectedConversation.user.email ||
                "Customer"
              }
              headerSubtitle={selectedConversation.user.email}
              placeholder="Type a message..."
              emptyText="No messages yet. Send the first one."
            />
          </>
        )}
      </GlassCard>
    </div>
  );
}

/* ─── PRODUCTS TAB ───────────────────────────────────────────── */
type EditingProduct = Doc<"products"> | null;

function ProductsTab() {
  const { slug } = useWorkspace();
  const workspaceArgs = slug ? { workspaceSlug: slug } : {};
  const { results, status, loadMore } = usePaginatedQuery(api.products.list, workspaceArgs, { initialNumItems: 12 });
  const removeProduct = useMutation(api.products.remove);
  const updateProduct = useMutation(api.products.update);
  const categories = useQuery(api.categories.list, workspaceArgs);
  const [editingProduct, setEditingProduct] = useState<EditingProduct>(null);
  const [search, setSearch] = useState("");

  const filtered = results.filter((p) =>
    !search || p.name.toLowerCase().includes(search.toLowerCase())
  );

  return (
    <div className="space-y-4">
      <AddProductForm categories={categories ?? []} />

      <div className="relative">
        <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-muted-foreground" />
        <input
          value={search}
          onChange={(e) => setSearch(e.target.value)}
          placeholder="Search products..."
          className="w-full bg-secondary border border-border rounded-sm pl-9 pr-4 py-2.5 text-sm text-foreground placeholder-muted-foreground outline-none focus:border-primary transition-all"
        />
      </div>

      <p className="text-xs text-muted-foreground uppercase tracking-widest">{filtered.length} products</p>

      <div className="grid md:grid-cols-2 lg:grid-cols-3 gap-4">
        {filtered.map((product) => (
          <GlassCard key={product._id} className="overflow-hidden pt-0">
            <img src={product.images[0]} alt={product.name} className="w-full aspect-video object-cover rounded-t-xl" />
            <div className="p-4 space-y-3">
              <div>
                <p className="font-semibold text-sm line-clamp-1">{product.name}</p>
                <div className="flex items-center gap-2 mt-0.5">
                  <p className="text-primary font-bold text-sm">Ksh {product.price}</p>
                  {product.comparePrice && (
                    <p className="text-muted-foreground text-xs line-through">Ksh {product.comparePrice}</p>
                  )}
                </div>
                <div className="flex gap-1.5 mt-1.5 flex-wrap">
                  {product.featured && <span className="text-xs px-1.5 py-0.5 bg-primary/10 text-primary border border-primary/20 rounded-sm">Featured</span>}
                  {product.trending && <span className="text-xs px-1.5 py-0.5 bg-accent/10 text-accent border border-accent/20 rounded-sm">Trending</span>}
                  {product.newArrival && <span className="text-xs px-1.5 py-0.5 bg-[oklch(0.7_0.18_190)]/10 text-[oklch(0.7_0.18_190)] border border-[oklch(0.7_0.18_190)]/20 rounded-sm">New</span>}
                </div>
                <p className="text-xs text-muted-foreground mt-1">Stock: {product.stock}</p>
              </div>
              <div className="flex gap-2">
                <button
                  onClick={() => setEditingProduct(product)}
                  className="flex items-center gap-1 px-3 py-1.5 text-xs text-accent border border-accent/30 rounded-sm hover:bg-accent/10 transition-all cursor-pointer"
                >
                  <Edit2 className="w-3 h-3" /> Edit
                </button>
                <button
                  onClick={async () => {
                    if (!confirm("Delete this product?")) return;
                    try { await removeProduct({ id: product._id, ...workspaceArgs }); toast.success("Product deleted"); }
                    catch { toast.error("Failed to delete"); }
                  }}
                  className="flex items-center gap-1 px-3 py-1.5 text-xs text-destructive border border-destructive/30 rounded-sm hover:bg-destructive/10 transition-all cursor-pointer"
                >
                  <Trash2 className="w-3 h-3" /> Delete
                </button>
              </div>
            </div>
          </GlassCard>
        ))}
      </div>

      {status === "CanLoadMore" && (
        <div className="text-center">
          <NeonButton variant="ghost" onClick={() => loadMore(12)}>Load More</NeonButton>
        </div>
      )}

      {/* Edit Modal */}
      <AnimatePresence>
        {editingProduct && (
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            className="fixed inset-0 z-50 bg-background/80 backdrop-blur-sm flex items-center justify-center p-4"
            onClick={(e) => { if (e.target === e.currentTarget) setEditingProduct(null); }}
          >
            <motion.div initial={{ scale: 0.95, y: 20 }} animate={{ scale: 1, y: 0 }} exit={{ scale: 0.95, y: 20 }} className="w-full max-w-md">
              <GlassCard glow="blue" className="p-6">
                <div className="flex items-center justify-between mb-5">
                  <h3 className="font-black uppercase tracking-widest text-sm">Edit Product</h3>
                  <button onClick={() => setEditingProduct(null)} className="text-muted-foreground hover:text-foreground cursor-pointer"><X className="w-4 h-4" /></button>
                </div>
                <EditProductForm
                  product={editingProduct}
                  categories={categories ?? []}
                  onSave={async (fields) => {
                    try {
                      await updateProduct({ id: editingProduct._id, ...fields, ...workspaceArgs });
                      toast.success("Product updated!");
                      setEditingProduct(null);
                    } catch { toast.error("Failed to update"); }
                  }}
                  onCancel={() => setEditingProduct(null)}
                />
              </GlassCard>
            </motion.div>
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
}

function EditProductForm({
  product,
  categories,
  onSave,
  onCancel,
}: {
  product: Doc<"products">;
  categories: Doc<"categories">[];
  onSave: (fields: { name?: string; price?: number; comparePrice?: number; categoryId?: Id<"categories">; stock?: number; featured?: boolean; trending?: boolean; newArrival?: boolean; images?: string[] }) => Promise<void>;
  onCancel: () => void;
}) {
  const [form, setForm] = useState({
    name: product.name,
    price: product.price.toString(),
    comparePrice: product.comparePrice?.toString() ?? "",
    stock: product.stock.toString(),
    categoryId: product.categoryId,
    featured: product.featured,
    trending: product.trending,
    newArrival: product.newArrival,
  });
  const [images, setImages] = useState<string[]>(product.images);
  const [saving, setSaving] = useState(false);

  return (
    <div className="space-y-4 max-h-[75vh] overflow-y-auto pr-1">
      {/* Images */}
      <div>
        <label className="text-xs uppercase tracking-widest text-muted-foreground mb-2 block">
          Product Images <span className="normal-case text-muted-foreground/60">(any format, full quality)</span>
        </label>
        <AdminImageUploader value={images} onChange={setImages} maxImages={8} />
      </div>

      {[
        { name: "name", label: "Name", type: "text" },
        { name: "price", label: "Price (Ksh)", type: "number" },
        { name: "comparePrice", label: "Compare Price (Ksh)", type: "number" },
        { name: "stock", label: "Stock", type: "number" },
      ].map(({ name, label, type }) => (
        <div key={name}>
          <label className="text-xs uppercase tracking-widest text-muted-foreground mb-1 block">{label}</label>
          <input
            type={type}
            value={form[name as keyof typeof form] as string}
            onChange={(e) => setForm((p) => ({ ...p, [name]: e.target.value }))}
            className="w-full bg-secondary border border-border rounded-sm px-3 py-2 text-sm text-foreground outline-none focus:border-primary transition-all"
          />
        </div>
      ))}
      <div>
        <label className="text-xs uppercase tracking-widest text-muted-foreground mb-1 block">Category</label>
        <select
          value={form.categoryId}
          onChange={(e) =>
            setForm((p) => ({ ...p, categoryId: e.target.value as Id<"categories"> }))
          }
          className="w-full bg-secondary border border-border rounded-sm px-3 py-2 text-sm text-foreground outline-none focus:border-primary transition-all"
        >
          {!categories.some((category) => category._id === form.categoryId) && (
            <option value={form.categoryId}>Current category unavailable</option>
          )}
          {categories.map((category) => (
            <option key={category._id} value={category._id}>{category.name}</option>
          ))}
        </select>
      </div>
      <div className="flex items-center gap-4">
        {(["featured", "trending", "newArrival"] as const).map((field) => (
          <label key={field} className="flex items-center gap-2 cursor-pointer">
            <input
              type="checkbox"
              checked={form[field]}
              onChange={(e) => setForm((p) => ({ ...p, [field]: e.target.checked }))}
              className="accent-primary"
            />
            <span className="text-xs uppercase tracking-widest text-muted-foreground capitalize">{field}</span>
          </label>
        ))}
      </div>
      <div className="flex gap-3">
        <NeonButton
          disabled={saving}
          onClick={async () => {
            setSaving(true);
            await onSave({
              name: form.name,
              price: parseFloat(form.price),
              comparePrice: form.comparePrice ? parseFloat(form.comparePrice) : undefined,
              categoryId: form.categoryId,
              stock: parseInt(form.stock),
              featured: form.featured,
              trending: form.trending,
              newArrival: form.newArrival,
              images,
            });
            setSaving(false);
          }}
        >
          {saving ? "Saving..." : <><Check className="w-4 h-4" /> Save</>}
        </NeonButton>
        <NeonButton variant="ghost" onClick={onCancel}>Cancel</NeonButton>
      </div>
    </div>
  );
}

function AddProductForm({ categories }: { categories: Doc<"categories">[] }) {
  const { slug } = useWorkspace();
  const createProduct = useMutation(api.products.create);
  const [open, setOpen] = useState(false);
  const [saving, setSaving] = useState(false);
  const [images, setImages] = useState<string[]>([]);
  const [form, setForm] = useState({
    name: "", slug: "", description: "", price: "", comparePrice: "", stock: "",
    sizes: "XS,S,M,L,XL", colors: "Black,White", tags: "",
    featured: false, trending: false, newArrival: false,
    categoryId: "" as Id<"categories"> | "",
  });

  const resetForm = () => {
    setImages([]);
    setForm({
      name: "", slug: "", description: "", price: "", comparePrice: "", stock: "",
      sizes: "XS,S,M,L,XL", colors: "Black,White", tags: "",
      featured: false, trending: false, newArrival: false,
      categoryId: "" as Id<"categories"> | "",
    });
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!form.categoryId) { toast.error("Select a category"); return; }
    if (images.length === 0) { toast.error("Upload at least one product image"); return; }
    setSaving(true);
    try {
      await createProduct({
        name: form.name,
        slug: form.slug || form.name.toLowerCase().replace(/\s+/g, "-"),
        description: form.description,
        price: parseFloat(form.price),
        comparePrice: form.comparePrice ? parseFloat(form.comparePrice) : undefined,
        categoryId: form.categoryId as Id<"categories">,
        images,
        sizes: form.sizes.split(",").map((s) => s.trim()).filter(Boolean),
        colors: form.colors.split(",").map((s) => s.trim()).filter(Boolean),
        stock: parseInt(form.stock),
        featured: form.featured,
        trending: form.trending,
        newArrival: form.newArrival,
        tags: form.tags.split(",").map((s) => s.trim()).filter(Boolean),
        ...(slug ? { workspaceSlug: slug } : {}),
      });
      toast.success("Product created!");
      setOpen(false);
      resetForm();
    } catch { toast.error("Failed to create product"); }
    finally { setSaving(false); }
  };

  if (!open) return (
    <NeonButton onClick={() => setOpen(true)} variant="blue">
      <Plus className="w-4 h-4" /> Add New Product
    </NeonButton>
  );

  return (
    <GlassCard glow="blue" className="p-6">
      <div className="flex items-center justify-between mb-5">
        <h3 className="font-black uppercase tracking-widest text-sm">Add New Product</h3>
        <button onClick={() => { setOpen(false); resetForm(); }} className="text-muted-foreground hover:text-foreground cursor-pointer"><X className="w-4 h-4" /></button>
      </div>
      <form onSubmit={handleSubmit} className="space-y-5">
        {/* Images */}
        <div>
          <label className="text-xs uppercase tracking-widest text-muted-foreground mb-2 block">
            Product Images * <span className="normal-case text-muted-foreground/60">(any format, full quality)</span>
          </label>
          <AdminImageUploader value={images} onChange={setImages} maxImages={8} />
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          {[
            { name: "name", label: "Product Name *", placeholder: "Cyber Jacket" },
            { name: "slug", label: "Slug (auto-generated)", placeholder: "cyber-jacket" },
            { name: "price", label: "Price ($) *", placeholder: "99.99", type: "number" },
            { name: "comparePrice", label: "Compare Price ($)", placeholder: "129.99", type: "number" },
            { name: "stock", label: "Stock *", placeholder: "50", type: "number" },
            { name: "sizes", label: "Sizes (comma-separated)", placeholder: "S,M,L,XL" },
            { name: "colors", label: "Colors (comma-separated)", placeholder: "Black,White" },
            { name: "tags", label: "Tags (comma-separated)", placeholder: "cyberpunk,jacket" },
          ].map(({ name, label, placeholder, type }) => (
            <div key={name}>
              <label className="text-xs uppercase tracking-widest text-muted-foreground mb-1 block">{label}</label>
              <input
                type={type ?? "text"}
                placeholder={placeholder}
                value={form[name as keyof typeof form] as string}
                onChange={(e) => setForm((p) => ({ ...p, [name]: e.target.value }))}
                className="w-full bg-secondary border border-border rounded-sm px-3 py-2 text-sm text-foreground placeholder-muted-foreground outline-none focus:border-primary transition-all"
              />
            </div>
          ))}

          <div className="md:col-span-2">
            <label className="text-xs uppercase tracking-widest text-muted-foreground mb-1 block">Description *</label>
            <textarea
              placeholder="Product description..."
              value={form.description}
              onChange={(e) => setForm((p) => ({ ...p, description: e.target.value }))}
              rows={3}
              className="w-full bg-secondary border border-border rounded-sm px-3 py-2 text-sm text-foreground placeholder-muted-foreground outline-none focus:border-primary transition-all resize-none"
            />
          </div>

          <div>
            <label className="text-xs uppercase tracking-widest text-muted-foreground mb-1 block">Category *</label>
            <select
              value={form.categoryId}
              onChange={(e) => setForm((p) => ({ ...p, categoryId: e.target.value as Id<"categories"> }))}
              className="w-full bg-secondary border border-border rounded-sm px-3 py-2 text-sm text-foreground outline-none focus:border-primary transition-all cursor-pointer"
            >
              <option value="">Select category</option>
              {categories.map((c) => <option key={c._id} value={c._id}>{c.name}</option>)}
            </select>
          </div>

          <div className="flex items-center gap-4 pt-4">
            {(["featured", "trending", "newArrival"] as const).map((field) => (
              <label key={field} className="flex items-center gap-2 cursor-pointer">
                <input type="checkbox" checked={form[field]} onChange={(e) => setForm((p) => ({ ...p, [field]: e.target.checked }))} className="accent-primary" />
                <span className="text-xs uppercase tracking-widest text-muted-foreground capitalize">{field}</span>
              </label>
            ))}
          </div>
        </div>

        <div className="flex gap-3 pt-2">
          <NeonButton type="submit" variant="purple" disabled={saving}>{saving ? "Creating..." : "Create Product"}</NeonButton>
          <NeonButton type="button" variant="ghost" onClick={() => { setOpen(false); resetForm(); }}>Cancel</NeonButton>
        </div>
      </form>
    </GlassCard>
  );
}

/* ─── CATEGORIES TAB ─────────────────────────────────────────── */
function CategoriesTab() {
  const { slug } = useWorkspace();
  const workspaceArgs = slug ? { workspaceSlug: slug } : {};
  const categories = useQuery(api.categories.list, workspaceArgs);
  const createCategory = useMutation(api.categories.create);
  const updateCategory = useMutation(api.categories.update);
  const removeCategory = useMutation(api.categories.remove);
  const [editingCategory, setEditingCategory] = useState<Doc<"categories"> | null>(null);
  const [formOpen, setFormOpen] = useState(false);
  const [saving, setSaving] = useState(false);
  const [form, setForm] = useState({
    name: "",
    slug: "",
    description: "",
    images: [] as string[],
    featured: false,
  });

  const resetForm = () => {
    setForm({ name: "", slug: "", description: "", images: [], featured: false });
    setEditingCategory(null);
    setFormOpen(false);
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    const name = form.name.trim();
    const slug = (form.slug.trim() || name).toLowerCase().replace(/\s+/g, "-");
    if (!name) { toast.error("Name is required"); return; }
    if (!slug) { toast.error("Slug is required"); return; }
    setSaving(true);
    try {
      const categoryFields = {
        name,
        slug,
        image: form.images[0] || undefined,
        images: form.images,
        featured: form.featured,
      };
      if (editingCategory) {
        await updateCategory({
          id: editingCategory._id,
          ...categoryFields,
          description: form.description.trim() || null,
          ...workspaceArgs,
        });
        toast.success("Category updated!");
      } else {
        await createCategory({
          ...categoryFields,
          description: form.description.trim() || undefined,
          ...workspaceArgs,
        });
        toast.success("Category created!");
      }
      resetForm();
    } catch (error) {
      toast.error(error instanceof Error ? error.message : "Failed to save category");
    } finally {
      setSaving(false);
    }
  };

  if (categories === undefined) return <Skeleton className="h-48 w-full" />;

  return (
    <div className="space-y-4">
      {!formOpen && (
        <NeonButton
          onClick={() => {
            setEditingCategory(null);
            setForm({ name: "", slug: "", description: "", images: [], featured: false });
            setFormOpen(true);
          }}
          variant="blue"
        >
          <Plus className="w-4 h-4" /> Add Category
        </NeonButton>
      )}
      {formOpen && (
        <GlassCard glow="blue" className="p-6">
          <div className="flex items-center justify-between mb-4">
            <h3 className="font-black uppercase tracking-widest text-sm">
              {editingCategory ? "Edit Category" : "Add Category"}
            </h3>
            <button
              type="button"
              onClick={resetForm}
              className="text-muted-foreground hover:text-foreground cursor-pointer"
              aria-label="Close category form"
            >
              <X className="w-4 h-4" />
            </button>
          </div>
          <form onSubmit={handleSubmit} className="space-y-4">
            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              <div>
                <label className="text-xs uppercase tracking-widest text-muted-foreground mb-1 block">Name *</label>
                <input
                  required
                  placeholder="Streetwear"
                  value={form.name}
                  onChange={(e) => setForm((p) => ({ ...p, name: e.target.value }))}
                  className="w-full bg-secondary border border-border rounded-sm px-3 py-2 text-sm text-foreground placeholder-muted-foreground outline-none focus:border-primary transition-all"
                />
              </div>
              <div>
                <label className="text-xs uppercase tracking-widest text-muted-foreground mb-1 block">Slug</label>
                <input
                  placeholder="Auto-generated from name"
                  value={form.slug}
                  onChange={(e) => setForm((p) => ({ ...p, slug: e.target.value }))}
                  className="w-full bg-secondary border border-border rounded-sm px-3 py-2 text-sm text-foreground placeholder-muted-foreground outline-none focus:border-primary transition-all"
                />
              </div>
              <div className="md:col-span-2">
                <label className="text-xs uppercase tracking-widest text-muted-foreground mb-1 block">Description</label>
                <textarea
                  placeholder="Category description"
                  value={form.description}
                  onChange={(e) => setForm((p) => ({ ...p, description: e.target.value }))}
                  rows={3}
                  className="w-full bg-secondary border border-border rounded-sm px-3 py-2 text-sm text-foreground placeholder-muted-foreground outline-none focus:border-primary transition-all resize-none"
                />
              </div>
            </div>
            <div>
              <label className="text-xs uppercase tracking-widest text-muted-foreground mb-2 block">Category Images</label>
              <AdminImageUploader
                value={form.images}
                onChange={(images) => setForm((p) => ({ ...p, images }))}
                maxImages={8}
              />
            </div>
            <label className="flex items-center gap-2 cursor-pointer">
              <input
                type="checkbox"
                checked={form.featured}
                onChange={(e) => setForm((p) => ({ ...p, featured: e.target.checked }))}
                className="accent-primary"
              />
              <span className="text-xs uppercase tracking-widest text-muted-foreground">Featured</span>
            </label>
            <div className="flex gap-3">
              <NeonButton type="submit" variant="purple" disabled={saving}>
                {saving ? "Saving..." : editingCategory ? "Save Changes" : "Create Category"}
              </NeonButton>
              <NeonButton type="button" variant="ghost" onClick={resetForm}>Cancel</NeonButton>
            </div>
          </form>
        </GlassCard>
      )}

      <div className="grid md:grid-cols-2 lg:grid-cols-3 gap-4">
        {categories.map((cat, i) => (
          <motion.div key={cat._id} initial={{ opacity: 0, y: 8 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: i * 0.05 }}>
            <GlassCard className="overflow-hidden pt-0">
              {(cat.images?.[0] || cat.image) && <img src={cat.images?.[0] || cat.image} alt={cat.name} className="w-full h-32 object-cover rounded-t-xl" />}
              <div className="p-4">
                <div className="flex items-start justify-between gap-2">
                  <div>
                    <p className="font-bold">{cat.name}</p>
                    <p className="text-xs text-muted-foreground mt-0.5">{cat.slug}</p>
                    {cat.description && <p className="text-xs text-muted-foreground mt-1 line-clamp-2">{cat.description}</p>}
                    <p className="text-xs text-muted-foreground mt-1">
                      {cat.images?.length ?? (cat.image ? 1 : 0)} image(s)
                    </p>
                  </div>
                  {cat.featured && (
                    <span className="text-xs px-1.5 py-0.5 bg-primary/10 text-primary border border-primary/20 rounded-sm shrink-0">Featured</span>
                  )}
                </div>
                <div className="mt-3 flex gap-2">
                  <button
                    onClick={() => {
                      setEditingCategory(cat);
                      setForm({
                        name: cat.name,
                        slug: cat.slug,
                        description: cat.description ?? "",
                        images: cat.images?.length ? cat.images : cat.image ? [cat.image] : [],
                        featured: cat.featured,
                      });
                      setFormOpen(true);
                    }}
                    className="flex items-center gap-1 px-3 py-1.5 text-xs text-accent border border-accent/30 rounded-sm hover:bg-accent/10 transition-all cursor-pointer"
                  >
                    <Edit2 className="w-3 h-3" /> Edit
                  </button>
                  <button
                    onClick={async () => {
                      if (!confirm("Delete this category?")) return;
                      try { await removeCategory({ id: cat._id, ...workspaceArgs }); toast.success("Category deleted"); }
                      catch { toast.error("Failed to delete"); }
                    }}
                    className="flex items-center gap-1 px-3 py-1.5 text-xs text-destructive border border-destructive/30 rounded-sm hover:bg-destructive/10 transition-all cursor-pointer"
                  >
                    <Trash2 className="w-3 h-3" /> Delete
                  </button>
                </div>
              </div>
            </GlassCard>
          </motion.div>
        ))}
      </div>
    </div>
  );
}

/* ─── USERS TAB ──────────────────────────────────────────────── */
function UsersTab() {
  const users = useQuery(api.users.getAllUsers);
  const updateRole = useMutation(api.users.updateUserRole);
  const [search, setSearch] = useState("");

  if (users === undefined) return <div className="space-y-3">{Array.from({ length: 5 }).map((_, i) => <Skeleton key={i} className="h-16 w-full" />)}</div>;

  const filtered = (users ?? []).filter((u) =>
    !search ||
    (u.name ?? "").toLowerCase().includes(search.toLowerCase()) ||
    (u.email ?? "").toLowerCase().includes(search.toLowerCase())
  );

  return (
    <div className="space-y-4">
      <div className="relative">
        <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-muted-foreground" />
        <input
          value={search}
          onChange={(e) => setSearch(e.target.value)}
          placeholder="Search users..."
          className="w-full bg-secondary border border-border rounded-sm pl-9 pr-4 py-2.5 text-sm text-foreground placeholder-muted-foreground outline-none focus:border-primary transition-all"
        />
      </div>

      <p className="text-xs text-muted-foreground uppercase tracking-widest">{filtered.length} users</p>

      <div className="space-y-2">
        {filtered.map((user, i) => (
          <motion.div key={user._id} initial={{ opacity: 0, x: -8 }} animate={{ opacity: 1, x: 0 }} transition={{ delay: i * 0.03 }}>
            <GlassCard className="p-4 flex items-center gap-4">
              {user.avatar ? (
                <img src={user.avatar} alt="" className="w-10 h-10 rounded-full border border-primary/30 shrink-0" />
              ) : (
                <div className="w-10 h-10 rounded-full bg-primary/20 border border-primary/30 flex items-center justify-center shrink-0">
                  <Users className="w-5 h-5 text-primary" />
                </div>
              )}
              <div className="flex-1 min-w-0">
                <p className="font-semibold text-sm truncate">{user.name ?? "No name"}</p>
                <p className="text-xs text-muted-foreground truncate">{user.email ?? "No email"}</p>
              </div>
              <div className="flex items-center gap-2 shrink-0">
                <span className={cn(
                  "text-xs px-2 py-0.5 rounded-sm border uppercase tracking-widest font-bold",
                  user.role === "admin" ? "text-primary border-primary/30 bg-primary/10" : "text-muted-foreground border-border"
                )}>
                  {user.role ?? "user"}
                </span>
                <select
                  value={user.role ?? "user"}
                  onChange={async (e) => {
                    try {
                      await updateRole({ userId: user._id, role: e.target.value as "admin" | "user" });
                      toast.success("Role updated");
                    } catch { toast.error("Failed to update role"); }
                  }}
                  className="bg-secondary border border-border rounded-sm px-2 py-1 text-xs text-foreground outline-none focus:border-primary transition-all cursor-pointer"
                >
                  <option value="user">User</option>
                  {user.canBeAdmin && <option value="admin">Admin</option>}
                </select>
              </div>
            </GlassCard>
          </motion.div>
        ))}
      </div>
    </div>
  );
}

function ReferralsTab() {
  const { slug } = useWorkspace();
  const redemptions = usePaginatedQuery(
    api.referrals.listAdminRedemptions,
    slug ? { workspaceSlug: slug } : {},
    { initialNumItems: 20 },
  );

  if (redemptions.status === "LoadingFirstPage") {
    return <div className="space-y-3">{Array.from({ length: 4 }).map((_, i) => <Skeleton key={i} className="h-24 w-full" />)}</div>;
  }

  return (
    <div className="space-y-4">
      <p className="text-xs uppercase tracking-widest text-muted-foreground">
        {redemptions.results.length} referral redemption{redemptions.results.length === 1 ? "" : "s"} loaded
      </p>
      {redemptions.results.length === 0 ? (
        <GlassCard className="p-6 text-sm text-muted-foreground">
          No referral codes have been redeemed yet.
        </GlassCard>
      ) : (
        <div className="space-y-3">
          {redemptions.results.map((entry) => (
            <GlassCard key={entry.id} className="p-4 md:p-5">
              <div className="flex flex-col md:flex-row md:items-start md:justify-between gap-4">
                <div className="space-y-2 min-w-0">
                  <div className="flex flex-wrap items-center gap-2">
                    <span className="font-mono font-bold text-primary">{entry.code}</span>
                    <span className="text-xs px-2 py-0.5 border border-accent/30 bg-accent/10 text-accent rounded-sm">
                      10% · Ksh {entry.discount.toFixed(2)}
                    </span>
                  </div>
                  <p className="text-xs text-muted-foreground">
                    Referrer: <span className="text-foreground">{entry.referrerName ?? "Unknown"}</span>
                    {entry.referrerEmail && ` · ${entry.referrerEmail}`}
                  </p>
                  <p className="text-xs text-muted-foreground">
                    New customer: <span className="text-foreground">{entry.newCustomerName ?? "Unknown"}</span>
                    {entry.newCustomerEmail && ` · ${entry.newCustomerEmail}`}
                  </p>
                  <p className="text-xs text-muted-foreground">
                    {new Intl.DateTimeFormat(undefined, {
                      dateStyle: "medium",
                      timeStyle: "short",
                    }).format(entry.createdAt)}
                  </p>
                </div>
                <div className="text-sm md:text-right">
                  <p className="font-semibold">
                    Order {entry.orderStatus ?? "unavailable"}
                    {entry.paymentStatus && ` · ${entry.paymentStatus}`}
                  </p>
                  <p className="mt-1 text-primary font-black">
                    {entry.orderTotal === null ? "—" : `Ksh ${entry.orderTotal.toFixed(2)}`}
                  </p>
                  <p className="mt-1 font-mono text-[10px] text-muted-foreground break-all">
                    {entry.orderId}
                  </p>
                </div>
              </div>
            </GlassCard>
          ))}
        </div>
      )}
      {redemptions.status !== "Exhausted" && (
        <button
          type="button"
          onClick={() => redemptions.loadMore(20)}
          disabled={redemptions.status === "LoadingMore"}
          className="px-5 py-2.5 border border-primary/40 rounded-sm text-xs uppercase tracking-widest text-primary hover:bg-primary hover:text-primary-foreground transition-colors disabled:opacity-50"
        >
          {redemptions.status === "LoadingMore" ? "Loading..." : "Load More Redemptions"}
        </button>
      )}
    </div>
  );
}

function WorkspaceTeamTab() {
  const { slug } = useWorkspace();
  const team = useQuery(
    api.workspaces.getWorkspaceTeam,
    slug ? { workspaceSlug: slug } : "skip",
  );
  const inviteStaff = useMutation(api.workspaces.inviteWorkspaceStaff);
  const revokeInvitation = useMutation(api.workspaces.revokeWorkspaceInvitation);
  const setMemberRole = useMutation(api.workspaces.setWorkspaceMemberRole);
  const removeMember = useMutation(api.workspaces.removeWorkspaceMember);
  const [email, setEmail] = useState("");
  const [inviteUrl, setInviteUrl] = useState("");
  const [working, setWorking] = useState(false);

  const createInvite = async (event: React.FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    if (!slug) return;
    setWorking(true);
    try {
      const invitation = await inviteStaff({ workspaceSlug: slug, email });
      const url = `${window.location.origin}/workspace-invite/${invitation.token}`;
      setInviteUrl(url);
      setEmail("");
      try {
        await navigator.clipboard.writeText(url);
        toast.success("Staff invite link copied");
      } catch {
        toast.success("Invite created. Copy the link below to share it.");
      }
    } catch (error) {
      toast.error(error instanceof Error ? error.message : "Unable to create invitation");
    } finally {
      setWorking(false);
    }
  };

  const copyInvite = async () => {
    try {
      await navigator.clipboard.writeText(inviteUrl);
      toast.success("Invite link copied");
    } catch {
      toast.error("Clipboard access failed. Select and copy the link manually.");
    }
  };

  const updateRole = async (userId: Id<"users">, role: "admin" | "staff") => {
    if (!slug) return;
    try {
      await setMemberRole({ workspaceSlug: slug, userId, role });
      toast.success(role === "admin" ? "Member promoted to admin" : "Member changed to staff");
    } catch (error) {
      toast.error(error instanceof Error ? error.message : "Unable to update member role");
    }
  };

  const remove = async (userId: Id<"users">) => {
    if (!slug || !window.confirm("Remove this member from the workspace?")) return;
    try {
      await removeMember({ workspaceSlug: slug, userId });
      toast.success("Member removed");
    } catch (error) {
      toast.error(error instanceof Error ? error.message : "Unable to remove member");
    }
  };

  const revoke = async (invitationId: Id<"workspaceInvitations">) => {
    if (!slug) return;
    try {
      await revokeInvitation({ workspaceSlug: slug, invitationId });
      toast.success("Invitation revoked");
    } catch (error) {
      toast.error(error instanceof Error ? error.message : "Unable to revoke invitation");
    }
  };

  if (team === undefined) return <Skeleton className="h-48 w-full" />;

  return (
    <div className="space-y-6">
      <GlassCard className="p-5 space-y-4">
        <div>
          <h3 className="font-bold">Invite workspace staff</h3>
          <p className="mt-1 text-sm text-muted-foreground">
            Staff can manage products, categories, videos, and About content. They cannot manage orders or team access.
          </p>
        </div>
        <form onSubmit={(event) => void createInvite(event)} className="flex flex-col sm:flex-row gap-3">
          <input
            type="email"
            required
            value={email}
            onChange={(event) => setEmail(event.target.value)}
            placeholder="staff@example.com"
            className="flex-1 bg-secondary border border-border rounded-sm px-4 py-2.5 text-sm outline-none focus:border-primary"
          />
          <button
            type="submit"
            disabled={working}
            className="inline-flex items-center justify-center gap-2 px-4 py-2.5 bg-primary text-primary-foreground rounded-sm text-xs font-bold uppercase tracking-widest disabled:opacity-50"
          >
            <UserPlus className="w-4 h-4" /> {working ? "Creating..." : "Create invite"}
          </button>
        </form>
        {inviteUrl && (
          <div className="flex flex-col sm:flex-row gap-2">
            <input
              readOnly
              value={inviteUrl}
              aria-label="Staff invitation link"
              className="flex-1 bg-secondary border border-border rounded-sm px-3 py-2 text-xs"
            />
            <button type="button" onClick={() => void copyInvite()} className="inline-flex items-center justify-center gap-2 px-3 py-2 border border-border rounded-sm text-xs">
              <Copy className="w-3.5 h-3.5" /> Copy link
            </button>
          </div>
        )}
      </GlassCard>

      <section className="space-y-3">
        <h3 className="text-sm font-bold uppercase tracking-widest">Workspace members</h3>
        {team.members.map((member) => (
          <GlassCard key={member.membershipId} className="p-4 flex flex-col sm:flex-row sm:items-center gap-3">
            <div className="flex-1 min-w-0">
              <p className="font-semibold">{member.name ?? member.email ?? "Workspace member"}</p>
              <p className="text-xs text-muted-foreground">{member.email ?? "No email available"}</p>
            </div>
            <span className="px-2.5 py-1 text-xs uppercase tracking-widest border border-border rounded-sm">{member.role}</span>
            <button
              type="button"
              onClick={() => void updateRole(member.userId, member.role === "admin" ? "staff" : "admin")}
              className="px-3 py-2 border border-primary/30 text-primary rounded-sm text-xs uppercase tracking-wider"
            >
              Make {member.role === "admin" ? "staff" : "admin"}
            </button>
            <button
              type="button"
              onClick={() => void remove(member.userId)}
              className="px-3 py-2 border border-destructive/30 text-destructive rounded-sm text-xs uppercase tracking-wider"
            >
              Remove
            </button>
          </GlassCard>
        ))}
      </section>

      <section className="space-y-3">
        <h3 className="text-sm font-bold uppercase tracking-widest">Pending invitations</h3>
        {team.invitations.length === 0 ? (
          <p className="text-sm text-muted-foreground">No pending invitations.</p>
        ) : team.invitations.map((invitation) => (
          <GlassCard key={invitation.invitationId} className="p-4 flex flex-col sm:flex-row sm:items-center gap-3">
            <div className="flex-1">
              <p className="font-semibold">{invitation.email}</p>
              <p className="text-xs text-muted-foreground">
                Expires {new Date(invitation.expiresAt).toLocaleDateString()}
                {invitation.expiresAt <= Date.now() ? " · expired" : ""}
              </p>
            </div>
            <button
              type="button"
              onClick={() => void revoke(invitation.invitationId)}
              className="px-3 py-2 border border-destructive/30 text-destructive rounded-sm text-xs uppercase tracking-wider"
            >
              Revoke
            </button>
          </GlassCard>
        ))}
      </section>
    </div>
  );
}

/* ─── MAIN ADMIN ─────────────────────────────────────────────── */
function AdminContent() {
  const [activeTab, setActiveTab] = useState<AdminTab>("dashboard");
  const { signout } = useAuth();
  const { slug, workspace } = useWorkspace();
  const workspaceArgs = slug ? { workspaceSlug: slug } : {};
  const user = useQuery(api.users.getCurrentUser);
  const unreadMessages = useQuery(
    api.messages.getAdminUnreadCount,
    workspaceArgs,
  );
  const workspaceRole = useQuery(
    api.workspaces.getMyRole,
    slug && workspace ? { workspaceId: workspace._id } : "skip",
  );
  const isWorkspaceStaff = Boolean(slug && workspaceRole?.role === "staff");

  useEffect(() => {
    if (
      isWorkspaceStaff &&
      !["products", "categories", "videos", "about"].includes(activeTab)
    ) {
      setActiveTab("products");
    } else if (slug && activeTab === "users") {
      setActiveTab("dashboard");
    }
  }, [activeTab, isWorkspaceStaff, slug]);

  const allWorkspaceTabs: { id: AdminTab; label: string; icon: typeof LayoutDashboard }[] = [
    { id: "dashboard", label: "Dashboard", icon: LayoutDashboard },
    { id: "orders", label: "Orders", icon: ShoppingBag },
    { id: "messages", label: "Messages", icon: MessageCircle },
    { id: "products", label: "Products", icon: Package },
    { id: "categories", label: "Categories", icon: Tag },
    { id: "videos", label: "Videos", icon: Video },
    { id: "about", label: "About & Socials", icon: Globe },
    { id: "referrals", label: "Referrals", icon: Gift },
  ];
  const tabs = isWorkspaceStaff
    ? allWorkspaceTabs.filter(({ id }) =>
        ["products", "categories", "videos", "about"].includes(id),
      )
    : [
        ...allWorkspaceTabs,
        ...(slug ? [{ id: "team" as const, label: "Team", icon: Users }] : []),
        ...(!slug && user?.role === "admin"
          ? [{ id: "users" as const, label: "Users", icon: Users }]
          : []),
      ];

  const handleSignOut = async () => {
    await signout();
  };

  return (
    <div className="grid lg:grid-cols-5 gap-6">
      {/* Sidebar */}
      <div className="lg:col-span-1">
        <GlassCard className="grid grid-cols-2 sm:grid-cols-3 gap-1 p-3 lg:block lg:space-y-1 lg:sticky lg:top-24">
          {tabs.map(({ id, label, icon: Icon }) => (
            <button
              key={id}
              onClick={() => setActiveTab(id)}
              className={cn(
                "w-full min-h-11 flex items-center gap-2 px-2 py-2 rounded-sm text-[10px] sm:text-xs lg:text-sm font-semibold uppercase tracking-wide lg:tracking-widest transition-all cursor-pointer",
                activeTab === id
                  ? "bg-primary/20 text-primary border border-primary/30"
                  : "text-muted-foreground hover:text-foreground hover:bg-secondary",
              )}
            >
              <Icon className="w-4 h-4 shrink-0" />
              <span className="min-w-0 text-left leading-tight">{label}</span>
              {id === "messages" && (unreadMessages ?? 0) > 0 && (
                <span className="ml-auto min-w-5 h-5 px-1.5 rounded-full bg-primary text-primary-foreground text-[10px] font-bold flex items-center justify-center">
                  {unreadMessages}
                </span>
              )}
            </button>
          ))}
          <button
            onClick={handleSignOut}
            className="w-full flex items-center gap-3 px-3 py-2.5 rounded-sm text-sm font-semibold uppercase tracking-widest transition-all cursor-pointer text-muted-foreground hover:text-destructive hover:bg-destructive/10 mt-4"
          >
            <LogOut className="w-4 h-4 shrink-0" />
            <span>Sign Out</span>
          </button>
        </GlassCard>
      </div>

      {/* Content */}
      <div className="lg:col-span-4">
        <div className="flex items-center justify-between mb-5">
          <h2 className="text-lg font-black uppercase tracking-widest" style={{ fontFamily: "Orbitron, sans-serif" }}>
            {tabs.find((t) => t.id === activeTab)?.label}
          </h2>
        </div>
        <AnimatePresence mode="wait">
          <motion.div
            key={activeTab}
            initial={{ opacity: 0, y: 10 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: -10 }}
            transition={{ duration: 0.2 }}
          >
            {activeTab === "dashboard" && !isWorkspaceStaff && <DashboardTab />}
            {activeTab === "orders" && !isWorkspaceStaff && <OrdersTab />}
            {activeTab === "messages" && !isWorkspaceStaff && <MessagesTab />}
            {activeTab === "products" && <ProductsTab />}
            {activeTab === "categories" && <CategoriesTab />}
            {activeTab === "videos" && <VideosTab />}
            {activeTab === "about" && <AboutSocialsTab />}
            {activeTab === "referrals" && !isWorkspaceStaff && <ReferralsTab />}
            {activeTab === "team" && slug && !isWorkspaceStaff && <WorkspaceTeamTab />}
            {activeTab === "users" && !slug && <UsersTab />}
          </motion.div>
        </AnimatePresence>
      </div>
    </div>
  );
}

export default function AdminPage() {
  return (
    <div className="pt-24 min-h-screen">
      <div className="max-w-7xl mx-auto px-4 md:px-6 py-8">
        <div className="flex items-center gap-3 mb-8">
          <Shield className="w-7 h-7 text-primary" />
          <h1
            className="text-3xl font-black uppercase bg-gradient-to-r from-primary to-accent bg-clip-text text-transparent"
            style={{ fontFamily: "Orbitron, sans-serif" }}
          >
            Admin Dashboard
          </h1>
        </div>
        <Authenticated>
          <AdminGuard>
            <AdminContent />
          </AdminGuard>
        </Authenticated>
        <Unauthenticated>
          <div className="text-center py-20">
            <p className="text-muted-foreground mb-4">Sign in to access the admin panel</p>
            <SignInButton className="px-8 py-3 bg-primary text-primary-foreground rounded-sm font-bold uppercase tracking-widest" />
          </div>
        </Unauthenticated>
      </div>
    </div>
  );
}
