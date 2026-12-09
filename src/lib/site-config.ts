// Single place to edit shop info shown across the site (top bar, header,
// footer, contact page). Phone, email and social links are hidden everywhere
// they are left blank.
export const siteConfig = {
  name: "BT Studios",
  url: "https://btstudiosla.com",
  phone: "(951) 775-6492",
  // Public contact email shown to visitors (separate from the
  // quote-notification inbox, which is the NOTIFY_EMAIL env var).
  email: "",
  addressLines: ["1301 S Main St, Unit 103", "Los Angeles, CA 90015"],
  hours: ["Mon–Fri: 9am–6pm"],
  // Short selling points shown in the top bar. Keep these to things that are
  // actually true.
  trustPoints: [
    "Fast Turnaround",
    "No Minimums on DTG & DTF",
    "Wholesale & Retail",
  ],
  instagram: "",
  facebook: "",
} as const;

export const phoneHref = siteConfig.phone
  ? `tel:${siteConfig.phone.replace(/[^\d+]/g, "")}`
  : "";

export const emailHref = siteConfig.email ? `mailto:${siteConfig.email}` : "";

/**
 * The nav is the service list — there is no services index, pricing page or
 * about page to go through. Each entry lands on the page that both describes
 * the service and carries its prices.
 *
 * "Home" is deliberately absent: the logo already links there, and six
 * services plus a call to action is as much as the bar holds.
 */
export const navLinks = [
  { href: "/order/dtg", label: "DTG" },
  { href: "/order/dtf", label: "DTF" },
  { href: "/screen-printing", label: "Screen Printing" },
  { href: "/embroidery", label: "Embroidery" },
  { href: "/banners", label: "Banners" },
  { href: "/contact", label: "Contact" },
] as const;

/**
 * Shown in the nav only when Stripe is configured — advertising "Order & Pay"
 * while payments are switched off would walk customers into a dead end.
 */
export const orderLink = { href: "/order", label: "Order & Pay" } as const;
