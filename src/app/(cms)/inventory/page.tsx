import type { Metadata } from "next";
import InventoryManager from "@/components/inventory-manager";
import { getInventoryMovements, listProducts } from "@/lib/db";

export const metadata: Metadata = { title: "Inventory" };

export default async function InventoryPage() {
  const [products, movements] = await Promise.all([listProducts(), getInventoryMovements()]);
  return <InventoryManager products={products} movements={movements} />;
}
