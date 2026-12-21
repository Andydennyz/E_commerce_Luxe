import { useInfiniteQuery, useQuery as useReactQuery } from "@tanstack/react-query";
import {
  usePaginatedQuery,
  useQuery as useConvexQuery,
} from "convex/react";
import type { FunctionArgs } from "convex/server";
import type { Doc, Id } from "@/convex/_generated/dataModel.d.ts";
import { api } from "@/convex/_generated/api.js";
import { z } from "zod";

const categorySchema = z.object({
  _id: z.string(),
  _creationTime: z.number(),
  workspaceId: z.string().nullable().optional(),
  name: z.string(),
  slug: z.string(),
  description: z.string().nullable().optional(),
  image: z.string().nullable().optional(),
  images: z.array(z.string()).nullable().optional(),
  featured: z.boolean(),
}).transform((category): Doc<"categories"> => ({
  ...category,
  _id: category._id as Id<"categories">,
  workspaceId: category.workspaceId
    ? (category.workspaceId as Id<"workspaces">)
    : undefined,
  description: category.description ?? undefined,
  image: category.image ?? undefined,
  images: category.images ?? undefined,
}));

const productSchema = z.object({
  _id: z.string(),
  _creationTime: z.number(),
  workspaceId: z.string().nullable().optional(),
  name: z.string(),
  slug: z.string(),
  description: z.string(),
  price: z.number(),
  comparePrice: z.number().nullable().optional(),
  categoryId: z.string(),
  images: z.array(z.string()),
  sizes: z.array(z.string()),
  colors: z.array(z.string()),
  stock: z.number(),
  featured: z.boolean(),
  trending: z.boolean(),
  newArrival: z.boolean(),
  tags: z.array(z.string()),
  rating: z.number().nullable().optional(),
  reviewCount: z.number().nullable().optional(),
}).transform((product): Doc<"products"> => ({
  ...product,
  _id: product._id as Id<"products">,
  workspaceId: product.workspaceId
    ? (product.workspaceId as Id<"workspaces">)
    : undefined,
  comparePrice: product.comparePrice ?? undefined,
  categoryId: product.categoryId as Id<"categories">,
  rating: product.rating ?? undefined,
  reviewCount: product.reviewCount ?? undefined,
}));

const categoriesResponseSchema = z.array(categorySchema);
const productsResponseSchema = z.object({
  items: z.array(productSchema),
  nextOffset: z.number().nullable(),
});
const productsPageSchema = z.object({
  items: z.array(productSchema),
  nextOffset: z.number().nullable(),
});
const relatedProductsSchema = z.array(productSchema);
const workspaceSchema = z
  .object({
    _id: z.string(),
    name: z.string(),
    slug: z.string(),
    status: z.enum(["pending", "active", "rejected", "suspended", "archived"]),
    isDefault: z.boolean(),
  })
  .nullable()
  .transform((workspace) =>
    workspace
      ? { ...workspace, _id: workspace._id as Id<"workspaces"> }
      : null,
  );

type StorefrontProductsResponse = z.output<typeof productsResponseSchema>;
type StorefrontWorkspace = z.infer<typeof workspaceSchema>;
type ProductQueryArgs = Omit<FunctionArgs<typeof api.products.list>, "paginationOpts">;

async function fetchStorefront<S extends z.ZodTypeAny>(
  path: string,
  schema: S,
): Promise<z.output<S>> {
  const response = await fetch(path, {
    headers: { Accept: "application/json" },
  });
  if (!response.ok) {
    throw new Error(`Storefront request failed with status ${response.status}`);
  }
  const payload: unknown = await response.json();
  return schema.parse(payload);
}

function categoriesPath(workspaceSlug?: string) {
  const params = new URLSearchParams();
  if (workspaceSlug) params.set("workspaceSlug", workspaceSlug);
  return `/api/storefront/categories?${params}`;
}

function productsPath(
  args: ProductQueryArgs,
  limit: number,
  offset: number,
) {
  const params = new URLSearchParams();
  for (const [key, value] of Object.entries(args)) {
    if (value !== undefined) params.set(key, String(value));
  }
  params.set("limit", String(limit));
  params.set("offset", String(offset));
  return `/api/storefront/products?${params}`;
}

export function useStorefrontCategories(workspaceSlug?: string) {
  const cached = useReactQuery({
    queryKey: ["storefront", "categories", workspaceSlug ?? "default"],
    queryFn: () =>
      fetchStorefront(categoriesPath(workspaceSlug), categoriesResponseSchema),
    retry: false,
    staleTime: 30_000,
  });
  const fallback = useConvexQuery(
    api.categories.list,
    cached.isError
      ? workspaceSlug
        ? { workspaceSlug }
        : {}
      : "skip",
  );

  return {
    data: cached.isSuccess ? cached.data : fallback,
    isLoading: cached.isPending || (cached.isError && fallback === undefined),
  };
}

export function useStorefrontWorkspace(workspaceSlug?: string) {
  const cached = useReactQuery({
    queryKey: ["storefront", "workspace", workspaceSlug ?? "default"],
    queryFn: () =>
      fetchStorefront(
        `/api/storefront/workspace/${encodeURIComponent(workspaceSlug ?? "")}`,
        workspaceSchema,
      ),
    enabled: Boolean(workspaceSlug),
    retry: false,
    staleTime: 30_000,
  });
  const fallback = useConvexQuery(
    api.workspaces.getBySlug,
    workspaceSlug && cached.isError ? { slug: workspaceSlug } : "skip",
  );

  return {
    workspace: workspaceSlug
      ? cached.isSuccess
        ? cached.data
        : fallback
      : null,
    isLoading: Boolean(
      workspaceSlug &&
        (cached.isPending || (cached.isError && fallback === undefined)),
    ),
  };
}

export function useStorefrontProduct(slug: string, workspaceSlug?: string) {
  const params = new URLSearchParams();
  if (workspaceSlug) params.set("workspaceSlug", workspaceSlug);
  const cached = useReactQuery({
    queryKey: ["storefront", "product", workspaceSlug ?? "default", slug],
    queryFn: () =>
      fetchStorefront(
        `/api/storefront/products/${encodeURIComponent(slug)}?${params}`,
        productSchema.nullable(),
      ),
    enabled: Boolean(slug),
    retry: false,
    staleTime: 30_000,
  });
  const fallback = useConvexQuery(
    api.products.getBySlug,
    cached.isError ? { slug, ...(workspaceSlug ? { workspaceSlug } : {}) } : "skip",
  );

  return {
    product: cached.isSuccess ? cached.data : fallback,
    isLoading: cached.isPending || (cached.isError && fallback === undefined),
  };
}

export function useStorefrontRelatedProducts(
  categoryId: Id<"categories"> | undefined,
  excludeId: Id<"products"> | undefined,
  workspaceSlug?: string,
) {
  const params = new URLSearchParams();
  if (workspaceSlug) params.set("workspaceSlug", workspaceSlug);
  if (categoryId) params.set("categoryId", categoryId);
  if (excludeId) params.set("excludeId", excludeId);
  const enabled = Boolean(categoryId && excludeId);
  const cached = useReactQuery({
    queryKey: [
      "storefront",
      "related",
      workspaceSlug ?? "default",
      categoryId,
      excludeId,
    ],
    queryFn: () =>
      fetchStorefront(
        `/api/storefront/related?${params}`,
        relatedProductsSchema,
      ),
    enabled,
    retry: false,
    staleTime: 30_000,
  });
  const fallback = useConvexQuery(
    api.products.getRelated,
    categoryId && excludeId && cached.isError
      ? {
          categoryId,
          excludeId,
          ...(workspaceSlug ? { workspaceSlug } : {}),
        }
      : "skip",
  );

  return {
    products: cached.isSuccess ? cached.data : fallback,
    isLoading:
      enabled && (cached.isPending || (cached.isError && fallback === undefined)),
  };
}

export function useStorefrontPaginatedProducts(args: ProductQueryArgs) {
  const cached = useInfiniteQuery({
    queryKey: ["storefront", "products", args],
    queryFn: ({ pageParam }) =>
      fetchStorefront(
        productsPath(args, 12, pageParam),
        productsPageSchema,
      ),
    initialPageParam: 0,
    getNextPageParam: (page) => page.nextOffset ?? undefined,
    retry: false,
    staleTime: 30_000,
  });
  const fallback = usePaginatedQuery(
    api.products.list,
    cached.isError ? args : "skip",
    { initialNumItems: 12 },
  );

  return {
    results: cached.isSuccess
      ? cached.data.pages.flatMap((page) => page.items)
      : fallback.results,
    status: cached.isError
      ? fallback.status
      : cached.isPending
        ? "LoadingFirstPage"
        : cached.isFetchingNextPage
          ? "LoadingMore"
          : cached.hasNextPage
            ? "CanLoadMore"
            : "Exhausted",
    loadMore: (count: number) => {
      if (cached.isError) {
        fallback.loadMore(count);
        return;
      }
      void cached.fetchNextPage();
    },
  };
}

export function useStorefrontFeaturedProducts(workspaceSlug?: string) {
  return useStorefrontTopProducts(
    "featured",
    workspaceSlug,
    api.products.getFeatured,
  );
}

export function useStorefrontTrendingProducts(workspaceSlug?: string) {
  return useStorefrontTopProducts(
    "trending",
    workspaceSlug,
    api.products.getTrending,
  );
}

export function useStorefrontNewArrivals(workspaceSlug?: string) {
  return useStorefrontTopProducts(
    "newArrival",
    workspaceSlug,
    api.products.getNewArrivals,
  );
}

function useStorefrontTopProducts(
  kind: "featured" | "trending" | "newArrival",
  workspaceSlug: string | undefined,
  fallbackQuery:
    | typeof api.products.getFeatured
    | typeof api.products.getTrending
    | typeof api.products.getNewArrivals,
) {
  const args = workspaceSlug ? { workspaceSlug } : {};
  const params = new URLSearchParams({ [kind]: "true", limit: "8", offset: "0" });
  if (workspaceSlug) params.set("workspaceSlug", workspaceSlug);
  const cached = useReactQuery({
    queryKey: ["storefront", "top-products", kind, workspaceSlug ?? "default"],
    queryFn: () =>
      fetchStorefront(
        `/api/storefront/products?${params}`,
        productsResponseSchema,
      ),
    retry: false,
    staleTime: 30_000,
  });
  const fallback = useConvexQuery(
    fallbackQuery,
    cached.isError ? args : "skip",
  );

  return {
    products: cached.isSuccess ? cached.data.items : fallback,
    isLoading: cached.isPending || (cached.isError && fallback === undefined),
  };
}

export function useStorefrontSearchProducts(
  search: string,
  workspaceSlug?: string,
) {
  const args = { query: search, ...(workspaceSlug ? { workspaceSlug } : {}) };
  const params = new URLSearchParams({
    search,
    limit: "20",
    offset: "0",
  });
  if (workspaceSlug) params.set("workspaceSlug", workspaceSlug);
  const enabled = Boolean(search.trim());
  const cached = useReactQuery({
    queryKey: ["storefront", "search", workspaceSlug ?? "default", search],
    queryFn: () =>
      fetchStorefront(
        `/api/storefront/products?${params}`,
        productsResponseSchema,
      ),
    enabled,
    retry: false,
    staleTime: 30_000,
  });
  const fallback = useConvexQuery(
    api.reviews.searchProducts,
    enabled && cached.isError ? args : "skip",
  );

  return {
    products: cached.isSuccess ? cached.data.items : fallback,
    isLoading: enabled && (cached.isPending || (cached.isError && fallback === undefined)),
  };
}

export type CachedProduct = Doc<"products">;
export type CachedCategory = Doc<"categories">;
export type CachedWorkspace = StorefrontWorkspace;
