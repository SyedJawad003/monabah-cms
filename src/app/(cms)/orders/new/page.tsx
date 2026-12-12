import type { Metadata } from "next";
import OrderForm from "@/components/order-form";
import { listProducts } from "@/lib/db";

export const metadata: Metadata = { title: "Create order" };

export default async function NewOrderPage() {
  const products = (await listProducts({ status: "active" })).filter((product) => product.stock > 0);
  return <OrderForm products={products} />;
}
