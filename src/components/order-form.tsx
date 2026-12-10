"use client";

import Image from "next/image";
import Link from "next/link";
import { FormEvent, useMemo, useState } from "react";
import { useRouter } from "next/navigation";
import { formatMoney } from "@/lib/format";
import type { Product } from "@/lib/types";

type OrderLine = { productId: string; quantity: number };

export default function OrderForm({ products }: { products: Product[] }) {
  const router = useRouter();
  const [customerName, setCustomerName] = useState("");
  const [email, setEmail] = useState("");
  const [phone, setPhone] = useState("");
  const [shippingAddress, setShippingAddress] = useState("");
  const [items, setItems] = useState<OrderLine[]>([{ productId: "", quantity: 1 }]);
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);

  const subtotal = useMemo(() => items.reduce((sum, line) => {
    const product = products.find((item) => item.id === line.productId);
    return sum + (product?.priceCents ?? 0) * line.quantity;
  }, 0), [items, products]);

  function updateLine(index: number, patch: Partial<OrderLine>) {
    setItems((current) => current.map((line, lineIndex) => lineIndex === index ? { ...line, ...patch } : line));
  }

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setError("");
    setBusy(true);
    try {
      const response = await fetch("/api/orders", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          customerName, email, phone, shippingAddress,
          items: items.filter((item) => item.productId),
        }),
      });
      const result = await response.json() as { id?: string; error?: string };
      if (!response.ok || !result.id) throw new Error(result.error ?? "The order could not be created.");
      router.push(`/orders/${encodeURIComponent(result.id)}`);
      router.refresh();
    } catch (submitError) {
      setError(submitError instanceof Error ? submitError.message : "The order could not be created.");
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="page-stack page-stack--narrow">
      <div className="page-heading">
        <div><p className="eyebrow">Manual order entry</p><h1>New <em>order.</em></h1><p className="page-subtitle">Record a customer order and reserve the products from inventory.</p></div>
        <Link className="text-link" href="/orders">← Back to orders</Link>
      </div>
      <form className="panel product-edit-form" onSubmit={submit}>
        <section className="form-section">
          <div className="form-section-heading"><span>01</span><div><h2>Customer</h2><p>Contact details for this order.</p></div></div>
          <div className="form-grid">
            <label className="field">Customer name<input required minLength={2} maxLength={120} value={customerName} onChange={(event) => setCustomerName(event.target.value)} /></label>
            <label className="field">Email address<input required type="email" maxLength={180} value={email} onChange={(event) => setEmail(event.target.value)} /></label>
            <label className="field">Phone<input required type="tel" maxLength={50} value={phone} onChange={(event) => setPhone(event.target.value)} /></label>
            <label className="field field--wide">Shipping address<textarea required minLength={5} maxLength={500} rows={3} value={shippingAddress} onChange={(event) => setShippingAddress(event.target.value)} /></label>
          </div>
        </section>

        <section className="form-section">
          <div className="form-section-heading"><span>02</span><div><h2>Order items</h2><p>Only active products with available stock can be ordered.</p></div></div>
          <div className="order-line-list">
            {items.map((line, index) => {
              const product = products.find((item) => item.id === line.productId);
              return (
                <div className="order-line" key={index}>
                  {product ? <Image src={product.imageUrl} alt="" width={54} height={54} unoptimized /> : <div className="order-line__placeholder">◇</div>}
                  <label className="field">Product
                    <select required value={line.productId} onChange={(event) => updateLine(index, { productId: event.target.value })}>
                      <option value="">Choose a product</option>
                      {products.map((item) => <option value={item.id} key={item.id}>{item.name} · {formatMoney(item.priceCents)} · {item.stock} in stock</option>)}
                    </select>
                  </label>
                  <label className="field order-line__quantity">Qty
                    <input type="number" min="1" max={product?.stock || 999} step="1" required value={line.quantity} onChange={(event) => updateLine(index, { quantity: Number(event.target.value) })} />
                  </label>
                  <strong className="order-line__total">{formatMoney((product?.priceCents ?? 0) * line.quantity)}</strong>
                  <button className="remove-line" type="button" disabled={items.length === 1} aria-label="Remove item" onClick={() => setItems((current) => current.filter((_, lineIndex) => lineIndex !== index))}>×</button>
                </div>
              );
            })}
          </div>
          <button className="add-line-button" type="button" onClick={() => setItems((current) => [...current, { productId: "", quantity: 1 }])}>+ Add another item</button>
          <div className="order-total"><span>Subtotal</span><strong>{formatMoney(subtotal)}</strong></div>
        </section>

        {error && <p className="form-error" role="alert">{error}</p>}
        <div className="form-footer">
          <Link className="button button--outline" href="/orders">Cancel</Link>
          <button className="button button--dark" disabled={busy || products.length === 0}>{busy ? "Creating..." : "Create processing order"}</button>
        </div>
      </form>
    </div>
  );
}
