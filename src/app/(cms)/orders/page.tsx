import type { Metadata } from "next";
import OrderManager from "@/components/order-manager";
import { listOrders } from "@/lib/db";

export const metadata: Metadata = { title: "Orders" };

export default function OrdersPage() {
  return <OrderManager orders={listOrders()} />;
}
