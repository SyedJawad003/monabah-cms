import type { Metadata } from "next";
import ProductManager from "@/components/product-manager";
import { listProducts } from "@/lib/db";

export const metadata: Metadata = { title: "Products" };

export default function ProductsPage() {
  return <ProductManager products={listProducts()} />;
}
