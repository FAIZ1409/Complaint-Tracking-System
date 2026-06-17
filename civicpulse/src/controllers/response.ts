import { Response } from 'express';
import { ApiResponse, PaginationMeta } from '../types';

// ─── Success responses ───────────────────────────────────────────────────────

export const sendSuccess = <T>(
  res: Response,
  data: T,
  message = 'Success',
  statusCode = 200,
  meta?: PaginationMeta,
): void => {
  const response: ApiResponse<T> = { success: true, message, data };
  if (meta) response.meta = meta;
  res.status(statusCode).json(response);
};

export const sendCreated = <T>(res: Response, data: T, message = 'Created successfully'): void => {
  sendSuccess(res, data, message, 201);
};

// ─── Error responses ─────────────────────────────────────────────────────────

export const sendError = (
  res: Response,
  message: string,
  statusCode = 500,
  error?: string,
): void => {
  const response: ApiResponse = { success: false, message, error };
  res.status(statusCode).json(response);
};

export const sendNotFound = (res: Response, resource = 'Resource'): void => {
  sendError(res, `${resource} not found`, 404);
};

export const sendUnauthorized = (res: Response, message = 'Unauthorized'): void => {
  sendError(res, message, 401);
};

export const sendForbidden = (res: Response, message = 'Forbidden'): void => {
  sendError(res, message, 403);
};

export const sendBadRequest = (res: Response, message: string): void => {
  sendError(res, message, 400);
};

// ─── Pagination helper ───────────────────────────────────────────────────────

export const buildPaginationMeta = (
  total: number,
  page: number,
  limit: number,
): PaginationMeta => {
  const totalPages = Math.ceil(total / limit);
  return {
    page,
    limit,
    total,
    totalPages,
    hasNext: page < totalPages,
    hasPrev: page > 1,
  };
};

// ─── Complaint ID generator ──────────────────────────────────────────────────

export const generateComplaintId = (sequenceNum: number): string => {
  const year = new Date().getFullYear();
  const padded = String(sequenceNum).padStart(4, '0');
  return `CP-${year}-${padded}`;
};