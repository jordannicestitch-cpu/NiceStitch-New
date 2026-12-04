import { Resend } from "resend";

// Receives artwork from the DTG builder *before* the customer is sent to
// Stripe, because Stripe Checkout cannot accept file uploads.
//
// The shop therefore gets the artwork labelled "awaiting payment", and the
// Stripe webhook later sends a separate "paid" email. The trade-off is that an
// abandoned checkout still produces an artwork email — which is a lead rather
// than a problem, and is far better than a paid order with no artwork.

export const maxDuration = 30;

// Each file is capped so a front+back pair still fits under Vercel's 4.5MB
// request body limit.
const MAX_ARTWORK_BYTES = 2 * 1024 * 1024;
const SIDES = ["front", "back"] as const;

function escapeHtml(value: string): string {
  return value
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&#039;");
}

export async function POST(request: Request) {
  const notifyEmail = process.env.NOTIFY_EMAIL?.trim();
  const fromEmail = process.env.FROM_EMAIL?.trim();
  const resendKey = process.env.RESEND_API_KEY?.trim();

  if (!notifyEmail || !fromEmail || !resendKey) {
    console.error("Artwork upload attempted but email env vars are missing.");
    return Response.json(
      { error: "Artwork upload isn't configured yet." },
      { status: 503 },
    );
  }

  let form: FormData;
  try {
    form = await request.formData();
  } catch {
    return Response.json(
      { error: "Could not read the upload. Check the file size and try again." },
      { status: 400 },
    );
  }

  // Accepts artwork_front / artwork_back, and plain "artwork" for anything
  // still posting the single-file shape.
  const found: { side: string; file: File }[] = [];
  for (const side of SIDES) {
    const entry = form.get(`artwork_${side}`);
    if (entry && typeof entry !== "string") found.push({ side, file: entry });
  }
  const legacy = form.get("artwork");
  if (found.length === 0 && legacy && typeof legacy !== "string") {
    found.push({ side: "front", file: legacy });
  }

  if (found.length === 0) {
    return Response.json({ error: "No artwork was attached." }, { status: 400 });
  }
  for (const { side, file } of found) {
    if (file.size === 0) {
      return Response.json(
        { error: `The ${side} file is empty.` },
        { status: 400 },
      );
    }
    if (file.size > MAX_ARTWORK_BYTES) {
      return Response.json(
        { error: `The ${side} file is over 2MB. Please upload a smaller version.` },
        { status: 413 },
      );
    }
  }

  const details = String(form.get("details") ?? "").slice(0, 1000);
  const quantity = String(form.get("quantity") ?? "").slice(0, 20);

  const html = `
    <h2>Artwork received — awaiting payment</h2>
    <p>A customer uploaded artwork on the DTG page and is being sent to
    checkout. A second email confirms if the payment completes.</p>
    <p><strong>Quantity:</strong> ${escapeHtml(quantity)}</p>
    <p><strong>Details:</strong><br>${escapeHtml(details).replace(/·/g, "<br>·")}</p>
    <p><strong>${found.length}</strong> artwork file${found.length === 1 ? "" : "s"} attached: ${found
      .map((f) => `${escapeHtml(f.side)} (${escapeHtml(f.file.name)})`)
      .join(", ")}.</p>
  `;

  try {
    const attachments = await Promise.all(
      found.map(async ({ side, file }) => ({
        // Prefix the side so the shop can tell the two files apart.
        filename: `${side}-${file.name || "artwork"}`,
        content: Buffer.from(await file.arrayBuffer()),
      })),
    );
    const { error } = await new Resend(resendKey).emails.send({
      from: fromEmail,
      to: notifyEmail,
      subject: `Artwork uploaded (awaiting payment) — ${found
        .map((f) => f.side)
        .join(" + ")}`,
      html,
      attachments,
    });
    if (error) throw error;
  } catch (error) {
    console.error("Failed to email uploaded artwork", error);
    return Response.json(
      { error: "Could not send your artwork. Please try again." },
      { status: 502 },
    );
  }

  return Response.json({ ok: true });
}
