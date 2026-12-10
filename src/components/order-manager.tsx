"use client";

import Link from "next/link";
import { useMemo, useState } from "react";
import { formatDate, formatMoney, titleCase } from "@/lib/format";
import type { OrderStatus, OrderSummary } from "@/lib/types";

const filters = ["all", "processing", "shipped", "delivered", "cancelled"] as const;

export default function OrderManager({ orders }: { orders: OrderSummary[] }) {
  const [status, setStatus] = useState<(typeof filters)[number]>("all");
  const visibleOrders = useMemo(
    () => status === "all" ? orders : orders.filter((order) => order.status === status),
    [orders, status],
  );
  const statusCounts = filters.reduce<Record<string, number>>((counts, item) => {
    counts[item] = item === "all" ? orders.length : orders.filter((order) => order.status === item).length;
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
                    <td>{formatMoney(order.subtotalCents)}</td>
                    <td><Link className="row-open" href={`/orders/${encodeURIComponent(order.id)}`} aria-label={`Open order ${order.id}`}>→</Link></td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        ) : (
          <div className="empty-state"><span className="empty-state__icon">↗</span><h2>{status === "all" ? "No orders yet" : `No ${status} orders`}</h2><p>Create an order manually while this CMS is separate from the storefront checkout.</p><Link className="button button--dark" href="/orders/new">Create an order</Link></div>
        )}
      </section>
    </div>
  );
}
