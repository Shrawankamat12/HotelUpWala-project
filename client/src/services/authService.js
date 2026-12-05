import { apiFor } from './apiClient.js';

const prefixOf = (audience) =>
  audience === 'vendor' ? '/vendor/auth' : audience === 'admin' ? '/admin/auth' : '/auth';

export const authApi = {
  verificationOptions: (audience) =>
    apiFor(audience).get(`${prefixOf(audience)}/verification-options`).then((r) => r.data.data),
  register: (audience, payload) =>
    apiFor(audience).post(`${prefixOf(audience)}/register`, payload).then((r) => r.data.data),
  verifyOtp: (audience, payload) =>
    apiFor(audience).post(`${prefixOf(audience)}/verify-otp`, payload).then((r) => r.data.data),
  resendOtp: (audience, payload) =>
    apiFor(audience).post(`${prefixOf(audience)}/resend-otp`, payload).then((r) => r.data.data),
  login: (audience, payload) =>
    apiFor(audience).post(`${prefixOf(audience)}/login`, payload).then((r) => r.data.data),
  logout: (audience) =>
    apiFor(audience).post(`${prefixOf(audience)}/logout`).then((r) => r.data.data),
  logoutAll: (audience) =>
    apiFor(audience).post(`${prefixOf(audience)}/logout-all`).then((r) => r.data.data),
  forgotPassword: (audience, payload) =>
    apiFor(audience).post(`${prefixOf(audience)}/forgot-password`, payload).then((r) => r.data.data),
  resetPassword: (audience, payload) =>
    apiFor(audience).post(`${prefixOf(audience)}/reset-password`, payload).then((r) => r.data.data),
  changePassword: (audience, payload) =>
    apiFor(audience).post(`${prefixOf(audience)}/change-password`, payload).then((r) => r.data.data),
  me: (audience) =>
    apiFor(audience).get(`${prefixOf(audience)}/me`).then((r) => r.data.data),
};
