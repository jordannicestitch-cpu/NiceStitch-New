// Turning a Stripe Checkout Session into something a shop can work from.
//
// Stripe is the order record — there is no second database. Everything the
// dashboard shows is either on the session itself (who paid, how much, when)
// or in the metadata the checkout route attached (what they actually ordered).
// Keeping one source of truth means the dashboard can never disagree with the
// payment, which is the failure mode a mirrored orders table invites.

import { findProduct, formatMoney } from "./catalog";

/** Where an order has got to in the shop. Stored in Stripe metadata. */
export const FULFILMENT_STATUSES = ["new", "in_production", "done"] as const;
export type FulfilmentStatus = (typeof FULFILMENT_STATUSES)[number];

export const STATUS_LABELS: Record<FulfilmentStatus, string> = {
  new: "New",
  in_production: "In production",
  done: "Done",
};

export const DEFAULT_STATUS: FulfilmentStatus = "new";

export function isFulfilmentStatus(value: unknown): value is FulfilmentStatus {
  return (
    typeof value === "string" &&
    (FULFILMENT_STATUSES as readonly string[]).includes(value)
  );
}

/** Only the parts of a Stripe session this module reads. */
export type SessionLike = {
  readonly id: string;
  readonly created?: number | null;
  readonly amount_total?: number | null;
  readonly currency?: string | null;
  readonly payment_status?: string | null;
  readonly customer_details?: {
    readonly email?: string | null;
    readonly name?: string | null;
    readonly phone?: string | null;
  } | null;
  readonly metadata?: Record<string, string> | null;
};

export type DashboardOrder = {
  readonly id: string;
  readonly placedAt: string;
  readonly customerName: string;
  readonly customerEmail: string;
  readonly customerPhone: string;
  readonly total: string;
  readonly service: string;
  readonly option: string;
  readonly quantity: string;
  readonly sizes: string;
  readonly notes: string;
  readonly status: FulfilmentStatus;
};

function text(value: string | null | undefined): string {
  return typeof value === "string" ? value.trim() : "";
}

export function toDashboardOrder(session: SessionLike): DashboardOrder {
  const meta = session.metadata ?? {};
  const product = findProduct(text(meta.productId));

  const rawStatus = text(meta.fulfilmentStatus);
  const status: FulfilmentStatus = isFulfilmentStatus(rawStatus)
    ? rawStatus
    : DEFAULT_STATUS;

  return {
    id: session.id,
    // Stripe timestamps are seconds, not milliseconds — multiplying is the
    // difference between "today" and "January 1970".
    placedAt:
      typeof session.created === "number"
        ? new Date(session.created * 1000).toISOString()
        : "",
    customerName: text(session.customer_details?.name),
    customerEmail: text(session.customer_details?.email),
    customerPhone: text(session.customer_details?.phone),
    total:
      typeof session.amount_total === "number"
        ? formatMoney(session.amount_total)
        : "",
    // Fall back to the raw id so an order for a product since renamed still
    // says something useful rather than going blank.
    service: product?.name ?? text(meta.productId),
    option: text(meta.option),
    quantity: text(meta.quantity),
    sizes: text(meta.sizes),
    notes: text(meta.notes),
    status,
  };
}

/** Paid orders only, newest first. */
export function toDashboardOrders(
  sessions: readonly SessionLike[],
): DashboardOrder[] {
  return sessions
    .filter((s) => s.payment_status === "paid")
    .map(toDashboardOrder)
    .sort((a, b) => b.placedAt.localeCompare(a.placedAt));
}
