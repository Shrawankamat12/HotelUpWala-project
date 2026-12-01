import mongoose from 'mongoose';
import { ZodError } from 'zod';
import ApiError from '../utils/ApiError.js';
import logger from '../config/logger.js';
import env from '../config/env.js';

export const notFound = (req, res, next) => next(ApiError.notFound(`Route not found: ${req.method} ${req.originalUrl.split('?')[0]}`, 'ROUTE_NOT_FOUND'));

export function errorHandler(err, req, res, _next) { // eslint-disable-line no-unused-vars
  let e = err;
  if (e instanceof ZodError) {
    e = ApiError.badRequest('Validation failed', 'VALIDATION_ERROR', e.issues.map((i) => ({ path: i.path.join('.'), message: i.message })));
  } else if (e instanceof mongoose.Error.ValidationError) {
    e = ApiError.badRequest('Validation failed', 'VALIDATION_ERROR', Object.values(e.errors).map((x) => ({ path: x.path, message: x.message })));
  } else if (e instanceof mongoose.Error.CastError) {
    e = ApiError.badRequest(`Invalid value for ${e.path}`, 'INVALID_ID');
  } else if (e?.code === 11000) {
    const field = Object.keys(e.keyPattern || {}).filter((k) => k !== 'deletedAt')[0] || 'field';
    e = ApiError.conflict(`A record with this ${field} already exists`, 'DUPLICATE_KEY', { field });
  } else if (e?.type === 'entity.parse.failed') {
    e = ApiError.badRequest('Malformed JSON body', 'MALFORMED_JSON');
  } else if (e?.type === 'entity.too.large') {
    e = new ApiError(413, 'Request body too large', 'PAYLOAD_TOO_LARGE');
  } else if (e?.name === 'MulterError') {
    e = ApiError.badRequest(e.code === 'LIMIT_FILE_SIZE' ? 'File is too large' : `Upload error: ${e.message}`, 'UPLOAD_ERROR');
  } else if (e?.message === 'Not allowed by CORS') {
    e = ApiError.forbidden('Origin not allowed', 'CORS');
  }

  const status = e.isOperational ? e.status : 500;
  if (status >= 500) logger.error(`${req.method} ${req.originalUrl}`, err);
  res.status(status).json({
    success: false,
    error: {
      code: e.isOperational ? e.code : 'INTERNAL_ERROR',
      // Never leak internals for unexpected errors.
      message: e.isOperational ? e.message : 'Something went wrong. Please try again later.',
      ...(e.details ? { details: e.details } : {}),
      ...(env.isProd || e.isOperational ? {} : { debug: String(err?.message) }),
    },
  });
}
