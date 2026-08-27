/**
 * Standardized Pagination
 *
 * Provides consistent pagination across all API endpoints.
 * Supports cursor-based and offset-based pagination.
 *
 * Usage:
 *   import { paginate, PaginationParams } from "@/lib/pagination";
 *   const result = await paginate(prisma.station, { page: 1, limit: 20 });
 */

export interface PaginationParams {
  page?: number;
  limit?: number;
  cursor?: string;
  sortBy?: string;
  sortOrder?: "asc" | "desc";
}

export interface PaginationResult<T> {
  data: T[];
  pagination: {
    page: number;
    limit: number;
    total: number;
    totalPages: number;
    hasNext: boolean;
    hasPrev: boolean;
    nextCursor?: string;
    prevCursor?: string;
  };
  meta: {
    timestamp: string;
    requestId?: string;
  };
}

export interface CursorPaginationParams {
  cursor?: string;
  limit?: number;
  sortBy?: string;
  sortOrder?: "asc" | "desc";
}

export interface CursorPaginationResult<T> {
  data: T[];
  pagination: {
    nextCursor?: string;
    prevCursor?: string;
    hasNext: boolean;
    hasPrev: boolean;
    limit: number;
  };
  meta: {
    timestamp: string;
    requestId?: string;
  };
}

/**
 * Offset-based pagination
 */
export async function paginate<T>(
  findManyFn: (args: {
    skip: number;
    take: number;
    orderBy?: Record<string, "asc" | "desc">;
  }) => Promise<T[]>,
  countFn: () => Promise<number>,
  params: PaginationParams = {}
): Promise<PaginationResult<T>> {
  const page = Math.max(1, params.page || 1);
  const limit = Math.min(100, Math.max(1, params.limit || 20));
  const skip = (page - 1) * limit;

  // Build order by
  const orderBy = params.sortBy
    ? { [params.sortBy]: params.sortOrder || "desc" }
    : undefined;

  // Execute queries in parallel
  const [data, total] = await Promise.all([
    findManyFn({ skip, take: limit, orderBy }),
    countFn(),
  ]);

  const totalPages = Math.ceil(total / limit);

  return {
    data,
    pagination: {
      page,
      limit,
      total,
      totalPages,
      hasNext: page < totalPages,
      hasPrev: page > 1,
      nextCursor: data.length === limit ? btoa(String(page + 1)) : undefined,
      prevCursor: page > 1 ? btoa(String(page - 1)) : undefined,
    },
    meta: {
      timestamp: new Date().toISOString(),
    },
  };
}

/**
 * Cursor-based pagination
 */
export async function paginateCursor<T extends { id: string }>(
  findManyFn: (args: {
    cursor?: { id: string };
    take: number;
    skip?: number;
    orderBy?: Record<string, "asc" | "desc">;
  }) => Promise<T[]>,
  params: CursorPaginationParams = {}
): Promise<CursorPaginationResult<T>> {
  const limit = Math.min(100, Math.max(1, params.limit || 20));

  // Build order by
  const orderBy = params.sortBy
    ? { [params.sortBy]: params.sortOrder || "desc" }
    : { createdAt: "desc" as const };

  // Decode cursor
  let cursor: { id: string } | undefined;
  let skip = 0;
  if (params.cursor) {
    try {
      const decoded = atob(params.cursor);
      cursor = { id: decoded };
      skip = 1; // Skip the cursor item
    } catch {
      // Invalid cursor, ignore
    }
  }

  // Fetch one extra to determine if there's a next page
  const data = await findManyFn({
    cursor,
    take: limit + 1,
    skip,
    orderBy: orderBy as Record<string, "asc" | "desc">,
  });

  const hasNext = data.length > limit;
  const items = hasNext ? data.slice(0, limit) : data;

  return {
    data: items,
    pagination: {
      nextCursor: hasNext && items.length > 0 ? btoa(String(items[items.length - 1].id)) : undefined,
      prevCursor: params.cursor,
      hasNext,
      hasPrev: !!params.cursor,
      limit,
    },
    meta: {
      timestamp: new Date().toISOString(),
    },
  };
}

/**
 * Parse pagination params from request URL
 */
export function parsePaginationParams(
  searchParams: URLSearchParams
): PaginationParams {
  return {
    page: parseInt(searchParams.get("page") || "1"),
    limit: parseInt(searchParams.get("limit") || "20"),
    cursor: searchParams.get("cursor") || undefined,
    sortBy: searchParams.get("sortBy") || undefined,
    sortOrder: (searchParams.get("sortOrder") as "asc" | "desc") || "desc",
  };
}

/**
 * Parse cursor pagination params from request URL
 */
export function parseCursorPaginationParams(
  searchParams: URLSearchParams
): CursorPaginationParams {
  return {
    cursor: searchParams.get("cursor") || undefined,
    limit: parseInt(searchParams.get("limit") || "20"),
    sortBy: searchParams.get("sortBy") || undefined,
    sortOrder: (searchParams.get("sortOrder") as "asc" | "desc") || "desc",
  };
}

/**
 * Create pagination links (HATEOAS)
 */
export function createPaginationLinks(
  baseUrl: string,
  pagination: PaginationResult<unknown>["pagination"]
): Record<string, string> {
  const links: Record<string, string> = {};

  if (pagination.hasNext) {
    links.next = `${baseUrl}?page=${pagination.page + 1}&limit=${pagination.limit}`;
  }

  if (pagination.hasPrev) {
    links.prev = `${baseUrl}?page=${pagination.page - 1}&limit=${pagination.limit}`;
  }

  links.first = `${baseUrl}?page=1&limit=${pagination.limit}`;
  links.last = `${baseUrl}?page=${pagination.totalPages}&limit=${pagination.limit}`;

  return links;
}

/**
 * Validate pagination params
 */
export function validatePaginationParams(
  params: PaginationParams
): { valid: boolean; errors: string[] } {
  const errors: string[] = [];

  if (params.page && params.page < 1) {
    errors.push("Page must be >= 1");
  }

  if (params.limit && (params.limit < 1 || params.limit > 100)) {
    errors.push("Limit must be between 1 and 100");
  }

  if (params.sortOrder && !["asc", "desc"].includes(params.sortOrder)) {
    errors.push("Sort order must be 'asc' or 'desc'");
  }

  return {
    valid: errors.length === 0,
    errors,
  };
}

/**
 * Create paginated response
 */
export function createPaginatedResponse<T>(
  result: PaginationResult<T>,
  requestId?: string
): {
  success: boolean;
  data: T[];
  pagination: PaginationResult<T>["pagination"];
  meta: PaginationResult<T>["meta"];
} {
  return {
    success: true,
    data: result.data,
    pagination: result.pagination,
    meta: {
      ...result.meta,
      requestId,
    },
  };
}

/**
 * Create cursor paginated response
 */
export function createCursorPaginatedResponse<T>(
  result: CursorPaginationResult<T>,
  requestId?: string
): {
  success: boolean;
  data: T[];
  pagination: CursorPaginationResult<T>["pagination"];
  meta: CursorPaginationResult<T>["meta"];
} {
  return {
    success: true,
    data: result.data,
    pagination: result.pagination,
    meta: {
      ...result.meta,
      requestId,
    },
  };
}

// ============================================================
// EXPORT
// ============================================================

export default {
  paginate,
  paginateCursor,
  parsePaginationParams,
  parseCursorPaginationParams,
  createPaginationLinks,
  validatePaginationParams,
  createPaginatedResponse,
  createCursorPaginatedResponse,
};
