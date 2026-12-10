import type { Metadata } from "next";
import InventoryManager from "@/components/inventory-manager";
import { getInventoryMovements, listProducts } from "@/lib/db";

export const metadata: Metadata = { title: "Inventory" };

export default function InventoryPage() {
  return <InventoryManager products={listProducts()} movements={getInventoryMovements()} />;
}
