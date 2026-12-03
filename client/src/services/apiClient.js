import axios from 'axios';
import { API_BASE_URL } from '../utils/constants.js';

const tokens = { customer: null, vendor: null, admin: null };
const refreshPromises = { customer: null, vendor: null, admin: null };
const sessionExpiredHandlers = { customer: null, vendor: null, admin: null };

export function setAccessToken(audience, token) {
  tokens[audience] = token || null;
}

export function getAccessToken(audience) {
  return tokens[audience] || null;
}

export function setSessionExpiredHandler(audience, fn) {
  sessionExpiredHandlers[audience] = fn;
}

const REFRESH_ENDPOINTS = {
  customer: '/auth/refresh',
  vendor: '/vendor/auth/refresh',
  admin: '/admin/auth/refresh',
};

export function inferAudience(url = '') {
  if (url.startsWith('/admin') || url.includes('/admin/')) return 'admin';
  if (url.startsWith('/vendor') || url.includes('/vendor/')) return 'vendor';
  return 'customer';
}

function refreshSession(audience) {
  if (!refreshPromises[audience]) {
    refreshPromises[audience] = axios
      .post(`${API_BASE_URL}${REFRESH_ENDPOINTS[audience]}`, {}, { withCredentials: true })
      .then((res) => {
        const data = res.data?.data;
        tokens[audience] = data?.accessToken || null;
        return data;
      })
      .catch((refreshErr) => {
        tokens[audience] = null;
        sessionExpiredHandlers[audience]?.(refreshErr);
        throw refreshErr;
      })
      .finally(() => {
        refreshPromises[audience] = null;
      });
  }
  return refreshPromises[audience];
}

function setBearerToken(config, token) {
  config.headers = config.headers || {};
  if (typeof config.headers.set === 'function') {
    config.headers.set('Authorization', `Bearer ${token}`);
  } else {
    config.headers.Authorization = `Bearer ${token}`;
  }
}

function attachInterceptors(instance, fixedAudience = null) {
  instance.interceptors.request.use((config) => {
    const aud = fixedAudience || config._audience || inferAudience(config.url || '');
    config._audience = aud;
    const token = tokens[aud];
    if (token) setBearerToken(config, token);
    return config;
  });

  instance.interceptors.response.use(
    (res) => res,
    async (error) => {
      const original = error.config;
      const status = error.response?.status;
      const aud = original?._audience || fixedAudience || 'customer';
      const url = original?.url || '';
      const isAuthEndpoint =
        url.includes('/refresh') ||
        url.includes('/login') ||
        url.includes('/register') ||
        url.includes('/reset-password');

      if (status === 401 && original && !original._retry && !isAuthEndpoint) {
        original._retry = true;
        try {
          const data = await refreshSession(aud);
          const freshToken = data?.accessToken;
          if (freshToken) {
            setBearerToken(original, freshToken);
            return instance(original);
          }
        } catch (refreshErr) {
          return Promise.reject(refreshErr);
        }
      }

      return Promise.reject(error);
    }
  );
  return instance;
}

export const api = attachInterceptors(
  axios.create({
    baseURL: API_BASE_URL,
    withCredentials: true,
    timeout: 25000,
  })
);

export const customerApi = attachInterceptors(
  axios.create({ baseURL: API_BASE_URL, withCredentials: true, timeout: 25000 }),
  'customer'
);

export const vendorApi = attachInterceptors(
  axios.create({ baseURL: API_BASE_URL, withCredentials: true, timeout: 25000 }),
  'vendor'
);

export const adminApi = attachInterceptors(
  axios.create({ baseURL: API_BASE_URL, withCredentials: true, timeout: 25000 }),
  'admin'
);

export function apiFor(audience) {
  if (audience === 'vendor') return vendorApi;
  if (audience === 'admin') return adminApi;
  return customerApi;
}

export async function refreshAudienceSession(audience) {
  return refreshSession(audience);
}
