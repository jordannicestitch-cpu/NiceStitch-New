import { NextResponse } from "next/server";
import { getStripe, stripeConfigured, stripeKeyState } from "@/lib/stripe";
import {
  isFulfilmentStatus,
  toDashboardOrders,
  type SessionLike,
} from "@/lib/orders";

export const maxDuration = 30;

/** Orders come straight from Stripe — there is no second store to fall out of sync. */
export async function GET() {
  if (!stripeConfigured()) {
    return NextResponse.json(
      {
        error: `Stripe isn't connected — the key is ${stripeKeyState()}. Orders will appear here once it's fixed.`,
        orders: [],
      },
      { status: 503 },
    );
  }

  try {
    const sessions = await getStripe().checkout.sessions.list({ limit: 100 });
    return NextResponse.json({
      orders: toDashboardOrders(sessions.data as unknown as SessionLike[]),
    });
  } catch (error) {
    console.error("Failed to list Stripe checkout sessions", error);
    return NextResponse.json(
      { error: "Could not reach Stripe.", orders: [] },
      { status: 502 },
    );
  }
}

/** Move an order along. The status lives in the session's Stripe metadata. */
export async function POST(request: Request) {
  if (!stripeConfigured()) {
    return NextResponse.json({ error: "Stripe isn't connected." }, { status: 503 });
  }

  let id = "";
  let status = "";
  try {
    const body = (await request.json()) as { id?: unknown; status?: unknown };
    id = typeof body.id === "string" ? body.id : "";
    status = typeof body.status === "string" ? body.status : "";
  } catch {
    return NextResponse.json({ error: "Could not read the request." }, { status: 400 });
  }

  if (!id.startsWith("cs_")) {
    return NextResponse.json({ error: "Unknown order." }, { status: 400 });
  }
  if (!isFulfilmentStatus(status)) {
    return NextResponse.json({ error: "Unknown status." }, { status: 400 });
  }

  try {
    await getStripe().checkout.sessions.update(id, {
      metadata: { fulfilmentStatus: status },
    });
    return NextResponse.json({ ok: true, id, status });
  } catch (error) {
    console.error("Failed to update order status", error);
    return NextResponse.json({ error: "Could not save that." }, { status: 502 });
  }
}
