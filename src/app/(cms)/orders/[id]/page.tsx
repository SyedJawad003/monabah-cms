import type { Metadata } from "next";
import { notFound } from "next/navigation";
import OrderDetails from "@/components/order-details";
import { getOrder } from "@/lib/db";

type PageProps = { params: Promise<{ id: string }> };

export async function generateMetadata({ params }: PageProps): Promise<Metadata> {
  const { id } = await params;
  const order = await getOrder(id);
  return { title: order ? `Order ${order.id}` : "Order not found" };
}

export default async function OrderPage({ params }: PageProps) {
  const { id } = await params;
  const order = await getOrder(id);
  if (!order) notFound();
  return <OrderDetails order={order} />;
}
