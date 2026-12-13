"use client";

import Link from "next/link";
import { useEffect, useMemo, useState } from "react";
import { formatDate, formatMoney, titleCase } from "@/lib/format";
import type { OrderStatus, OrderSummary } from "@/lib/types";

const filters = ["all", "processing", "shipped", "delivered", "cancelled"] as const;

function isOrderSummary(value: unknown): value is OrderSummary {
  if (typeof value !== "object" || value === null) return false;
  const order = value as Record<string, unknown>;
  return typeof order.id === "string" &&
    typeof order.customerName === "string" &&
    typeof order.email === "string" &&
    typeof order.status === "string" &&
    typeof order.totalCents === "number" &&
    typeof order.itemCount === "number";
}

export default function OrderManager({ orders }: { orders: OrderSummary[] }) {
  const [status, setStatus] = useState<(typeof filters)[number]>("all");
  const [liveOrders, setLiveOrders] = useState(orders);
  const [syncError, setSyncError] = useState("");

  useEffect(() => {
    let active = true;
    async function refreshOrders() {
      try {
        const response = await fetch("/api/orders", { cache: "no-store" });
        if (!response.ok) throw new Error("Order desk could not refresh from Neon.");
        const result: unknown = await response.json();
        if (!Array.isArray(result) || !result.every(isOrderSummary)) {
          throw new Error("Order desk received an invalid response.");
        }
        if (active) {
          setLiveOrders(result);
          setSyncError("");
        }
      } catch {
        if (active) setSyncError("Live order refresh failed. Showing the most recent loaded data.");
      }
    }

    void refreshOrders();
    const timer = window.setInterval(() => void refreshOrders(), 5_000);
    return () => {
      active = false;
      window.clearInterval(timer);
    };
  }, []);

  const visibleOrders = useMemo(
    () => status === "all" ? liveOrders : liveOrders.filter((order) => order.status === status),
    [liveOrders, status],
  );
  const statusCounts = filters.reduce<Record<string, number>>((counts, item) => {
    counts[item] = item === "all" ? liveOrders.length : liveOrders.filter((order) => order.status === item).length;
    return counts;
  }, {});

  return (
    <div className="page-stack">
      <div className="page-heading">
        <div><p className="eyebrow">Fulfilment</p><h1>Order <em>desk.</em></h1><p className="page-subtitle">Track each order from processing through delivery.</p></div>
        <Link className="button button--dark" href="/orders/new">Create order <span aria-hidden="true">+</span></Link>
      </div>
      <div className="order-status-summary">
        {(["processing", "shipped", "delivered"] as OrderStatus[]).map((item) => (
          <button type="button" className={`order-status-card ${status === item ? "is-selected" : ""}`} onClick={() => setStatus(item)} key={item}>
            <span className={`status-dot status-dot--${item}`} />
            <span>{titleCase(item)}</span>
            <strong>{statusCounts[item]}</strong>
          </button>
        ))}
      </div>
      <p className="order-live-sync" role={syncError ? "alert" : "status"}>
        {syncError || "Live sync with Neon · refreshed every 5 seconds"}
      </p>
      <div className="toolbar order-toolbar">
        <div className="filter-tabs" role="group" aria-label="Filter orders by status">
          {filters.map((item) => (
            <button type="button" className={status === item ? "is-active" : ""} onClick={() => setStatus(item)} key={item}>
              {item === "all" ? "All orders" : titleCase(item)} <small>{statusCounts[item]}</small>
            </button>
          ))}
        </div>
      </div>
      <section className="panel">
        {visibleOrders.length ? (
          <div className="table-scroll">
            <table className="data-table">
              <thead><tr><th>Order</th><th>Customer</th><th>Placed</th><th>Items</th><th>Status</th><th>Total</th><th><span className="visually-hidden">Open</span></th></tr></thead>
              <tbody>
                {visibleOrders.map((order) => (
                  <tr key={order.id}>
                    <td><Link className="table-link" href={`/orders/${encodeURIComponent(order.id)}`}>{order.id}</Link></td>
                    <td><span className="customer-cell"><strong>{order.customerName}</strong><small>{order.email}</small></span></td>
                    <td>{formatDate(order.createdAt)}</td>
                    <td>{order.itemCount} {order.itemCount === 1 ? "item" : "items"}</td>
                    <td><span className={`status-pill status-pill--${order.status}`}>{titleCase(order.status)}</span></td>
                    <td>{formatMoney(order.totalCents)}</td>
                    <td><Link className="row-open" href={`/orders/${encodeURIComponent(order.id)}`} aria-label={`Open order ${order.id}`}>→</Link></td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        ) : (
          <div className="empty-state"><span className="empty-state__icon">↗</span><h2>{status === "all" ? "No orders yet" : `No ${status} orders`}</h2><p>Customer checkouts and manually entered orders will appear here.</p><Link className="button button--dark" href="/orders/new">Create an order</Link></div>
        )}
      </section>
    </div>
  );
}
