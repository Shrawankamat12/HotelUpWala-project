import { customerApi } from './apiClient.js';

export const customerService = {
  getProfile: () => customerApi.get('/customer/profile').then((r) => r.data.data),
  updateProfile: (payload) => customerApi.patch('/customer/profile', payload).then((r) => r.data.data),
  uploadProfileImage: (file, onUploadProgress) => {
    const fd = new FormData();
    fd.append('image', file);
    return customerApi
      .post('/customer/profile/image', fd, {
        headers: { 'Content-Type': 'multipart/form-data' },
        onUploadProgress,
      })
      .then((r) => r.data.data);
  },
  listAddresses: () => customerApi.get('/customer/addresses').then((r) => r.data.data),
  addAddress: (payload) => customerApi.post('/customer/addresses', payload).then((r) => r.data.data),
  updateAddress: (id, payload) =>
    customerApi.patch(`/customer/addresses/${id}`, payload).then((r) => r.data.data),
  deleteAddress: (id) => customerApi.delete(`/customer/addresses/${id}`).then((r) => r.data.data),

  wishlist: (params) => customerApi.get('/customer/wishlist', { params }).then((r) => r.data),
  wishlistIds: () => customerApi.get('/customer/wishlist/ids').then((r) => r.data.data),
  addWishlist: (hotelId) => customerApi.post(`/customer/wishlist/${hotelId}`).then((r) => r.data.data),
  removeWishlist: (hotelId) => customerApi.delete(`/customer/wishlist/${hotelId}`).then((r) => r.data.data),

  createReview: (payload) => customerApi.post('/customer/reviews', payload).then((r) => r.data.data),
  myReviews: () => customerApi.get('/customer/reviews').then((r) => r.data.data),
  eligibleBookings: () => customerApi.get('/customer/reviews/eligible-bookings').then((r) => r.data.data),
};
