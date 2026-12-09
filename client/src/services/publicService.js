import { api } from './apiClient.js';

export const publicApi = {
  home: () => api.get('/public/home').then((r) => r.data.data),
  cities: () => api.get('/public/cities').then((r) => r.data.data),
  categories: () => api.get('/public/categories').then((r) => r.data.data),
  amenities: () => api.get('/public/amenities').then((r) => r.data.data),
  offers: () => api.get('/public/offers').then((r) => r.data.data),
  faqs: () => api.get('/public/faqs').then((r) => r.data.data),
  banners: (placement) =>
    api.get('/public/banners', { params: placement ? { placement } : {} }).then((r) => r.data.data),
  cms: (slug) => api.get(`/public/cms/${slug}`).then((r) => r.data.data),
  contact: (payload) => api.post('/contact', payload).then((r) => r.data.data),
  newsletter: (email) => api.post('/public/newsletter', { email }).then((r) => r.data.data),
  searchHotels: (params) => api.get('/hotels', { params }).then((r) => r.data),
  hotelDetails: (idOrSlug, params) =>
    api.get(`/hotels/${idOrSlug}`, { params }).then((r) => r.data.data),
  hotelReviews: (idOrSlug, params) =>
    api.get(`/hotels/${idOrSlug}/reviews`, { params }).then((r) => r.data),
  roomAvailability: (idOrSlug, roomId, params) =>
    api.get(`/hotels/${idOrSlug}/rooms/${roomId}/availability`, { params }).then((r) => r.data.data),
  bookingQuote: (payload) =>
    api.post('/public/booking-quote', payload).then((r) => r.data.data),
  roomCalendar: (idOrSlug, roomId, month) =>
    api.get(`/hotels/${idOrSlug}/rooms/${roomId}/calendar`, { params: { month } }).then((r) => r.data.data),
};
