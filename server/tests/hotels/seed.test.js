import { describe, it, expect, beforeAll, afterAll } from "vitest";
import { spawnSync } from "node:child_process";
import {
  startApp,
  stopApp,
  api,
  bearer,
  M,
  resetCaches,
} from "../helpers/index.js";
import { runSeed } from "../../src/seeds/index.js";

beforeAll(async () => {
  await startApp();
  resetCaches();
});
afterAll(stopApp);

describe("Seed data from the static site (development/demo only)", () => {
  it("seeds 8 cities, 8 categories, 6 vendors, 13 hotels, rooms, inventory, reviews, coupons; only config-approved hotels are public", async () => {
    const s = await runSeed({ password: "Seed@Test123" });
    expect(s.masterData).toMatchObject({
      cities: 8,
      categories: 8,
      coupons: 3,
      faqs: 7,
    });
    expect(s.demo).toMatchObject({ vendors: 6, hotels: 13, newRooms: 39 });
    expect(await M.Hotel.countDocuments({ seed: true })).toBe(13);
    expect(await M.Room.countDocuments({})).toBe(39);
    expect(await M.RoomInventory.countDocuments({})).toBe(39 * 61); // 60 demo days (inclusive of today)
    expect(await M.Review.countDocuments({ seed: true })).toBe(52);
    const hotel1 = await M.Hotel.findOne({
      hotelName: "The Imperial Heritage",
    });
    expect(hotel1).toMatchObject({
      city: "Delhi",
      starRating: 5,
      averageRating: 9.2,
      totalReviews: 2410,
      approvalStatus: "approved",
    });
    const rooms = await M.Room.find({ hotelId: hotel1._id }).sort({
      basePrice: 1,
    });
    expect(rooms.map((r) => r.roomName)).toEqual([
      "Standard Room",
      "Deluxe Room",
      "Executive Suite",
    ]);
    expect(rooms[0]).toMatchObject({ basePrice: 11600, compareAtPrice: 14500 }); // original ₹14,500 less 20%
    const pending = await M.Hotel.findOne({
      hotelName: "Garden City Budget Inn",
    });
    expect(pending.approvalStatus).toBe("pending");
    // original vendor <-> hotel relationship preserved
    const v1 = await M.Vendor.findOne({
      businessName: "Heritage Hospitality Pvt Ltd",
    });
    expect(await M.Hotel.countDocuments({ vendorId: v1._id })).toBe(3);
    // public view: 12 visible, the pending one hidden
    const all = await api().get("/api/v1/hotels?limit=50");
    expect(all.body.meta.total).toBe(12);
    expect(
      all.body.data.find((h) => h.hotelName === "Garden City Budget Inn"),
    ).toBeUndefined();
    // fixes the static-site defects: no category tile leads to an empty page
    const cats = (await api().get("/api/v1/public/categories")).body.data;
    expect(cats.length).toBe(8);
    for (const c of cats) expect(c.hotels, c.name).toBeGreaterThan(0);
    expect((await api().get("/api/v1/hotels?city=goa")).body.meta.total).toBe(
      2,
    );
    expect(
      (await api().get("/api/v1/hotels?city=Chandigarh")).body.meta.total,
    ).toBe(0); // unknown city is empty, not "all hotels"
    const withDates = await api().get(
      `/api/v1/hotels?city=jaipur&checkIn=${new Date(Date.now() + 5 * 864e5).toISOString().slice(0, 10)}&checkOut=${new Date(Date.now() + 7 * 864e5).toISOString().slice(0, 10)}`,
    );
    expect(withDates.body.meta.total).toBe(2);
    // demo accounts can sign in (development only) and carry real roles
    const login = await api()
      .post("/api/v1/admin/auth/login")
      .send({
        identifier: "admin@demo.hotelupwala.test",
        password: "Seed@Test123",
      });
    expect(login.status).toBe(200);
    expect(
      (
        await api()
          .get("/api/v1/admin/dashboard")
          .set(bearer(login.body.data.accessToken))
      ).body.data,
    ).toMatchObject({
      totalVendors: 6,
      approvedVendors: 6,
      totalHotels: 13,
      pendingHotelApprovals: 1,
      activeProperties: 12,
    });
    expect(
      (
        await api()
          .post("/api/v1/auth/login")
          .send({
            identifier: "customer@demo.hotelupwala.test",
            password: "Seed@Test123",
          })
      ).status,
    ).toBe(200);
    expect(
      (
        await api()
          .post("/api/v1/vendor/auth/login")
          .send({
            identifier: "vendor1@demo.hotelupwala.test",
            password: "c",
          })
      ).status,
    ).toBe(200);
  });
  it("is idempotent (second run creates nothing new)", async () => {
    const s = await runSeed({ password: "Seed@Test123" });
    expect(s.demo).toMatchObject({
      newRooms: 0,
      newInventoryRows: 0,
      newReviews: 0,
    });
    expect(await M.Hotel.countDocuments({})).toBe(13);
    expect(await M.User.countDocuments({})).toBe(1 + 1 + 6 + 6); // admin, customer, 6 vendors, 6 reviewers
  });
  it("--all-pending seeds nothing publicly visible", async () => {
    await M.Hotel.deleteMany({});
    await M.Vendor.deleteMany({});
    await M.Room.deleteMany({});
    await M.RoomInventory.deleteMany({});
    await M.Review.deleteMany({});
    await M.User.deleteMany({});
    await runSeed({ allPending: true, password: "Seed@Test123" });
    expect((await api().get("/api/v1/hotels")).body.meta.total).toBe(0);
    expect(await M.Hotel.countDocuments({ approvalStatus: "pending" })).toBe(
      13,
    );
    expect(await M.Vendor.countDocuments({ approvalStatus: "pending" })).toBe(
      6,
    );
  });
  it("refuses to run when NODE_ENV=production (no demo accounts in production)", () => {
    const env = {
      ...process.env,
      NODE_ENV: "production",
      JWT_ACCESS_SECRET: "a".repeat(48),
      JWT_REFRESH_SECRET: "b".repeat(48),
      COOKIE_SECRET: "c".repeat(48),
      ENCRYPTION_KEY: "d".repeat(64),
      PAYMENT_PROVIDER: "razorpay",
      SMS_PROVIDER: "msg91",
    };
    const r = spawnSync("node", ["src/seeds/index.js"], {
      env,
      encoding: "utf8",
      cwd: process.cwd(),
    });
    expect(r.status).not.toBe(0);
    expect(r.stdout + r.stderr).toMatch(/Refusing to seed demo data/);
  });
  it("production boot refuses mock payments and console OTPs", () => {
    const base = {
      ...process.env,
      NODE_ENV: "production",
      JWT_ACCESS_SECRET: "a".repeat(48),
      JWT_REFRESH_SECRET: "b".repeat(48),
      COOKIE_SECRET: "c".repeat(48),
      ENCRYPTION_KEY: "d".repeat(64),
    };
    const mock = spawnSync("node", ["-e", "import('./src/config/env.js')"], {
      env: { ...base, PAYMENT_PROVIDER: "mock", SMS_PROVIDER: "msg91" },
      encoding: "utf8",
    });
    expect(mock.status).not.toBe(0);
    expect(mock.stderr).toMatch(
      /PAYMENT_PROVIDER=mock is not allowed in production/,
    );
    const sms = spawnSync("node", ["-e", "import('./src/config/env.js')"], {
      env: { ...base, PAYMENT_PROVIDER: "razorpay", SMS_PROVIDER: "console" },
      encoding: "utf8",
    });
    expect(sms.status).not.toBe(0);
    expect(sms.stderr).toMatch(
      /SMS_PROVIDER=console is not allowed in production/,
    );
    const nosecret = spawnSync(
      "node",
      ["-e", "import('./src/config/env.js')"],
      {
        env: {
          ...process.env,
          NODE_ENV: "production",
          JWT_ACCESS_SECRET: "",
          JWT_REFRESH_SECRET: "",
          COOKIE_SECRET: "",
        },
        encoding: "utf8",
      },
    );
    expect(nosecret.status).not.toBe(0);
    expect(nosecret.stderr).toMatch(/must be set/);
  });
});
