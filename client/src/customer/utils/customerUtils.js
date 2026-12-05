
export const valueOf = (item) => item?.id || item?._id || "";

export const returnToPath = (location) =>
  location?.pathname
    ? `${location.pathname}${location.search || ""}${location.hash || ""}`
    : "/account";

export const listOf = (response) =>
  Array.isArray(response) ? response : response?.data || [];

export const bookingPath = (booking) => `/bookings/${valueOf(booking)}`;

export const bookingIdFrom = (booking) => valueOf(booking);

export const emptyAddress = {
  label: "",
  line1: "",
  line2: "",
  city: "",
  state: "",
  postalCode: "",
  country: "India",
  isDefault: false,
};
