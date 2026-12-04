import { Resend } from "resend";

// Receives artwork from the order builders *before* the customer is sent to
// Stripe, because Stripe Checkout cannot accept file uploads.
//
// The shop therefore gets the artwork labelled "awaiting payment", and the
// Stripe webhook later sends a separate "paid" email. The trade-off is that an
// abandoned checkout still produces an artwork email — which is a lead rather
// than a problem, and is far better than a paid order with no artwork.

export const maxDuration = 30;

// Per-file cap. A DTG front+back pair fits comfortably; a gang sheet can post
// a dozen designs, so the total below is the limit that actually binds.
const MAX_ARTWORK_BYTES = 2 * 1024 * 1024;

// Vercel rejects request bodies over 4.5MB outright, so refuse at 4MB with a
// message the customer can act on rather than letting the platform 413 us.
const MAX_TOTAL_BYTES = 4 * 1024 * 1024;

const MAX_FILES = 12;

function escapeHtml(value: string): string {
  return value
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&#039;");
}

/** "artwork_front" -> "front", "artwork_3" -> "3", "artwork" -> "artwork". */
function labelFor(key: string): string {
  const suffix = key.slice("artwork_".length);
  return suffix.length > 0 ? suffix : "artwork";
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

  // Any field named artwork, artwork_front, artwork_back, artwork_1, ... so the
  // DTG builder (sides) and the DTF builder (a design per file) both work.
  const found: { label: string; file: File }[] = [];
  for (const [key, entry] of form.entries()) {
    if (!key.startsWith("artwork")) continue;
    if (typeof entry === "string") continue;
    found.push({ label: labelFor(key), file: entry });
  }

  if (found.length === 0) {
    return Response.json({ error: "No artwork was attached." }, { status: 400 });
  }
  if (found.length > MAX_FILES) {
    return Response.json(
      { error: `Up to ${MAX_FILES} files per order.` },
      { status: 400 },
    );
  }

  let total = 0;
  for (const { label, file } of found) {
    if (file.size === 0) {
      return Response.json(
        { error: `The ${label} file is empty.` },
        { status: 400 },
      );
    }
    if (file.size > MAX_ARTWORK_BYTES) {
      return Response.json(
        { error: `The ${label} file is over 2MB. Please upload a smaller version.` },
        { status: 413 },
      );
    }
    total += file.size;
  }
  if (total > MAX_TOTAL_BYTES) {
    return Response.json(
      {
        error:
          "Those files come to over 4MB together. Please upload smaller versions, or split the order.",
      },
      { status: 413 },
    );
  }

  const details = String(form.get("details") ?? "").slice(0, 1000);
  const quantity = String(form.get("quantity") ?? "").slice(0, 20);

  const html = `
    <h2>Artwork received — awaiting payment</h2>
    <p>A customer uploaded artwork and is being sent to checkout. A second
    email confirms if the payment completes.</p>
    <p><strong>Quantity:</strong> ${escapeHtml(quantity)}</p>
    <p><strong>Details:</strong><br>${escapeHtml(details).replace(/·/g, "<br>·")}</p>
    <p><strong>${found.length}</strong> artwork file${found.length === 1 ? "" : "s"} attached: ${found
      .map((f) => `${escapeHtml(f.label)} (${escapeHtml(f.file.name)})`)
      .join(", ")}.</p>
  `;

  try {
    const attachments = await Promise.all(
      found.map(async ({ label, file }) => ({
        // Prefix the label so the shop can tell the files apart.
        filename: `${label}-${file.name || "artwork"}`,
        content: Buffer.from(await file.arrayBuffer()),
      })),
    );
    const { error } = await new Resend(resendKey).emails.send({
      from: fromEmail,
      to: notifyEmail,
      subject: `Artwork uploaded (awaiting payment) — ${found.length} file${
        found.length === 1 ? "" : "s"
      }`,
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
