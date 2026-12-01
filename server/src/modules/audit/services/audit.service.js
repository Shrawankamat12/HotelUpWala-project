import { AuditLog } from '../../../models/index.js';
import logger from '../../../config/logger.js';

/** Append an audit record. Never throws (an audit failure must not break the business action), but logs loudly. */
export async function audit(req, { action, entityType, entityId, summary, before, after, meta, actor }) {
  try {
    const user = actor || req?.user;
    await AuditLog.create({
      actorId: user?._id, actorRole: user?.role, action, entityType, entityId, summary, before, after, meta,
      ip: req?.ip, userAgent: req?.get?.('user-agent')?.slice(0, 250),
    });
  } catch (e) { logger.error('AUDIT WRITE FAILED', action, e.message); }
}
