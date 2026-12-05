import { describe, expect, it } from "vitest";
import { returnToPath } from "./customerUtils.js";

describe("returnToPath", () => {
  it("preserves the protected route query and hash", () => {
    expect(
      returnToPath({
        pathname: "/checkout",
        search: "?hotelId=hotel-1&roomId=room-1&checkIn=2026-12-10&checkOut=2026-12-12",
        hash: "#guest",
      }),
    ).toBe(
      "/checkout?hotelId=hotel-1&roomId=room-1&checkIn=2026-12-10&checkOut=2026-12-12#guest",
    );
  });

  it("falls back to the account page when no protected route exists", () => {
    expect(returnToPath(undefined)).toBe("/account");
  });
});
