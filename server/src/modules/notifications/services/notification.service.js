import { Notification, User } from '../../../models/index.js';
import { emitToUser, emitToAdmins } from '../../../sockets/index.js';
import { sendMail } from '../../../services/emailService.js';
import logger from '../../../config/logger.js';

/** Persist an in-app notification, push it over Socket.IO and (optionally) email it. Never throws. */
export async function notify(userId, { type, title, message, data, email }) {
  try {
    const n = await Notification.create({ userId, type, title, message, data });
    emitToUser(String(userId), 'notification', { id: n._id, type, title, message, data, createdAt: n.createdAt });
    if (email) {
      const user = await User.findById(userId).select('email name').lean();
      if (user) { const tpl = email(user); await sendMail({ to: user.email, ...tpl }); }
    }
    return n;
  } catch (e) { logger.error('notify failed', e.message); return null; }
}
export async function notifyVendorOwner(vendor, payload) { return notify(vendor.userId, payload); }
export async function notifyAdmins(payload) {
  try {
    const admins = await User.find({ role: 'admin', status: 'active' }).select('_id').lean();
    await Notification.insertMany(admins.map((a) => ({ userId: a._id, ...payload })));
    emitToAdmins('notification', payload);
  } catch (e) { logger.error('notifyAdmins failed', e.message); }
}
