import type { Metadata } from "next";
import { OrdersBoard } from "./_components/OrdersBoard";

export const metadata: Metadata = {
  title: "Orders | BT Studios",
  robots: { index: false, follow: false },
};

export default function AdminOrdersPage() {
  return (
    <section className="product-section">
      <div className="wrap">
        <OrdersBoard />
      </div>
    </section>
  );
}
