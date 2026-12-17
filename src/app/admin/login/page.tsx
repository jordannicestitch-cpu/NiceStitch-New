import type { Metadata } from "next";
import { Suspense } from "react";
import { LoginForm } from "./LoginForm";

export const metadata: Metadata = {
  title: "Sign in | BT Studios",
  // The dashboard is for staff; keep it out of search results entirely.
  robots: { index: false, follow: false },
};

export default function AdminLoginPage() {
  return (
    <section className="legal-section">
      <div className="wrap wrap--narrow">
        <h1>Staff sign-in</h1>
        <p className="section-sub section-sub--left">
          The orders dashboard is for the shop. If you&apos;re a customer
          looking for an order, give us a call.
        </p>
        <Suspense fallback={null}>
          <LoginForm />
        </Suspense>
      </div>
    </section>
  );
}
