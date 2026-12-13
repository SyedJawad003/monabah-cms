"use client";

import Link from "next/link";
import { FormEvent, useState } from "react";
import { useRouter } from "next/navigation";
import { formatDateTime, formatMoney, titleCase } from "@/lib/format";
import type { OrderDetail, OrderStatus } from "@/lib/types";

const nextStatuses: Record<OrderStatus, OrderStatus[]> = {
  processing: ["shipped", "cancelled"],
  shipped: ["delivered"],
  delivered: [],
  cancelled: [],
};

const paymentMethodLabels = {
  cash_on_delivery: "Cash on delivery",
  bank_transfer: "Bank transfer",
  easypaisa: "Easypaisa",
};

export default function OrderDetails({ order }: { order: OrderDetail }) {
  const router = useRouter();
  const [status, setStatus] = useState<OrderStatus>(order.status);
  const [trackingNumber, setTrackingNumber] = useState(order.trackingNumber ?? "");
  const [error, setError] = useState("");
  const [message, setMessage] = useState("");
  const [busy, setBusy] = useState(false);
  const choices = nextStatuses[order.status];

  async function updateStatus(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setError("");
    setMessage("");
    if (status === "cancelled" && !window.confirm("Cancel this order and return its items to inventory?")) return;
    setBusy(true);
    try {
      const response = await fetch(`/api/orders/${encodeURIComponent(order.id)}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ status, trackingNumber }),
      });
      const result = await response.json() as { error?: string };
      if (!response.ok) throw new Error(result.error ?? "The order could not be updated.");
      setMessage(`Order marked ${status}.`);
      router.refresh();
    } catch (updateError) {
      setError(updateError instanceof Error ? updateError.message : "The order could not be updated.");
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="page-stack">
      <div className="page-heading">
        <div><p className="eyebrow">Order fulfilment</p><h1>Order <em>{order.id}</em></h1><p className="page-subtitle">Placed {formatDateTime(order.createdAt)}</p></div>
        <Link className="text-link" href="/orders">← Back to orders</Link>
      </div>
      <div className="order-detail-grid">
        <section className="panel order-items-panel">
          <div className="panel-heading"><div><p className="eyebrow">Purchased</p><h2>Order items</h2></div><span className={`status-pill status-pill--${order.status}`}>{titleCase(order.status)}</span></div>
          <div className="order-detail-items">
            {order.items.map((item) => (
              <div className="order-detail-item" key={item.id}>
                <div><strong>{item.productName}</strong><small>{item.optionLabel ? `${item.optionLabel} · ` : ""}{item.sku} · Qty {item.quantity}</small></div>
                <span>{formatMoney(item.unitPriceCents * item.quantity)}</span>
              </div>
            ))}
          </div>
          <div className="order-total"><span>Total</span><strong>{formatMoney(order.totalCents)}</strong></div>
          <p className="order-tax-note">Shipping and taxes are not included in the recorded order total.</p>
        </section>

        <div className="order-side-stack">
          <section className="panel">
            <div className="panel-heading"><div><p className="eyebrow">Delivery</p><h2>Fulfilment status</h2></div></div>
            <p className="tracking-info"><strong>Payment:</strong> {paymentMethodLabels[order.paymentMethod]}</p>
            {choices.length ? (
              <form className="stack-form" onSubmit={updateStatus}>
                <label className="field">Update status
                  <select value={status} onChange={(event) => setStatus(event.target.value as OrderStatus)}>
                    <option value={order.status}>{titleCase(order.status)} (current)</option>
                    {choices.map((choice) => <option value={choice} key={choice}>{titleCase(choice)}</option>)}
                  </select>
                </label>
                {status === "shipped" && <label className="field">Tracking number (optional)<input maxLength={100} value={trackingNumber} onChange={(event) => setTrackingNumber(event.target.value)} placeholder="Enter carrier tracking number" /></label>}
                <button className="button button--dark button--wide" disabled={busy}>{busy ? "Saving..." : "Save status"}</button>
                {error && <p className="form-error" role="alert">{error}</p>}
                {message && <p className="form-success" role="status">{message}</p>}
              </form>
            ) : (
              <div className="order-complete-state">
                <span className={`status-dot status-dot--${order.status}`} />
                <p>This order is {order.status}. No further status changes are available.</p>
              </div>
            )}
            {order.trackingNumber && <p className="tracking-info"><strong>Tracking:</strong> {order.trackingNumber}</p>}
          </section>

          <section className="panel customer-panel">
            <div className="panel-heading"><div><p className="eyebrow">Customer</p><h2>{order.customerName}</h2></div></div>
            <dl className="customer-details">
              <div><dt>Email</dt><dd><a href={`mailto:${order.email}`}>{order.email}</a></dd></div>
              <div><dt>Phone</dt><dd><a href={`tel:${order.phone}`}>{order.phone}</a></dd></div>
              <div><dt>Street address</dt><dd>{order.streetAddress}</dd></div>
              {order.city && <div><dt>City</dt><dd>{order.city}</dd></div>}
              {order.postalCode && <div><dt>Postal code</dt><dd>{order.postalCode}</dd></div>}
            </dl>
          </section>
        </div>
      </div>

      <section className="panel timeline-panel">
        <div className="panel-heading"><div><p className="eyebrow">Order progress</p><h2>Status history</h2></div></div>
        <ol className="order-timeline">
          <li className="is-complete"><span /><div><strong>Processing</strong><small>{formatDateTime(order.createdAt)}</small></div></li>
          <li className={order.shippedAt ? "is-complete" : ""}><span /><div><strong>Shipped</strong><small>{formatDateTime(order.shippedAt)}</small></div></li>
          <li className={order.deliveredAt ? "is-complete" : ""}><span /><div><strong>Delivered</strong><small>{formatDateTime(order.deliveredAt)}</small></div></li>
          {order.status === "cancelled" && <li className="is-cancelled"><span /><div><strong>Cancelled</strong><small>{formatDateTime(order.updatedAt)}</small></div></li>}
        </ol>
      </section>
    </div>
  );
}
