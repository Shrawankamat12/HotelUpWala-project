import { customerApi } from "./apiClient.js";

export const bookingService = {
  quote: (payload) =>
    customerApi.post("/bookings/quote", payload).then((r) => r.data.data),
  validateCoupon: (payload) =>
    customerApi.post("/coupons/validate", payload).then((r) => r.data.data),
  create: (payload, idempotencyKey) =>
    customerApi
      .post("/bookings", payload, {
        headers: idempotencyKey ? { "Idempotency-Key": idempotencyKey } : {},
      })
      .then((r) => r.data.data),
  list: (params) =>
    customerApi.get("/bookings", { params }).then((r) => r.data),
  detail: (id) => customerApi.get(`/bookings/${id}`).then((r) => r.data.data),
  cancellationPreview: (id) =>
    customerApi
      .get(`/bookings/${id}/cancellation-preview`)
      .then((r) => r.data.data),
  cancel: (id, reason) =>
    customerApi
      .post(`/bookings/${id}/cancel`, { reason })
      .then((r) => r.data.data),
  requestCancel: (id, reason) =>
    customerApi
      .post(`/bookings/${id}/cancellation-request`, { reason })
      .then((r) => r.data.data),
  invoice: (id) =>
    customerApi.get(`/bookings/${id}/invoice`).then((r) => r.data.data),

  createPaymentOrder: (bookingId) =>
    customerApi
      .post("/payments/orders", { bookingId })
      .then((r) => r.data.data),
  verifyPayment: (payload) =>
    customerApi.post("/payments/verify", payload).then((r) => r.data.data),
  reportFailure: (payload) =>
    customerApi.post("/payments/failure", payload).then((r) => r.data.data),
  mockCheckout: (payload) =>
    customerApi
      .post("/payments/mock-checkout", payload)
      .then((r) => r.data.data),
};
