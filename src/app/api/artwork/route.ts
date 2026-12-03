import { Resend } from "resend";

// Receives artwork from the DTG builder *before* the customer is sent to
// Stripe, because Stripe Checkout cannot accept file uploads.
//
// The shop therefore gets the artwork labelled "awaiting payment", and the
// Stripe webhook later sends a separate "paid" email. The trade-off is that an
// abandoned checkout still produces an artwork email — which is a lead rather
// than a problem, and is far better than a paid order with no artwork.

export const maxDuration = 30;

const MAX_ARTWORK_BYTES = 4 * 1024 * 1024;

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

  const file = form.get("artwork");
  if (!file || typeof file === "string") {
    return Response.json({ error: "No artwork was attached." }, { status: 400 });
  }
  if (file.size === 0) {
    return Response.json({ error: "That file is empty." }, { status: 400 });
  }
  if (file.size > MAX_ARTWORK_BYTES) {
    return Response.json(
      { error: "That file is over 4MB. Please upload a smaller version." },
      { status: 413 },
    );
  }

  const details = String(form.get("details") ?? "").slice(0, 1000);
  const quantity = String(form.get("quantity") ?? "").slice(0, 20);

  const html = `
    <h2>Artwork received — awaiting payment</h2>
    <p>A customer uploaded artwork on the DTG page and is being sent to
    checkout. A second email confirms if the payment completes.</p>
    <p><strong>Quantity:</strong> ${escapeHtml(quantity)}</p>
    <p><strong>Details:</strong><br>${escapeHtml(details).replace(/·/g, "<br>·")}</p>
    <p>Artwork is attached.</p>
  `;

  try {
    const buffer = Buffer.from(await file.arrayBuffer());
    const { error } = await new Resend(resendKey).emails.send({
      from: fromEmail,
      to: notifyEmail,
      subject: `Artwork uploaded (awaiting payment) — ${file.name}`,
      html,
      attachments: [{ filename: file.name || "artwork", content: buffer }],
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
