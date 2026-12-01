import { z } from "zod";
import * as c from "../../../validators/common.js";

export const registerCustomer = z.object({
  name: c.name,
  email: c.email,
  mobile: c.mobile,
  password: c.password,
  acceptTerms: z.literal(true, {
    error: "You must accept the terms and conditions",
  }),
});
export const registerVendor = z.object({
  name: c.name,
  email: c.email,
  mobile: c.mobile,
  password: c.password,
  businessName: z.string().trim().min(2).max(150),
  ownerName: z.string().trim().min(2).max(100).optional(),
  businessEmail: c.email.optional(),
  businessMobile: c.mobile.optional(),
  businessAddress: z
    .object({
      line1: z.string().trim().max(200).optional(),
      city: z.string().trim().max(80).optional(),
      state: z.string().trim().max(80).optional(),
      postalCode: z.string().trim().max(10).optional(),
    })
    .optional(),
  acceptTerms: z.literal(true, {
    error: "You must accept the terms and conditions",
  }),
});
export const login = z.object({
  identifier: z.string().trim().min(3).max(254),
  password: z.string().min(1).max(200),
});
export const verifyOtp = z.object({
  identifier: z.string().trim().min(3).max(254),
  channel: z.enum(["email", "mobile"]),
  otp: z.string().regex(/^\d{6}$/, "OTP must be 6 digits"),
});
export const resendOtp = z.object({
  identifier: z.string().trim().min(3).max(254),
  channel: z.enum(["email", "mobile"]),
});
export const forgotPassword = z.object({ email: c.email });
export const resetPassword = z.object({
  token: z.string().min(32).max(200),
  password: c.password,
});
export const changePassword = z.object({
  currentPassword: z.string().min(1).max(200),
  newPassword: c.password,
});
export const updateProfile = z
  .object({
    name: c.name.optional(),
    email: c.email.optional(),
    mobile: c.mobile.optional(),
    address: c.address.partial().optional(),
  })
  .strict();
export const addressBody = c.address;
