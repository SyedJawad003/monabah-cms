"use client";

import Image from "next/image";
import { FormEvent, useState } from "react";
import { useRouter } from "next/navigation";
import { formatDateTime } from "@/lib/format";
import type { InventoryMovement, Product } from "@/lib/types";

export default function InventoryManager({
  products,
  movements,
}: {
  products: Product[];
  movements: InventoryMovement[];
}) {
  const router = useRouter();
  const [productId, setProductId] = useState(products[0]?.id ?? "");
  const [adjustment, setAdjustment] = useState("1");
  const [reason, setReason] = useState("");
  const [error, setError] = useState("");
  const [message, setMessage] = useState("");
  const [busy, setBusy] = useState(false);

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setError("");
    setMessage("");
    setBusy(true);
    try {
      const response = await fetch("/api/inventory", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ productId, adjustment: Number(adjustment), reason }),
      });
      const result = await response.json() as { error?: string };
      if (!response.ok) throw new Error(result.error ?? "Inventory could not be adjusted.");
      setReason("");
      setMessage("Inventory updated and recorded.");
      router.refresh();
    } catch (submitError) {
      setError(submitError instanceof Error ? submitError.message : "Inventory could not be adjusted.");
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="page-stack">
      <div className="page-heading">
        <div><p className="eyebrow">Stock control</p><h1>Inventory <em>room.</em></h1><p className="page-subtitle">Adjust quantities and keep an auditable movement history.</p></div>
      </div>
      <div className="inventory-layout">
        <section className="panel inventory-panel">
          <div className="panel-heading"><div><p className="eyebrow">Current stock</p><h2>All products</h2></div><span className="toolbar-count">{products.length} items</span></div>
          <div className="table-scroll">
            <table className="data-table">
              <thead><tr><th>Product</th><th>SKU</th><th>Available</th><th>Listing</th></tr></thead>
              <tbody>
                {products.map((product) => (
                  <tr key={product.id}>
                    <td><div className="product-cell"><Image src={product.imageUrl} alt="" width={46} height={46} unoptimized /><span><strong>{product.name}</strong><small>{product.category}</small></span></div></td>
                    <td className="sku-cell">{product.sku}</td>
                    <td><span className={`inventory-count ${product.stock <= 5 ? "inventory-count--low" : ""}`}>{product.stock}<small> units</small></span></td>
                    <td><span className={`status-pill status-pill--${product.status}`}>{product.status === "active" ? "Active" : "Draft"}</span></td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </section>

        <section className="panel stock-adjust-panel">
          <div className="panel-heading"><div><p className="eyebrow">Stock movement</p><h2>Adjust quantity</h2></div></div>
          <form className="stack-form" onSubmit={submit}>
            <label className="field">Product
              <select value={productId} onChange={(event) => setProductId(event.target.value)} required>
                {products.map((product) => <option value={product.id} key={product.id}>{product.name} · {product.stock} in stock</option>)}
              </select>
            </label>
            <label className="field">Adjustment
              <input type="number" step="1" min="-100000" max="100000" required value={adjustment} onChange={(event) => setAdjustment(event.target.value)} />
              <small>Use a positive number to receive stock or a negative number to remove it.</small>
            </label>
            <label className="field">Reason
              <input required minLength={2} maxLength={120} value={reason} onChange={(event) => setReason(event.target.value)} placeholder="e.g. New stock delivery" />
            </label>
            {error && <p className="form-error" role="alert">{error}</p>}
            {message && <p className="form-success" role="status">{message}</p>}
            <button className="button button--dark button--wide" disabled={busy || products.length === 0}>{busy ? "Updating..." : "Save adjustment"}</button>
          </form>
        </section>
      </div>

      <section className="panel">
        <div className="panel-heading"><div><p className="eyebrow">Audit trail</p><h2>Recent movements</h2></div></div>
        {movements.length ? (
          <div className="table-scroll">
            <table className="data-table">
              <thead><tr><th>Product</th><th>Change</th><th>Reason</th><th>Date</th></tr></thead>
              <tbody>{movements.map((movement) => <tr key={movement.id}><td>{movement.productName}</td><td><strong className={movement.adjustment > 0 ? "movement-positive" : "movement-negative"}>{movement.adjustment > 0 ? "+" : ""}{movement.adjustment}</strong></td><td>{movement.reason}</td><td>{formatDateTime(movement.createdAt)}</td></tr>)}</tbody>
            </table>
          </div>
        ) : <div className="empty-state empty-state--compact"><p>Inventory adjustments will appear here.</p></div>}
      </section>
    </div>
  );
}
