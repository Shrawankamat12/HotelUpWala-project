import ApiError from '../utils/ApiError.js';

/**
 * validate({ body, query, params }) - Zod schemas. Parsed (and unknown-key-stripped) values are placed on
 * req.valid.{body,query,params}. Controllers must read from req.valid, never from raw req.body/query.
 * (Express 5 makes req.query read-only, hence the separate property.)
 */
export const validate = (schemas) => (req, _res, next) => {
  try {
    req.valid = req.valid || {};
    for (const part of ['params', 'query', 'body']) {
      if (!schemas[part]) continue;
      const result = schemas[part].safeParse(req[part] ?? {});
      if (!result.success) {
        return next(ApiError.badRequest('Validation failed', 'VALIDATION_ERROR',
          result.error.issues.map((i) => ({ in: part, path: i.path.join('.'), message: i.message }))));
      }
      req.valid[part] = result.data;
    }
    next();
  } catch (e) { next(e); }
};
