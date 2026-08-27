/**
 * Request ID Tracking
 *
 * Adds unique request IDs to all requests for debugging and tracing.
 * Uses crypto.randomUUID() for unique IDs.
 *
 * Usage in middleware:
 *   import { requestIdMiddleware, getRequestId } from "@/lib/request-id";
 *   export function middleware(req: NextRequest) {
 *     return requestIdMiddleware(req);
 *   }
 *
 * Usage in API routes:
 *   const requestId = getRequestId(req);
 */

import { NextRequest, NextResponse } from "next/server";

const REQUEST_ID_HEADER = "X-Request-ID";
const REQUEST_ID_PROP = "x-request-id";

export interface RequestIdContext {
  requestId: string;
  startTime: number;
}

// WeakMap to store request context
const requestContext = new WeakMap<NextRequest, RequestIdContext>();

/**
 * Generate a unique request ID
 */
export function generateRequestId(): string {
  return crypto.randomUUID();
}

/**
 * Get request ID from request
 */
export function getRequestId(req: NextRequest): string {
  const context = requestContext.get(req);
  return context?.requestId || req.headers.get(REQUEST_ID_HEADER) || "unknown";
}

/**
 * Get request context
 */
export function getRequestContext(req: NextRequest): RequestIdContext | undefined {
  return requestContext.get(req);
}

/**
 * Get request duration
 */
export function getRequestDuration(req: NextRequest): number {
  const context = requestContext.get(req);
  if (!context) return 0;
  return Date.now() - context.startTime;
}

/**
 * Request ID middleware
 */
export function requestIdMiddleware(req: NextRequest): NextResponse {
  // Use existing request ID or generate new one
  const requestId = req.headers.get(REQUEST_ID_HEADER) || generateRequestId();
  const startTime = Date.now();

  // Store context
  requestContext.set(req, { requestId, startTime });

  // Create response
  const response = NextResponse.next();

  // Add request ID to response headers
  response.headers.set(REQUEST_ID_HEADER, requestId);

  return response;
}

/**
 * Create request ID context for testing
 */
export function createRequestContext(requestId?: string): RequestIdContext {
  return {
    requestId: requestId || generateRequestId(),
    startTime: Date.now(),
  };
}

/**
 * Request ID logger middleware
 */
export function requestIdLogger(req: NextRequest): void {
  const context = requestContext.get(req);
  if (context) {
    console.log(
      `[${context.requestId}] ${req.method} ${req.nextUrl.pathname} - ${Date.now() - context.startTime}ms`
    );
  }
}

// ============================================================
// RESPONSE HEADERS
// ============================================================

/**
 * Add request ID to response
 */
export function addRequestIdToResponse(
  response: NextResponse,
  requestId: string
): NextResponse {
  response.headers.set(REQUEST_ID_HEADER, requestId);
  return response;
}

/**
 * Add timing headers
 */
export function addTimingHeaders(
  response: NextResponse,
  startTime: number
): NextResponse {
  const duration = Date.now() - startTime;
  response.headers.set("X-Request-Duration", `${duration}ms`);
  response.headers.set("X-Response-Time", new Date().toISOString());
  return response;
}

// ============================================================
// EXPORT
// ============================================================

export default {
  generateRequestId,
  getRequestId,
  getRequestContext,
  getRequestDuration,
  requestIdMiddleware,
  createRequestContext,
  requestIdLogger,
  addRequestIdToResponse,
  addTimingHeaders,
  REQUEST_ID_HEADER,
};
