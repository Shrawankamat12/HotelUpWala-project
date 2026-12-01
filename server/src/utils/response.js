export const ok = (res, data = null, meta = undefined, status = 200) => res.status(status).json({ success: true, data, ...(meta ? { meta } : {}) });
export const created = (res, data = null, meta) => ok(res, data, meta, 201);
export const noContent = (res) => res.status(204).end();
export const paginated = (res, items, { page, limit, total }) =>
  ok(res, items, { page, limit, total, totalPages: Math.max(1, Math.ceil(total / limit)) });
