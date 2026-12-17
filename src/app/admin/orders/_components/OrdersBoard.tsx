"use client";

import { useCallback, useEffect, useMemo, useState } from "react";
import { useRouter } from "next/navigation";
import {
  FULFILMENT_STATUSES,
  STATUS_LABELS,
  type DashboardOrder,
  type FulfilmentStatus,
} from "@/lib/orders";

type Filter = FulfilmentStatus | "all";

export function OrdersBoard() {
  const router = useRouter();
  const [orders, setOrders] = useState<DashboardOrder[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [filter, setFilter] = useState<Filter>("all");
  const [saving, setSaving] = useState<string | null>(null);

  // Refreshing bumps this, which re-runs the effect below. One fetch path for
  // both the first load and the Refresh button, and state is only ever set
  // inside a promise callback — never synchronously in the effect body, which
  // would cascade renders. The cancelled flag stops a slow response landing
  // on an unmounted board.
  const [reloadToken, setReloadToken] = useState(0);
  const reload = useCallback(() => setReloadToken((n) => n + 1), []);

  useEffect(() => {
    let cancelled = false;
    fetch("/api/admin/orders", { cache: "no-store" })
      .then((response) =>
        response.json().then((data: { orders?: DashboardOrder[]; error?: string }) => ({
          ok: response.ok,
          data,
        })),
      )
      .then(({ ok, data }) => {
        if (cancelled) return;
        setOrders(data.orders ?? []);
        setError(ok ? "" : (data.error ?? "Could not load orders."));
      })
      .catch(() => {
        if (!cancelled) setError("Could not reach the server.");
      })
      .finally(() => {
        if (!cancelled) setLoading(false);
      });
    return () => {
      cancelled = true;
    };
  }, [reloadToken]);

  async function setStatus(id: string, status: FulfilmentStatus) {
    setSaving(id);
    // Optimistic: the board updates immediately and rolls back if Stripe
    // refuses, so marking a job in production doesn't wait on a round trip.
    const previous = orders;
    setOrders((cur) => cur.map((o) => (o.id === id ? { ...o, status } : o)));
    try {
      const response = await fetch("/api/admin/orders", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ id, status }),
      });
      if (!response.ok) {
        setOrders(previous);
        const data = (await response.json().catch(() => ({}))) as {
          error?: string;
        };
        setError(data.error ?? "Could not save that change.");
      }
    } catch {
      setOrders(previous);
      setError("Could not reach the server.");
    } finally {
      setSaving(null);
    }
  }

  const counts = useMemo(() => {
    const tally: Record<Filter, number> = {
      all: orders.length,
      new: 0,
      in_production: 0,
      done: 0,
    };
    for (const order of orders) tally[order.status] += 1;
    return tally;
  }, [orders]);

  const visible = useMemo(
    () => (filter === "all" ? orders : orders.filter((o) => o.status === filter)),
    [orders, filter],
  );

  return (
    <div className="admin">
      <header className="admin__head">
        <div>
          <h1>Orders</h1>
          <p className="admin__sub">
            Paid orders, newest first. Straight from Stripe — this is the same
            record the payment lives on.
          </p>
        </div>
        <div className="admin__actions">
          <button type="button" className="btn btn--ghost" onClick={reload}>
            Refresh
          </button>
          <button
            type="button"
            className="btn btn--ghost"
            onClick={async () => {
              await fetch("/api/admin/login", { method: "DELETE" });
              router.push("/admin/login");
              router.refresh();
            }}
          >
            Sign out
          </button>
        </div>
      </header>

      <div className="admin__filters">
        {(["all", ...FULFILMENT_STATUSES] as Filter[]).map((value) => (
          <button
            key={value}
            type="button"
            className={`admin__filter${filter === value ? " is-active" : ""}`}
            aria-pressed={filter === value}
            onClick={() => setFilter(value)}
          >
            {value === "all" ? "All" : STATUS_LABELS[value]}
            <span className="admin__count">{counts[value]}</span>
          </button>
        ))}
      </div>

      {error ? (
        <p className="quote-form__status" data-state="error">
          {error}
        </p>
      ) : null}

      {loading ? (
        <p className="admin__empty">Loading orders…</p>
      ) : visible.length === 0 ? (
        <div className="admin__empty">
          {orders.length === 0 ? (
            <>
              <p>
                <strong>No orders yet.</strong>
              </p>
              <p>
                Every paid order will appear here automatically — there is
                nothing to set up. Artwork still arrives by email for now.
              </p>
            </>
          ) : (
            <p>Nothing in {STATUS_LABELS[filter as FulfilmentStatus]}.</p>
          )}
        </div>
      ) : (
        <ul className="admin__list">
          {visible.map((order) => (
            <li key={order.id} className={`admin__order is-${order.status}`}>
              <div className="admin__order-main">
                <div className="admin__order-top">
                  <h2>{order.service}</h2>
                  <span className="admin__total">{order.total}</span>
                </div>

                <dl className="admin__facts">
                  {order.option ? (
                    <>
                      <dt>Option</dt>
                      <dd>{order.option}</dd>
                    </>
                  ) : null}
                  {order.quantity ? (
                    <>
                      <dt>Quantity</dt>
                      <dd>{order.quantity}</dd>
                    </>
                  ) : null}
                  {order.sizes ? (
                    <>
                      <dt>Sizes</dt>
                      <dd>{order.sizes}</dd>
                    </>
                  ) : null}
                  <dt>Customer</dt>
                  <dd>
                    {order.customerName || "—"}
                    {order.customerEmail ? (
                      <>
                        {" · "}
                        <a href={`mailto:${order.customerEmail}`}>
                          {order.customerEmail}
                        </a>
                      </>
                    ) : null}
                    {order.customerPhone ? (
                      <>
                        {" · "}
                        <a href={`tel:${order.customerPhone}`}>
                          {order.customerPhone}
                        </a>
                      </>
                    ) : null}
                  </dd>
                  <dt>Placed</dt>
                  <dd>
                    {order.placedAt
                      ? new Date(order.placedAt).toLocaleString("en-US", {
                          dateStyle: "medium",
                          timeStyle: "short",
                        })
                      : "—"}
                  </dd>
                </dl>

                {order.notes ? (
                  <p className="admin__notes">{order.notes}</p>
                ) : null}
              </div>

              <div className="admin__order-side">
                <span className={`admin__badge is-${order.status}`}>
                  {STATUS_LABELS[order.status]}
                </span>
                <div className="admin__status-buttons">
                  {FULFILMENT_STATUSES.filter((s) => s !== order.status).map(
                    (status) => (
                      <button
                        key={status}
                        type="button"
                        className="btn btn--ghost"
                        disabled={saving === order.id}
                        onClick={() => void setStatus(order.id, status)}
                      >
                        {STATUS_LABELS[status]}
                      </button>
                    ),
                  )}
                </div>
                <a
                  className="admin__stripe"
                  href={`https://dashboard.stripe.com/payments?query=${encodeURIComponent(order.id)}`}
                  target="_blank"
                  rel="noreferrer"
                >
                  Open in Stripe →
                </a>
              </div>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}
