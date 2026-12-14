import { useMutation, usePaginatedQuery, useQuery } from "convex/react";
import { Authenticated, AuthLoading, Unauthenticated } from "convex/react";
import { api } from "@/convex/_generated/api.js";
import type { Doc } from "@/convex/_generated/dataModel.d.ts";
import { Link } from "react-router-dom";
import { useEffect, useRef, useState } from "react";
import { toast } from "sonner";
import {
  Activity,
  CheckCircle2,
  CircleCheck,
  Clock3,
  Copy,
  FileText,
  Gift,
  Heart,
  MessageCircle,
  PackageCheck,
  ReceiptText,
  Send,
  Share2,
  ShoppingBag,
  Truck,
  XCircle,
} from "lucide-react";
import { jsPDF } from "jspdf";
import { SignInButton } from "@/components/ui/signin.tsx";
import GlassCard from "@/components/glass-card.tsx";
import { Skeleton } from "@/components/ui/skeleton.tsx";
import { useWorkspace, workspacePath } from "@/components/providers/workspace.tsx";

function getFirstName(name?: string, email?: string) {
  const displayName = name?.trim().split(/\s+/)[0];
  const emailName = email?.split("@")[0]?.split(/[._+-]/)[0];
  const firstName = displayName || emailName || "there";
  return firstName.charAt(0).toLocaleUpperCase() + firstName.slice(1);
}

function formatDate(timestamp: number) {
  return new Intl.DateTimeFormat(undefined, {
    dateStyle: "medium",
    timeStyle: "short",
  }).format(timestamp);
}

type OrderStatus = Doc<"orders">["status"];

const ORDER_STEPS: Exclude<OrderStatus, "cancelled">[] = [
  "pending",
  "confirmed",
  "processing",
  "shipped",
  "delivered",
];

function statusLabel(status: string) {
  return status.charAt(0).toUpperCase() + status.slice(1);
}

function downloadOrderDocument(
  order: Doc<"orders">,
  items: Doc<"orderItems">[],
  kind: "invoice" | "receipt",
) {
  const doc = new jsPDF({ unit: "mm", format: "a4" });
  const title = kind === "receipt" ? "PAYMENT RECEIPT" : "INVOICE";
  const margin = 18;
  let y = 24;

  doc.setFont("helvetica", "bold");
  doc.setFontSize(22);
  doc.text(title, margin, y);
  y += 10;

  doc.setFont("helvetica", "normal");
  doc.setFontSize(10);
  doc.text(`Order #${order._id}`, margin, y);
  doc.text(`Date: ${formatDate(order._creationTime)}`, 192 - margin, y, {
    align: "right",
  });
  y += 8;
  doc.text(`Payment: ${statusLabel(order.paymentStatus)}`, margin, y);
  doc.text(`Order status: ${statusLabel(order.status)}`, 192 - margin, y, {
    align: "right",
  });
  y += 12;

  doc.setFont("helvetica", "bold");
  doc.text("BILL TO", margin, y);
  y += 6;
  doc.setFont("helvetica", "normal");
  doc.text(order.shippingAddress.fullName, margin, y);
  y += 5;
  doc.text(order.shippingAddress.phone, margin, y);
  y += 5;
  const destination = [
    order.shippingAddress.destination,
    order.shippingAddress.location,
    order.shippingAddress.address,
    order.shippingAddress.city,
    order.shippingAddress.country,
  ]
    .filter(Boolean)
    .join(", ");
  const destinationLines = doc.splitTextToSize(destination || "-", 100);
  doc.text(destinationLines, margin, y);
  y += destinationLines.length * 5 + 8;

  doc.setFont("helvetica", "bold");
  doc.text("ITEM", margin, y);
  doc.text("QTY", 135, y);
  doc.text("AMOUNT", 192 - margin, y, { align: "right" });
  y += 3;
  doc.setLineWidth(0.3);
  doc.line(margin, y, 192 - margin, y);
  y += 7;

  doc.setFont("helvetica", "normal");
  for (const item of items) {
    const itemName = doc.splitTextToSize(item.productName, 92);
    doc.text(itemName, margin, y);
    doc.text(String(item.quantity), 135, y);
    doc.text(
      `Ksh ${(item.price * item.quantity).toFixed(2)}`,
      192 - margin,
      y,
      { align: "right" },
    );
    y += itemName.length * 5 + 6;
  }

  y += 4;
  doc.line(margin, y, 192 - margin, y);
  y += 8;
  doc.setFont("helvetica", "normal");
  doc.text("Subtotal", margin, y);
  doc.text(`Ksh ${order.subtotal.toFixed(2)}`, 192 - margin, y, {
    align: "right",
  });
  y += 6;
  doc.text("Delivery", margin, y);
  doc.text(`Ksh ${order.deliveryFee.toFixed(2)}`, 192 - margin, y, {
    align: "right",
  });
  y += 6;
  doc.text("Discount", margin, y);
  doc.text(`Ksh ${order.discount.toFixed(2)}`, 192 - margin, y, {
    align: "right",
  });
  y += 8;
  doc.setFont("helvetica", "bold");
  doc.setFontSize(12);
  doc.text("TOTAL", margin, y);
  doc.text(`Ksh ${order.total.toFixed(2)}`, 192 - margin, y, {
    align: "right",
  });

  if (order.paystackReference) {
    y += 12;
    doc.setFont("helvetica", "normal");
    doc.setFontSize(9);
    doc.text(`Payment reference: ${order.paystackReference}`, margin, y);
  }

  doc.save(`${kind}-${order._id}.pdf`);
}

function OrderStatusTimeline({ status }: { status: OrderStatus }) {
  if (status === "cancelled") {
    return (
      <div className="flex items-center gap-2 text-destructive text-sm">
        <XCircle className="w-4 h-4" />
        This order was cancelled.
      </div>
    );
  }

  const currentStep = ORDER_STEPS.indexOf(status);
  return (
    <div className="grid grid-cols-5 gap-1">
      {ORDER_STEPS.map((step, index) => {
        const complete = index <= currentStep;
        const Icon =
          step === "pending"
            ? Clock3
            : step === "shipped"
              ? Truck
              : step === "delivered"
                ? CircleCheck
                : CheckCircle2;
        return (
          <div key={step} className="text-center">
            <div
              className={`mx-auto w-7 h-7 rounded-full border flex items-center justify-center ${
                complete
                  ? "bg-primary text-primary-foreground border-primary"
                  : "border-border text-muted-foreground"
              }`}
            >
              <Icon className="w-3.5 h-3.5" />
            </div>
            <p
              className={`mt-1 text-[10px] uppercase tracking-wide ${
                complete ? "text-primary" : "text-muted-foreground"
              }`}
            >
              {step}
            </p>
          </div>
        );
      })}
    </div>
  );
}

function HistoryLoader() {
  return (
    <div className="space-y-3">
      {Array.from({ length: 3 }).map((_, index) => (
        <Skeleton key={index} className="h-24 rounded-md" />
      ))}
    </div>
  );
}

function UserDashboard() {
  const { slug: workspaceSlug, name } = useWorkspace();
  const workspaceArgs = workspaceSlug ? { workspaceSlug } : {};
  const user = useQuery(api.users.getCurrentUser);
  const referral = useQuery(api.referrals.getMyReferralInfo, workspaceArgs);
  const ensureReferralCode = useMutation(api.referrals.ensureMyReferralCode);
  const markOrderReceived = useMutation(api.orders.markOrderReceived);
  const sendMessage = useMutation(api.messages.sendMyMessage);
  const markMessagesRead = useMutation(api.messages.markMyMessagesRead);
  const orders = usePaginatedQuery(
    api.orders.listMyOrders,
    workspaceArgs,
    { initialNumItems: 10 },
  );
  const activity = usePaginatedQuery(
    api.userActivity.getMyActivity,
    workspaceArgs,
    { initialNumItems: 20 },
  );
  const messages = useQuery(api.messages.listMyMessages, workspaceArgs);
  const referralCodeRequested = useRef(false);
  const [markingReceived, setMarkingReceived] = useState<string | null>(null);
  const [messageDraft, setMessageDraft] = useState("");
  const [sendingMessage, setSendingMessage] = useState(false);

  useEffect(() => {
    if (!user || referralCodeRequested.current) return;
    referralCodeRequested.current = true;
    void ensureReferralCode(workspaceArgs).catch((error: unknown) => {
      referralCodeRequested.current = false;
      console.error("Unable to create referral code:", error);
      toast.error("Unable to prepare your referral code. Please try again.");
    });
  }, [ensureReferralCode, user]);

  useEffect(() => {
    if (
      messages?.some(
        (message) =>
          message.sender === "admin" &&
          message.readByClientAt === undefined,
      )
    ) {
      void markMessagesRead(workspaceArgs);
    }
  }, [markMessagesRead, messages, workspaceSlug]);

  const copyReferralCode = async () => {
    if (!referral?.code) return;
    try {
      await navigator.clipboard.writeText(referral.code);
      toast.success("Referral code copied");
    } catch (error) {
      console.error("Unable to copy referral code:", error);
      toast.error("Unable to copy the referral code.");
    }
  };

  const shareReferralCode = async () => {
    if (!referral?.code) return;
    const message = `Use my referral code ${referral.code} for 10% off your first order at ${name}.`;
    try {
      if (navigator.share) {
        await navigator.share({ title: "Luxe referral code", text: message });
      } else {
        await navigator.clipboard.writeText(message);
        toast.success("Referral message copied");
      }
    } catch (error) {
      if (error instanceof Error && error.name === "AbortError") return;
      console.error("Unable to share referral code:", error);
      toast.error("Unable to share your referral code.");
    }
  };

  if (
    user === undefined ||
    messages === undefined ||
    orders.status === "LoadingFirstPage" ||
    activity.status === "LoadingFirstPage"
  ) {
    return (
      <div className="space-y-6">
        <Skeleton className="h-40 rounded-md" />
        <HistoryLoader />
        <HistoryLoader />
      </div>
    );
  }

  const customerOrders = orders.results;

  const confirmReceived = async (orderId: Doc<"orders">["_id"]) => {
    setMarkingReceived(orderId);
    try {
      await markOrderReceived({
        orderId,
        ...(workspaceSlug ? { workspaceSlug } : {}),
      });
      toast.success("Receipt confirmed. The store has been notified.");
    } catch (error) {
      toast.error(
        error instanceof Error ? error.message : "Unable to confirm receipt.",
      );
    } finally {
      setMarkingReceived(null);
    }
  };

  const handleSendMessage = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!messageDraft.trim()) return;
    setSendingMessage(true);
    try {
      await sendMessage({
        text: messageDraft,
        ...(workspaceSlug ? { workspaceSlug } : {}),
      });
      setMessageDraft("");
    } catch (error) {
      toast.error(
        error instanceof Error ? error.message : "Unable to send message",
      );
    } finally {
      setSendingMessage(false);
    }
  };

  return (
    <div className="space-y-10">
      <GlassCard glow="purple" className="p-6 md:p-8">
        <div className="flex items-center gap-3 mb-3">
          <Activity className="w-5 h-5 text-primary" />
          <p className="text-xs uppercase tracking-[0.3em] text-primary font-semibold">
            Your account
          </p>
        </div>
        <h1
          className="text-3xl md:text-4xl font-black uppercase"
          style={{ fontFamily: "Orbitron, sans-serif" }}
        >
          Welcome, {getFirstName(user?.name, user?.email)}
        </h1>
        {user?.email && (
          <p className="mt-2 text-sm text-muted-foreground">{user.email}</p>
        )}
        <p className="mt-4 text-sm text-muted-foreground">
          Review your purchases and the products you have saved or added to your cart.
        </p>
      </GlassCard>

      <GlassCard glow="blue" className="p-6 md:p-8">
        <div className="flex flex-col sm:flex-row sm:items-center gap-5">
          <div className="w-12 h-12 rounded-full bg-primary/10 border border-primary/30 flex items-center justify-center shrink-0">
            <Gift className="w-6 h-6 text-primary" />
          </div>
          <div className="flex-1 min-w-0">
            <p className="text-xs uppercase tracking-[0.25em] text-primary font-semibold">
              Give a friend 10% off
            </p>
            <p className="mt-1 text-sm text-muted-foreground">
              Share your code with a new customer. It can be redeemed once and is valid on their first order.
            </p>
            <p className="mt-3 font-mono text-lg font-bold tracking-wider text-foreground break-all">
              {referral?.code ?? "Creating your code..."}
            </p>
            {referral?.redeemed && (
              <p className="mt-1 text-xs text-accent">Your referral code has been redeemed.</p>
            )}
          </div>
          <div className="flex gap-2 shrink-0">
            <button
              type="button"
              onClick={copyReferralCode}
              disabled={!referral?.code || referral.redeemed}
              className="flex items-center gap-2 px-3 py-2 border border-primary/40 rounded-sm text-xs uppercase tracking-wider text-primary hover:bg-primary/10 disabled:opacity-50"
            >
              <Copy className="w-4 h-4" /> Copy
            </button>
            <button
              type="button"
              onClick={shareReferralCode}
              disabled={!referral?.code || referral.redeemed}
              className="flex items-center gap-2 px-3 py-2 border border-accent/40 rounded-sm text-xs uppercase tracking-wider text-accent hover:bg-accent/10 disabled:opacity-50"
            >
              <Share2 className="w-4 h-4" /> Share
            </button>
          </div>
        </div>
      </GlassCard>

      <section>
        <div className="flex items-center gap-3 mb-5">
          <MessageCircle className="w-5 h-5 text-primary" />
          <h2
            className="text-xl md:text-2xl font-black uppercase"
            style={{ fontFamily: "Orbitron, sans-serif" }}
          >
            Messages
          </h2>
        </div>
        <GlassCard className="p-4 md:p-5">
          <div className="max-h-80 overflow-y-auto space-y-3 mb-4">
            {messages.map((message) => (
              <div
                key={message._id}
                className={`max-w-[85%] rounded-sm px-3 py-2 ${
                  message.sender === "client"
                    ? "ml-auto bg-primary/20 border border-primary/30"
                    : "bg-secondary border border-border"
                }`}
              >
                <p className="text-sm whitespace-pre-wrap break-words">
                  {message.text}
                </p>
                <p className="mt-1 text-[10px] text-muted-foreground text-right">
                  {message.sender === "admin" ? "Store" : "You"} ·{" "}
                  {formatDate(message._creationTime)}
                </p>
              </div>
            ))}
            {messages.length === 0 && (
              <p className="text-sm text-muted-foreground text-center py-8">
                No messages yet. Ask the store a question below.
              </p>
            )}
          </div>
          <form onSubmit={handleSendMessage} className="flex gap-2">
            <input
              value={messageDraft}
              onChange={(e) => setMessageDraft(e.target.value)}
              maxLength={2000}
              placeholder="Type a message to the store..."
              className="flex-1 bg-secondary border border-border rounded-sm px-3 py-2 text-sm outline-none focus:border-primary"
            />
            <button
              type="submit"
              disabled={sendingMessage || !messageDraft.trim()}
              className="px-4 py-2 bg-primary text-primary-foreground rounded-sm disabled:opacity-50"
              aria-label="Send message"
            >
              <Send className="w-4 h-4" />
            </button>
          </form>
        </GlassCard>
      </section>

      <section>
        <div className="flex items-center gap-3 mb-5">
          <PackageCheck className="w-5 h-5 text-primary" />
          <h2
            className="text-xl md:text-2xl font-black uppercase"
            style={{ fontFamily: "Orbitron, sans-serif" }}
          >
            Purchase History
          </h2>
        </div>
        {customerOrders.length === 0 ? (
          <GlassCard className="p-6 text-sm text-muted-foreground">
            No purchases yet.
          </GlassCard>
        ) : (
          <div className="space-y-3">
            {customerOrders.map(({ order, items }) => (
              <GlassCard key={order._id} className="p-4 md:p-5">
                <div className="flex flex-col sm:flex-row sm:items-start sm:justify-between gap-3">
                  <div>
                    <p className="font-bold">
                      Order <span className="font-mono text-primary">{order._id}</span>
                    </p>
                    <p className="text-xs text-muted-foreground mt-1">
                      {formatDate(order._creationTime)} · {order.status}
                    </p>
                  </div>
                  <p className="font-black text-primary">
                    Ksh {order.total.toFixed(2)}
                  </p>
                </div>
                <div className="mt-5">
                  <OrderStatusTimeline status={order.status} />
                </div>
                <div className="mt-4 space-y-2">
                  {items.map((item) => (
                    <div
                      key={item._id}
                      className="flex items-center gap-3 text-sm"
                    >
                      <img
                        src={item.productImage}
                        alt=""
                        className="w-10 h-12 object-cover rounded-sm bg-secondary"
                        loading="lazy"
                      />
                      <span className="flex-1 min-w-0 truncate">{item.productName}</span>
                      <span className="text-muted-foreground">×{item.quantity}</span>
                    </div>
                  ))}
                </div>
                <div className="mt-5 pt-4 border-t border-border/50 flex flex-col sm:flex-row sm:items-center gap-3">
                  <div className="flex flex-wrap gap-2">
                    <button
                      type="button"
                      onClick={() => downloadOrderDocument(order, items, "invoice")}
                      className="flex items-center gap-2 px-3 py-2 border border-primary/40 rounded-sm text-xs uppercase tracking-wider text-primary hover:bg-primary/10"
                    >
                      <FileText className="w-4 h-4" />
                      Download invoice
                    </button>
                    {order.paymentStatus === "paid" && (
                      <button
                        type="button"
                        onClick={() =>
                          downloadOrderDocument(order, items, "receipt")
                        }
                        className="flex items-center gap-2 px-3 py-2 border border-accent/40 rounded-sm text-xs uppercase tracking-wider text-accent hover:bg-accent/10"
                      >
                        <ReceiptText className="w-4 h-4" />
                        Payment receipt
                      </button>
                    )}
                  </div>
                  {order.status === "delivered" &&
                    (order.customerReceivedAt ? (
                      <p className="sm:ml-auto flex items-center gap-2 text-xs text-accent">
                        <CircleCheck className="w-4 h-4" />
                        Receipt confirmed
                      </p>
                    ) : (
                      <button
                        type="button"
                        onClick={() => void confirmReceived(order._id)}
                        disabled={markingReceived === order._id}
                        className="sm:ml-auto flex items-center gap-2 px-3 py-2 bg-accent text-accent-foreground rounded-sm text-xs uppercase tracking-wider disabled:opacity-50"
                      >
                        <PackageCheck className="w-4 h-4" />
                        {markingReceived === order._id
                          ? "Confirming..."
                          : "I received this item"}
                      </button>
                    ))}
                </div>
              </GlassCard>
            ))}
          </div>
        )}
        {orders.status !== "Exhausted" && (
          <button
            type="button"
            onClick={() => orders.loadMore(10)}
            disabled={orders.status === "LoadingMore"}
            className="mt-4 px-5 py-2.5 border border-primary/40 rounded-sm text-xs uppercase tracking-widest text-primary hover:bg-primary hover:text-primary-foreground transition-colors disabled:opacity-50"
          >
            {orders.status === "LoadingMore" ? "Loading..." : "Load More Orders"}
          </button>
        )}
      </section>

      <section>
        <div className="flex items-center gap-3 mb-5">
          <Heart className="w-5 h-5 text-primary" />
          <h2
            className="text-xl md:text-2xl font-black uppercase"
            style={{ fontFamily: "Orbitron, sans-serif" }}
          >
            Wishlist & Cart Activity
          </h2>
        </div>
        {activity.results.length === 0 ? (
          <GlassCard className="p-6 text-sm text-muted-foreground">
            No wishlist or cart activity recorded yet.
          </GlassCard>
        ) : (
          <div className="space-y-3">
            {activity.results.map((entry) => {
              const isWishlist = entry.type === "wishlist_added";
              const Icon = isWishlist ? Heart : ShoppingBag;
              return (
                <GlassCard key={entry._id} className="p-4">
                  <div className="flex items-center gap-3">
                    <Link
                      to={workspacePath(workspaceSlug, `/product/${entry.productSlug}`)}
                      className="shrink-0"
                      aria-label={`View ${entry.productName}`}
                    >
                      <img
                        src={entry.productImage}
                        alt=""
                        className="w-14 h-16 object-cover rounded-sm bg-secondary"
                        loading="lazy"
                      />
                    </Link>
                    <div className="flex-1 min-w-0">
                      <p className="flex items-center gap-2 text-xs uppercase tracking-wider text-primary">
                        <Icon className="w-3.5 h-3.5" />
                        {isWishlist ? "Added to wishlist" : "Added to cart"}
                      </p>
                      <Link
                        to={workspacePath(workspaceSlug, `/product/${entry.productSlug}`)}
                        className="block mt-1 text-sm font-semibold truncate hover:text-primary"
                      >
                        {entry.productName}
                      </Link>
                      <p className="mt-1 text-xs text-muted-foreground">
                        {formatDate(entry._creationTime)}
                        {!isWishlist && ` · Quantity ${entry.quantity}`}
                        {entry.size && ` · Size ${entry.size}`}
                        {entry.color && ` · Color ${entry.color}`}
                      </p>
                    </div>
                    <p className="text-sm font-bold text-primary whitespace-nowrap">
                      Ksh {entry.price.toFixed(2)}
                    </p>
                  </div>
                </GlassCard>
              );
            })}
          </div>
        )}
        {activity.status !== "Exhausted" && (
          <button
            type="button"
            onClick={() => activity.loadMore(20)}
            disabled={activity.status === "LoadingMore"}
            className="mt-4 px-5 py-2.5 border border-primary/40 rounded-sm text-xs uppercase tracking-widest text-primary hover:bg-primary hover:text-primary-foreground transition-colors disabled:opacity-50"
          >
            {activity.status === "LoadingMore" ? "Loading..." : "Load More Activity"}
          </button>
        )}
      </section>
    </div>
  );
}

export default function DashboardPage() {
  return (
    <div className="pt-24 min-h-screen">
      <div className="max-w-5xl mx-auto px-4 md:px-6 py-8">
        <AuthLoading>
          <div className="space-y-4">
            <Skeleton className="h-40 rounded-md" />
            <HistoryLoader />
          </div>
        </AuthLoading>
        <Authenticated>
          <UserDashboard />
        </Authenticated>
        <Unauthenticated>
          <GlassCard className="max-w-lg mx-auto p-8 text-center space-y-4">
            <h1
              className="text-2xl font-black uppercase"
              style={{ fontFamily: "Orbitron, sans-serif" }}
            >
              Sign in to view your dashboard
            </h1>
            <p className="text-sm text-muted-foreground">
              Your purchase and shopping activity is private to your account.
            </p>
            <SignInButton className="mx-auto" />
          </GlassCard>
        </Unauthenticated>
      </div>
    </div>
  );
}
