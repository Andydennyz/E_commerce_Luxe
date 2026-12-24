import { defineSchema, defineTable } from "convex/server";
import { v } from "convex/values";

export default defineSchema({
  users: defineTable({
    tokenIdentifier: v.string(),
    name: v.optional(v.string()),
    email: v.optional(v.string()),
    avatar: v.optional(v.string()),
    role: v.optional(v.union(v.literal("admin"), v.literal("user"))),
    phone: v.optional(v.string()),
  })
    .index("by_token", ["tokenIdentifier"])
    .index("by_email", ["email"])
    .index("by_role", ["role"]),

  workspaces: defineTable({
    name: v.string(),
    slug: v.string(),
    status: v.union(
      v.literal("pending"),
      v.literal("active"),
      v.literal("rejected"),
      v.literal("suspended"),
      v.literal("archived"),
    ),
    createdBy: v.optional(v.id("users")),
    ownerEmail: v.optional(v.string()),
    isDefault: v.optional(v.boolean()),
    reviewedAt: v.optional(v.number()),
    trialStartsAt: v.optional(v.number()),
    trialEndsAt: v.optional(v.number()),
    trialExpiredAt: v.optional(v.number()),
    billingMode: v.optional(
      v.union(v.literal("trial"), v.literal("manual"), v.literal("paid")),
    ),
    suspensionReason: v.optional(
      v.union(v.literal("trial_expired"), v.literal("manual")),
    ),
    reactivatedAt: v.optional(v.number()),
    archivedFromStatus: v.optional(
      v.union(
        v.literal("pending"),
        v.literal("active"),
        v.literal("rejected"),
        v.literal("suspended"),
      ),
    ),
  })
    .index("by_slug", ["slug"])
    .index("by_status", ["status"])
    .index("by_creator", ["createdBy"])
    .index("by_owner_email", ["ownerEmail"]),

  workspaceMemberships: defineTable({
    workspaceId: v.id("workspaces"),
    userId: v.id("users"),
    role: v.union(v.literal("admin"), v.literal("staff")),
  })
    .index("by_workspace", ["workspaceId"])
    .index("by_user", ["userId"])
    .index("by_user_and_workspace", ["userId", "workspaceId"]),

  workspaceInvitations: defineTable({
    workspaceId: v.id("workspaces"),
    email: v.string(),
    role: v.literal("staff"),
    tokenHash: v.string(),
    createdBy: v.id("users"),
    createdAt: v.number(),
    expiresAt: v.number(),
    status: v.union(
      v.literal("pending"),
      v.literal("accepted"),
      v.literal("revoked"),
    ),
    acceptedAt: v.optional(v.number()),
    acceptedBy: v.optional(v.id("users")),
  })
    .index("by_token_hash", ["tokenHash"])
    .index("by_workspace", ["workspaceId"])
    .index("by_workspace_and_email", ["workspaceId", "email"])
    .index("by_workspace_and_status", ["workspaceId", "status"]),

  workspaceAuditLog: defineTable({
    workspaceId: v.id("workspaces"),
    actorId: v.id("users"),
    actorName: v.string(),
    actorEmail: v.string(),
    action: v.union(
      v.literal("requested"),
      v.literal("approved"),
      v.literal("declined"),
      v.literal("status_changed"),
      v.literal("archived"),
      v.literal("restored"),
      v.literal("renamed"),
      v.literal("ownership_transferred"),
    ),
    summary: v.string(),
    createdAt: v.number(),
  }).index("by_workspace_and_createdAt", ["workspaceId", "createdAt"]),

  platformClientErrors: defineTable({
    source: v.union(
      v.literal("window_error"),
      v.literal("unhandled_rejection"),
      v.literal("react_error"),
      v.literal("user_report"),
    ),
    message: v.string(),
    stack: v.optional(v.string()),
    route: v.string(),
    userAgent: v.optional(v.string()),
    actorUserId: v.optional(v.id("users")),
    actorEmail: v.optional(v.string()),
    clientId: v.optional(v.string()),
    createdAt: v.number(),
    status: v.union(v.literal("open"), v.literal("resolved")),
    resolvedAt: v.optional(v.number()),
    resolvedBy: v.optional(v.id("users")),
  })
    .index("by_created_at", ["createdAt"])
    .index("by_user_and_created_at", ["actorUserId", "createdAt"])
    .index("by_client_id_and_created_at", ["clientId", "createdAt"])
    .index("by_client_id_and_source_and_created_at", [
      "clientId",
      "source",
      "createdAt",
    ]),

  categories: defineTable({
    workspaceId: v.optional(v.id("workspaces")),
    name: v.string(),
    slug: v.string(),
    description: v.optional(v.string()),
    image: v.optional(v.string()),
    images: v.optional(v.array(v.string())),
    featured: v.boolean(),
  })
    .index("by_slug", ["slug"])
    .index("by_workspace", ["workspaceId"])
    .index("by_workspace_and_slug", ["workspaceId", "slug"])
    .index("by_workspace_and_featured", ["workspaceId", "featured"]),

  products: defineTable({
    workspaceId: v.optional(v.id("workspaces")),
    name: v.string(),
    slug: v.string(),
    description: v.string(),
    price: v.number(),
    comparePrice: v.optional(v.number()),
    categoryId: v.id("categories"),
    images: v.array(v.string()),
    sizes: v.array(v.string()),
    colors: v.array(v.string()),
    stock: v.number(),
    featured: v.boolean(),
    trending: v.boolean(),
    newArrival: v.boolean(),
    tags: v.array(v.string()),
    rating: v.optional(v.number()),
    reviewCount: v.optional(v.number()),
  })
    .index("by_slug", ["slug"])
    .index("by_category", ["categoryId"])
    .index("by_featured", ["featured"])
    .index("by_trending", ["trending"])
    .index("by_new_arrival", ["newArrival"])
    .index("by_workspace", ["workspaceId"])
    .index("by_workspace_and_slug", ["workspaceId", "slug"])
    .index("by_workspace_and_category", ["workspaceId", "categoryId"])
    .index("by_workspace_and_featured", ["workspaceId", "featured"])
    .index("by_workspace_and_trending", ["workspaceId", "trending"])
    .index("by_workspace_and_new_arrival", ["workspaceId", "newArrival"]),

  reviews: defineTable({
    workspaceId: v.optional(v.id("workspaces")),
    productId: v.id("products"),
    userId: v.id("users"),
    rating: v.number(),
    title: v.string(),
    body: v.string(),
  })
    .index("by_product", ["productId"])
    .index("by_user", ["userId"])
    .index("by_workspace", ["workspaceId"])
    .index("by_workspace_and_product", ["workspaceId", "productId"])
    .index("by_workspace_product_user", ["workspaceId", "productId", "userId"]),

  newsletterSubscribers: defineTable({
    workspaceId: v.optional(v.id("workspaces")),
    userId: v.id("users"),
    email: v.string(),
    subscribedAt: v.number(),
  })
    .index("by_user", ["userId"])
    .index("by_workspace_and_user", ["workspaceId", "userId"]),

  wishlist: defineTable({
    workspaceId: v.optional(v.id("workspaces")),
    userId: v.id("users"),
    productId: v.id("products"),
  })
    .index("by_user", ["userId"])
    .index("by_user_and_product", ["userId", "productId"])
    .index("by_workspace_and_user", ["workspaceId", "userId"])
    .index("by_workspace_user_product", ["workspaceId", "userId", "productId"]),

  userActivity: defineTable({
    workspaceId: v.optional(v.id("workspaces")),
    userId: v.id("users"),
    type: v.union(v.literal("cart_added"), v.literal("wishlist_added")),
    productId: v.id("products"),
    productName: v.string(),
    productSlug: v.string(),
    productImage: v.string(),
    price: v.number(),
    quantity: v.number(),
    size: v.optional(v.string()),
    color: v.optional(v.string()),
  })
    .index("by_user", ["userId"])
    .index("by_workspace_and_user", ["workspaceId", "userId"]),

  coupons: defineTable({
    workspaceId: v.optional(v.id("workspaces")),
    code: v.string(),
    discountType: v.union(v.literal("percentage"), v.literal("fixed")),
    discountValue: v.number(),
    minOrderAmount: v.optional(v.number()),
    maxUses: v.optional(v.number()),
    usedCount: v.number(),
    expiresAt: v.optional(v.string()),
    active: v.boolean(),
  })
    .index("by_code", ["code"])
    .index("by_workspace_and_code", ["workspaceId", "code"]),

  referralCodes: defineTable({
    workspaceId: v.optional(v.id("workspaces")),
    userId: v.id("users"),
    code: v.string(),
    reservedOrderId: v.optional(v.id("orders")),
    redeemedBy: v.optional(v.id("users")),
    redeemedOrderId: v.optional(v.id("orders")),
    redeemedAt: v.optional(v.number()),
  })
    .index("by_user", ["userId"])
    .index("by_code", ["code"])
    .index("by_workspace_and_code", ["workspaceId", "code"])
    .index("by_workspace_and_user", ["workspaceId", "userId"]),

  referralRedemptions: defineTable({
    workspaceId: v.optional(v.id("workspaces")),
    code: v.string(),
    referrerUserId: v.id("users"),
    referredUserId: v.id("users"),
    orderId: v.id("orders"),
    discount: v.number(),
  }).index("by_workspace", ["workspaceId"]),

  orders: defineTable({
    workspaceId: v.optional(v.id("workspaces")),
    userId: v.optional(v.id("users")),
    status: v.union(
      v.literal("pending"),
      v.literal("confirmed"),
      v.literal("processing"),
      v.literal("shipped"),
      v.literal("delivered"),
      v.literal("cancelled"),
    ),
    total: v.number(),
    subtotal: v.number(),
    deliveryFee: v.number(),
    discount: v.number(),
    couponCode: v.optional(v.string()),
    referralCodeId: v.optional(v.id("referralCodes")),
    paymentMethod: v.union(
      v.literal("stripe"),
      v.literal("mpesa"),
      v.literal("paystack"),
      v.literal("cod"),
    ),
    paymentStatus: v.union(
      v.literal("pending"),
      v.literal("paid"),
      v.literal("failed"),
    ),
    stripeSessionId: v.optional(v.string()),
    mpesaCheckoutRequestId: v.optional(v.string()),
    mpesaMerchantRequestId: v.optional(v.string()),
    mpesaReceiptNumber: v.optional(v.string()),
    paystackReference: v.optional(v.string()),
    customerReceivedAt: v.optional(v.number()),
    shippingAddress: v.object({
      fullName: v.string(),
      phone: v.string(),
      address: v.optional(v.string()),
      city: v.optional(v.string()),
      country: v.optional(v.string()),
      postalCode: v.optional(v.string()),
      location: v.optional(v.string()),
      destination: v.optional(v.string()),
    }),
    notes: v.optional(v.string()),
  })
    .index("by_user", ["userId"])
    .index("by_user_and_payment_status", ["userId", "paymentStatus"])
    .index("by_status", ["status"])
    .index("by_payment_status", ["paymentStatus"])
    .index("by_paystack_reference", ["paystackReference"])
    .index("by_workspace", ["workspaceId"])
    .index("by_workspace_and_user", ["workspaceId", "userId"])
    .index("by_workspace_and_user_and_payment_status", [
      "workspaceId",
      "userId",
      "paymentStatus",
    ]),

  orderItems: defineTable({
    workspaceId: v.optional(v.id("workspaces")),
    orderId: v.id("orders"),
    productId: v.id("products"),
    productName: v.string(),
    productImage: v.string(),
    price: v.number(),
    quantity: v.number(),
    size: v.string(),
    color: v.string(),
    customAttributes: v.optional(
      v.array(v.object({ name: v.string(), value: v.string() })),
    ),
  })
    .index("by_order", ["orderId"])
    .index("by_workspace", ["workspaceId"]),

  messages: defineTable({
    workspaceId: v.optional(v.id("workspaces")),
    userId: v.id("users"),
    sender: v.union(v.literal("admin"), v.literal("client")),
    text: v.string(),
    readByAdminAt: v.optional(v.number()),
    readByClientAt: v.optional(v.number()),
  })
    .index("by_workspace_and_user", ["workspaceId", "userId"])
    .index("by_workspace_and_sender", ["workspaceId", "sender"]),

  cartItems: defineTable({
    workspaceId: v.optional(v.id("workspaces")),
    userId: v.id("users"),
    productId: v.id("products"),
    quantity: v.number(),
    size: v.string(),
    color: v.string(),
    customAttributes: v.optional(
      v.array(v.object({ name: v.string(), value: v.string() })),
    ),
  })
    .index("by_user", ["userId"])
    .index("by_user_and_product", ["userId", "productId"])
    .index("by_workspace_and_user", ["workspaceId", "userId"])
    .index("by_workspace_user_product_options", [
      "workspaceId",
      "userId",
      "productId",
      "size",
      "color",
    ]),

  lookbookVideos: defineTable({
    workspaceId: v.optional(v.id("workspaces")),
    title: v.string(),
    description: v.optional(v.string()),
    storageId: v.id("_storage"),
    url: v.string(),
    productIds: v.array(v.id("products")),
    active: v.boolean(),
    order: v.number(),
  })
    .index("by_active", ["active"])
    .index("by_workspace", ["workspaceId"])
    .index("by_workspace_and_active", ["workspaceId", "active"]),

  aboutContent: defineTable({
    workspaceId: v.optional(v.id("workspaces")),
    key: v.string(),
    heroEyebrow: v.string(),
    heroTitle: v.string(),
    heroAccent: v.string(),
    heroIntro: v.string(),
    storyEyebrow: v.string(),
    storyTitle: v.string(),
    storyParagraphs: v.array(v.string()),
    storyImageStorageId: v.optional(v.id("_storage")),
    stats: v.array(
      v.object({
        value: v.string(),
        label: v.string(),
      }),
    ),
    values: v.array(
      v.object({
        title: v.string(),
        description: v.string(),
      }),
    ),
    ctaTitle: v.string(),
    ctaDescription: v.string(),
  })
    .index("by_key", ["key"])
    .index("by_workspace_and_key", ["workspaceId", "key"]),

  aboutTeamMembers: defineTable({
    workspaceId: v.optional(v.id("workspaces")),
    name: v.string(),
    role: v.string(),
    bio: v.string(),
    imageStorageId: v.optional(v.id("_storage")),
    order: v.number(),
  })
    .index("by_order", ["order"])
    .index("by_workspace_and_order", ["workspaceId", "order"]),

  aboutTeamState: defineTable({
    workspaceId: v.optional(v.id("workspaces")),
    key: v.string(),
    teamInitialized: v.boolean(),
  })
    .index("by_key", ["key"])
    .index("by_workspace_and_key", ["workspaceId", "key"]),

  aboutSocialLinks: defineTable({
    workspaceId: v.optional(v.id("workspaces")),
    platform: v.union(
      v.literal("Instagram"),
      v.literal("Facebook"),
      v.literal("YouTube"),
      v.literal("X"),
      v.literal("TikTok"),
      v.literal("LinkedIn"),
      v.literal("Pinterest"),
      v.literal("WhatsApp"),
    ),
    url: v.string(),
    order: v.number(),
    active: v.boolean(),
  })
    .index("by_platform", ["platform"])
    .index("by_order", ["order"])
    .index("by_workspace_and_platform", ["workspaceId", "platform"])
    .index("by_workspace_and_order", ["workspaceId", "order"]),

  workspaceBackups: defineTable({
    originalWorkspaceId: v.string(),
    originalName: v.string(),
    originalSlug: v.string(),
    ownerEmail: v.union(v.string(), v.null()),
    deletedAt: v.number(),
    deletionStatus: v.optional(
      v.union(
        v.literal("deleting"),
        v.literal("failed"),
        v.literal("complete"),
      ),
    ),
    deletionError: v.optional(v.string()),
    restoredAt: v.optional(v.number()),
    restoredWorkspaceId: v.optional(v.id("workspaces")),
  }).index("by_deleted_at", ["deletedAt"]),

  workspaceBackupItems: defineTable({
    backupId: v.id("workspaceBackups"),
    sequence: v.number(),
    tableName: v.string(),
    originalId: v.string(),
    document: v.string(),
  }).index("by_backup_and_sequence", ["backupId", "sequence"]),

  storefrontSyncJobs: defineTable({
    entity: v.union(
      v.literal("workspace"),
      v.literal("category"),
      v.literal("product"),
    ),
    entityId: v.string(),
    operation: v.union(v.literal("upsert"), v.literal("delete")),
    workspaceId: v.union(v.id("workspaces"), v.null()),
    attempts: v.number(),
    lastError: v.optional(v.string()),
    failed: v.optional(v.boolean()),
  }).index("by_failed", ["failed"]),
});
