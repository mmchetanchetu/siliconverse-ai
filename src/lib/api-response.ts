/**
 * SiliconVerse AI — Standardized API Response Helpers
 * Ensures consistent response shapes across all endpoints.
 */

import { NextResponse } from 'next/server';
import {
  HTTP_OK,
  HTTP_CREATED,
  HTTP_BAD_REQUEST,
  HTTP_UNAUTHORIZED,
  HTTP_FORBIDDEN,
  HTTP_NOT_FOUND,
  HTTP_TOO_MANY_REQUESTS,
  HTTP_INTERNAL_SERVER_ERROR,
  ERR_UNAUTHORIZED,
  ERR_FORBIDDEN,
  ERR_NOT_FOUND,
  ERR_VALIDATION,
  ERR_RATE_LIMITED,
  ERR_AI_ERROR,
  ERR_STT_ERROR,
  ERR_INTERNAL,
} from './constants';

export interface ApiError {
  code: string;
  message: string;
}

export interface ApiResponse<T = unknown> {
  success: boolean;
  data?: T;
  error?: ApiError;
  meta?: {
    cursor?: string | null;
    hasNextPage?: boolean;
    count?: number;
  };
}

/**
 * Create a successful response
 */
export function ok<T>(data: T, meta?: ApiResponse<T>['meta']): NextResponse<ApiResponse<T>> {
  return NextResponse.json<ApiResponse<T>>(
    { success: true, data, ...(meta ? { meta } : {}) },
    { status: HTTP_OK }
  );
}

/**
 * Create a created response
 */
export function created<T>(data: T): NextResponse<ApiResponse<T>> {
  return NextResponse.json<ApiResponse<T>>({ success: true, data }, { status: HTTP_CREATED });
}

/**
 * Create an error response
 */
export function error(
  code: string,
  message: string,
  status: number = HTTP_INTERNAL_SERVER_ERROR
): NextResponse<ApiResponse<null>> {
  return NextResponse.json<ApiResponse<null>>(
    { success: false, error: { code, message } },
    { status }
  );
}

/**
 * Convenience wrappers for common status codes
 */
export const badRequest = (message: string) =>
  error(ERR_VALIDATION, message, HTTP_BAD_REQUEST);

export const unauthorized = (message: string = 'Unauthorized') =>
  error(ERR_UNAUTHORIZED, message, HTTP_UNAUTHORIZED);

export const forbidden = (message: string = 'Forbidden') =>
  error(ERR_FORBIDDEN, message, HTTP_FORBIDDEN);

export const notFound = (message: string = 'Not found') =>
  error(ERR_NOT_FOUND, message, HTTP_NOT_FOUND);

export const rateLimited = (message: string = 'Too many requests') =>
  error(ERR_RATE_LIMITED, message, HTTP_TOO_MANY_REQUESTS);

export const aiError = (message: string) =>
  error(ERR_AI_ERROR, message, HTTP_INTERNAL_SERVER_ERROR);

export const sttError = (message: string) =>
  error(ERR_STT_ERROR, message, HTTP_INTERNAL_SERVER_ERROR);

export const internalError = (message: string = 'Internal server error') =>
  error(ERR_INTERNAL, message, HTTP_INTERNAL_SERVER_ERROR);

/**
 * Paginated response helper
 */
export function paginated<T>(
  items: T[],
  totalCount: number,
  cursor: string | null,
  hasNextPage: boolean
): NextResponse<ApiResponse<T[]>> {
  return ok(
    items,
    {
      cursor,
      hasNextPage,
      count: items.length,
    }
  );
}
