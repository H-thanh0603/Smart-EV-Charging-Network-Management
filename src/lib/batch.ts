/**
 * Batch Operations
 *
 * Provides bulk operations for admin endpoints.
 * Supports batch update, delete, and status changes.
 *
 * Usage:
 *   import { batchUpdate, batchDelete, BatchResult } from "@/lib/batch";
 *   const result = await batchUpdate(ids, { status: "ACTIVE" });
 */

export interface BatchParams {
  ids: string[];
  action: string;
  data?: Record<string, unknown>;
}

export interface BatchResult<T = unknown> {
  success: boolean;
  total: number;
  succeeded: number;
  failed: number;
  errors: BatchError[];
  data?: T[];
}

export interface BatchError {
  id: string;
  error: string;
  code?: string;
}

export interface BatchValidateResult {
  valid: boolean;
  errors: string[];
}

/**
 * Validate batch params
 */
export function validateBatchParams(
  params: BatchParams,
  maxBatchSize: number = 100
): BatchValidateResult {
  const errors: string[] = [];

  if (!params.ids || !Array.isArray(params.ids)) {
    errors.push("ids must be an array");
  } else if (params.ids.length === 0) {
    errors.push("ids cannot be empty");
  } else if (params.ids.length > maxBatchSize) {
    errors.push(`ids cannot exceed ${maxBatchSize} items`);
  }

  if (!params.action) {
    errors.push("action is required");
  }

  // Check for duplicate IDs
  if (params.ids) {
    const uniqueIds = new Set(params.ids);
    if (uniqueIds.size !== params.ids.length) {
      errors.push("ids must be unique");
    }
  }

  return {
    valid: errors.length === 0,
    errors,
  };
}

/**
 * Batch update operation
 */
export async function batchUpdate<T extends { id: string }>(
  findUnique: (id: string) => Promise<T | null>,
  update: (id: string, data: Record<string, unknown>) => Promise<T>,
  ids: string[],
  data: Record<string, unknown>
): Promise<BatchResult<T>> {
  const errors: BatchError[] = [];
  const results: T[] = [];

  for (const id of ids) {
    try {
      // Check if exists
      const existing = await findUnique(id);
      if (!existing) {
        errors.push({ id, error: "Not found", code: "NOT_FOUND" });
        continue;
      }

      // Update
      const result = await update(id, data);
      results.push(result);
    } catch (error) {
      errors.push({
        id,
        error: error instanceof Error ? error.message : "Unknown error",
        code: "UPDATE_FAILED",
      });
    }
  }

  return {
    success: errors.length === 0,
    total: ids.length,
    succeeded: results.length,
    failed: errors.length,
    errors,
    data: results,
  };
}

/**
 * Batch delete operation
 */
export async function batchDelete<T extends { id: string }>(
  findUnique: (id: string) => Promise<T | null>,
  remove: (id: string) => Promise<void>,
  ids: string[]
): Promise<BatchResult> {
  const errors: BatchError[] = [];
  let succeeded = 0;

  for (const id of ids) {
    try {
      // Check if exists
      const existing = await findUnique(id);
      if (!existing) {
        errors.push({ id, error: "Not found", code: "NOT_FOUND" });
        continue;
      }

      // Delete
      await remove(id);
      succeeded++;
    } catch (error) {
      errors.push({
        id,
        error: error instanceof Error ? error.message : "Unknown error",
        code: "DELETE_FAILED",
      });
    }
  }

  return {
    success: errors.length === 0,
    total: ids.length,
    succeeded,
    failed: errors.length,
    errors,
  };
}

/**
 * Batch status update
 */
export async function batchStatusUpdate<T extends { id: string; status?: string }>(
  findUnique: (id: string) => Promise<T | null>,
  update: (id: string, data: Record<string, unknown>) => Promise<T>,
  ids: string[],
  status: string
): Promise<BatchResult<T>> {
  return batchUpdate(findUnique, update, ids, { status });
}

/**
 * Batch soft delete
 */
export async function batchSoftDelete<T extends { id: string; isDeleted?: boolean }>(
  findUnique: (id: string) => Promise<T | null>,
  update: (id: string, data: Record<string, unknown>) => Promise<T>,
  ids: string[]
): Promise<BatchResult<T>> {
  return batchUpdate(findUnique, update, ids, { isDeleted: true, deletedAt: new Date() });
}

/**
 * Batch hard delete (with transaction)
 */
export async function batchHardDelete<T extends { id: string }>(
  findMany: (ids: string[]) => Promise<T[]>,
  deleteMany: (ids: string[]) => Promise<void>,
  ids: string[]
): Promise<BatchResult> {
  try {
    // Check which exist
    const existing = await findMany(ids);
    const existingIds = new Set(existing.map((item) => item.id));
    const notFound = ids.filter((id) => !existingIds.has(id));

    // Delete existing ones
    if (existingIds.size > 0) {
      await deleteMany(Array.from(existingIds));
    }

    return {
      success: notFound.length === 0,
      total: ids.length,
      succeeded: existingIds.size,
      failed: notFound.length,
      errors: notFound.map((id) => ({
        id,
        error: "Not found",
        code: "NOT_FOUND",
      })),
    };
  } catch (error) {
    return {
      success: false,
      total: ids.length,
      succeeded: 0,
      failed: ids.length,
      errors: ids.map((id) => ({
        id,
        error: error instanceof Error ? error.message : "Unknown error",
        code: "BATCH_DELETE_FAILED",
      })),
    };
  }
}

/**
 * Create batch response
 */
export function createBatchResponse<T>(
  result: BatchResult<T>,
  requestId?: string
): {
  success: boolean;
  batch: {
    total: number;
    succeeded: number;
    failed: number;
    errors: BatchError[];
  };
  data?: T[];
  meta: {
    timestamp: string;
    requestId?: string;
  };
} {
  return {
    success: result.success,
    batch: {
      total: result.total,
      succeeded: result.succeeded,
      failed: result.failed,
      errors: result.errors,
    },
    data: result.data,
    meta: {
      timestamp: new Date().toISOString(),
      requestId,
    },
  };
}

/**
 * Parse batch params from request body
 */
export function parseBatchParams(body: unknown): BatchParams | null {
  if (!body || typeof body !== "object") return null;

  const { ids, action, data } = body as Record<string, unknown>;

  if (!ids || !Array.isArray(ids) || !action) return null;

  return {
    ids: ids as string[],
    action: action as string,
    data: data as Record<string, unknown> | undefined,
  };
}

// ============================================================
// BATCH ENDPOINTS TEMPLATE
// ============================================================

/**
 * Example batch endpoint handler
 *
 * POST /api/admin/stations/batch
 * Body: { ids: ["id1", "id2"], action: "activate" }
 */
export async function handleBatchRequest(
  params: BatchParams,
  handlers: Record<string, (ids: string[], data?: Record<string, unknown>) => Promise<BatchResult>>
): Promise<{
  status: number;
  body: unknown;
}> {
  // Validate
  const validation = validateBatchParams(params);
  if (!validation.valid) {
    return {
      status: 400,
      body: {
        success: false,
        error: "Invalid batch parameters",
        details: validation.errors,
      },
    };
  }

  // Get handler
  const handler = handlers[params.action];
  if (!handler) {
    return {
      status: 400,
      body: {
        success: false,
        error: `Unknown action: ${params.action}`,
        availableActions: Object.keys(handlers),
      },
    };
  }

  // Execute
  const result = await handler(params.ids, params.data);

  return {
    status: result.success ? 200 : 207, // 207 Multi-Status
    body: createBatchResponse(result),
  };
}

// ============================================================
// COMMON BATCH ACTIONS
// ============================================================

export const BATCH_ACTIONS = {
  ACTIVATE: "activate",
  DEACTIVATE: "deactivate",
  DELETE: "delete",
  SOFT_DELETE: "soft_delete",
  RESTORE: "restore",
  APPROVE: "approve",
  REJECT: "reject",
  SUSPEND: "suspend",
} as const;

// ============================================================
// EXPORT
// ============================================================

export default {
  validateBatchParams,
  batchUpdate,
  batchDelete,
  batchStatusUpdate,
  batchSoftDelete,
  batchHardDelete,
  createBatchResponse,
  parseBatchParams,
  handleBatchRequest,
  BATCH_ACTIONS,
};
