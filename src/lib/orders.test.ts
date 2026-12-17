import { describe, expect, it } from "vitest";
import {
  DEFAULT_STATUS,
  isFulfilmentStatus,
  toDashboardOrder,
  toDashboardOrders,
  type SessionLike,
} from "./orders";

const base: SessionLike = {
  id: "cs_test_1",
  created: 1_796_000_000,
  amount_total: 4000,
  currency: "usd",
  payment_status: "paid",
  customer_details: {
    name: "Dana Ruiz",
    email: "dana@example.com",
    phone: "+13105551234",
  },
  metadata: {
    productId: "digitizing",
    quantity: "1",
    option: "",
    notes: "Left chest, 3.5 inches",
    sizes: "",
  },
};

describe("mapping a Stripe session to an order", () => {
  it("pulls the customer across", () => {
    const o = toDashboardOrder(base);
    expect(o.customerName).toBe("Dana Ruiz");
    expect(o.customerEmail).toBe("dana@example.com");
    expect(o.customerPhone).toBe("+13105551234");
  });

  it("formats the total as money", () => {
    expect(toDashboardOrder(base).total).toBe("$40.00");
  });

  it("reads the Stripe timestamp as seconds, not milliseconds", () => {
    const o = toDashboardOrder(base);
    expect(o.placedAt.startsWith("2026-")).toBe(true);
  });

  it("resolves the product id to its catalog name", () => {
    expect(toDashboardOrder(base).service).toBe("Embroidery digitizing");
  });

  it("falls back to the raw id for a product no longer in the catalog", () => {
    const o = toDashboardOrder({
      ...base,
      metadata: { ...base.metadata, productId: "retired_service" },
    });
    expect(o.service).toBe("retired_service");
  });

  it("defaults to new when no status has been set", () => {
    expect(toDashboardOrder(base).status).toBe(DEFAULT_STATUS);
  });

  it("reads a status the shop has set", () => {
    const o = toDashboardOrder({
      ...base,
      metadata: { ...base.metadata, fulfilmentStatus: "in_production" },
    });
    expect(o.status).toBe("in_production");
  });

  it("ignores a status value it doesn't recognise", () => {
    const o = toDashboardOrder({
      ...base,
      metadata: { ...base.metadata, fulfilmentStatus: "on_fire" },
    });
    expect(o.status).toBe(DEFAULT_STATUS);
  });

  it("survives a session with nothing but an id", () => {
    const o = toDashboardOrder({ id: "cs_bare" });
    expect(o.id).toBe("cs_bare");
    expect(o.customerEmail).toBe("");
    expect(o.total).toBe("");
    expect(o.status).toBe(DEFAULT_STATUS);
  });
});

describe("the order list", () => {
  it("leaves out sessions that were never paid", () => {
    const unpaid: SessionLike = { ...base, id: "cs_unpaid", payment_status: "unpaid" };
    const orders = toDashboardOrders([base, unpaid]);
    expect(orders.map((o) => o.id)).toEqual(["cs_test_1"]);
  });

  it("puts the newest order first", () => {
    const older: SessionLike = { ...base, id: "cs_old", created: 1_700_000_000 };
    const newer: SessionLike = { ...base, id: "cs_new", created: 1_796_500_000 };
    expect(toDashboardOrders([older, newer]).map((o) => o.id)).toEqual([
      "cs_new",
      "cs_old",
    ]);
  });

  it("is empty for no sessions", () => {
    expect(toDashboardOrders([])).toEqual([]);
  });
});

describe("status validation", () => {
  it("accepts the three real statuses", () => {
    expect(isFulfilmentStatus("new")).toBe(true);
    expect(isFulfilmentStatus("in_production")).toBe(true);
    expect(isFulfilmentStatus("done")).toBe(true);
  });

  it("rejects anything else", () => {
    for (const v of ["", "NEW", "shipped", null, undefined, 3]) {
      expect(isFulfilmentStatus(v)).toBe(false);
    }
  });
});
