export function hotelFrom(result) {
  const response = result?.data && !Array.isArray(result.data) ? result.data : result;
  return response?.hotel || response || {};
}
