import type { Metadata } from "next";
import ProductManager from "@/components/product-manager";
import { listProducts } from "@/lib/db";

export const metadata: Metadata = { title: "Products" };

export default async function ProductsPage() {
  return <ProductManager products={await listProducts()} />;
}
