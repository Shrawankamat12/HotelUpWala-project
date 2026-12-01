import { z } from "zod";
import * as c from "../../../validators/common.js";

const page = c.pageQuery;
export const customerList = page
  .extend({
    q: c.searchText.optional(),
    status: z.enum(["active", "blocked", "suspended"]).optional(),
  })
  .strict();
export const adminBookingList = page
  .extend({
    status: z
      .enum([
        "payment_pending",
        "pending",
        "confirmed",
        "cancelled",
        "completed",
        "failed",
        "refund_pending",
        "refunded",
        "expired",
      ])
      .optional(),
    paymentStatus: z
      .enum([
        "unpaid",
        "pending",
        "paid",
        "failed",
        "refunded",
        "partially_refunded",
      ])
      .optional(),
    vendorId: c.objectId.optional(),
    hotelId: c.objectId.optional(),
    customerId: c.objectId.optional(),
    from: c.dateOnly.optional(),
    to: c.dateOnly.optional(),
    q: c.searchText.optional(),
    cancellationRequests: c.boolish.optional(),
  })
  .strict();
export const adminCancelBody = z
  .object({
    reason: z.string().trim().min(5).max(300),
    refundPercent: z.number().min(0).max(100).optional(),
    fullRefund: z.boolean().optional(),
  })
  .strict();
export const decideBody = z
  .object({
    approve: z.boolean(),
    refundPercent: z.number().min(0).max(100).default(100),
    note: z.string().trim().max(300).optional(),
  })
  .strict();
export const manualRefundBody = z
  .object({
    amount: z.number().positive().max(10_000_000),
    reason: z.string().trim().min(5).max(300),
  })
  .strict();
export const paymentList = page
  .extend({
    status: z
      .enum(["created", "authorized", "captured", "failed", "refunded"])
      .optional(),
    bookingId: c.objectId.optional(),
  })
  .strict();
export const refundList = page
  .extend({
    status: z.enum(["pending", "processing", "processed", "failed"]).optional(),
  })
  .strict();
export const payoutListQ = page
  .extend({
    status: z
      .enum([
        "requested",
        "approved",
        "rejected",
        "paid",
        "failed",
        "cancelled",
      ])
      .optional(),
    vendorId: c.objectId.optional(),
  })
  .strict();
export const payoutApproveBody = z
  .object({ adminNote: z.string().trim().max(300).optional() })
  .strict()
  .default({});
export const payoutRejectBody = z
  .object({ reason: z.string().trim().min(5).max(300) })
  .strict();
export const payoutPaidBody = z
  .object({
    paymentReference: z.string().trim().min(4).max(60),
    paymentMode: z
      .enum(["bank_transfer", "upi", "cheque", "other"])
      .default("bank_transfer"),
    adminNote: z.string().trim().max(300).optional(),
  })
  .strict();
export const reportParams = z.object({
  type: z.enum(["bookings", "revenue", "commission", "refunds", "payouts"]),
});
export const reportQuery = z
  .object({
    from: c.dateOnly.optional(),
    to: c.dateOnly.optional(),
    format: z.enum(["json", "csv"]).default("json"),
  })
  .strict();
export const customerBlockBody = z
  .object({ reason: z.string().trim().min(5).max(300) })
  .strict();
