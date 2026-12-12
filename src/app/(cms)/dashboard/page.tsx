import type { Metadata } from "next";
import Link from "next/link";
import Image from "next/image";
import { getDashboardData } from "@/lib/db";
import { formatDate, formatMoney, titleCase } from "@/lib/format";

export const metadata: Metadata = { title: "Overview" };

export default async function DashboardPage() {
  const data = await getDashboardData();

  return (
    <div className="page-stack">
      <div className="page-heading">
        <div>
          <p className="eyebrow">Store overview</p>
          <h1>Good things, <em>in order.</em></h1>
          <p className="page-subtitle">A clear view of your catalog, stock, and fulfilment.</p>
        </div>
        <Link className="button button--dark" href="/products/new">Add a product <span aria-hidden="true">+</span></Link>
      </div>

      <div className="standalone-notice">
        <span aria-hidden="true">i</span>
        <p><strong>Standalone workspace.</strong> Changes made here do not affect the live storefront. Store orders must be added here until the two projects are intentionally connected.</p>
      </div>

      <section className="stat-grid" aria-label="Store totals">
        <article className="stat-card">
          <span className="stat-card__mark">01</span>
          <p>Active products</p>
          <strong>{data.products.active}<small> / {data.products.total}</small></strong>
          <Link href="/products">Manage catalog <span aria-hidden="true">↗</span></Link>
        </article>
        <article className="stat-card">
          <span className="stat-card__mark">02</span>
          <p>Units in stock</p>
          <strong>{data.products.units}</strong>
          <Link href="/inventory">View inventory <span aria-hidden="true">↗</span></Link>
        </article>
        <article className="stat-card stat-card--dark">
          <span className="stat-card__mark">03</span>
          <p>Processing</p>
          <strong>{data.orders.processing}</strong>
          <Link href="/orders?status=processing">Review orders <span aria-hidden="true">↗</span></Link>
        </article>
        <article className="stat-card">
          <span className="stat-card__mark">04</span>
          <p>Shipped / delivered</p>
          <strong>{data.orders.shipped}<small> / {data.orders.delivered}</small></strong>
          <Link href="/orders">Track fulfilment <span aria-hidden="true">↗</span></Link>
        </article>
      </section>

      <div className="dashboard-grid">
        <section className="panel">
          <div className="panel-heading">
            <div><p className="eyebrow">Latest activity</p><h2>Recent orders</h2></div>
            <Link className="text-link" href="/orders">All orders <span aria-hidden="true">→</span></Link>
          </div>
          {data.recentOrders.length ? (
            <div className="table-scroll">
              <table className="data-table">
                <thead><tr><th>Order</th><th>Customer</th><th>Date</th><th>Status</th><th>Total</th></tr></thead>
                <tbody>
                  {data.recentOrders.map((order) => (
                    <tr key={order.id}>
                      <td><Link className="table-link" href={`/orders/${encodeURIComponent(order.id)}`}>{order.id}</Link></td>
                      <td>{order.customerName}</td>
                      <td>{formatDate(order.createdAt)}</td>
                      <td><span className={`status-pill status-pill--${order.status}`}>{titleCase(order.status)}</span></td>
                      <td>{formatMoney(order.subtotalCents)}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          ) : (
            <div className="empty-state empty-state--compact">
              <span className="empty-state__icon">↗</span>
              <h3>No orders yet</h3>
              <p>Manually add an order to begin tracking fulfilment.</p>
              <Link className="button button--outline" href="/orders/new">Create an order</Link>
            </div>
          )}
        </section>

        <section className="panel low-stock-panel">
          <div className="panel-heading">
            <div><p className="eyebrow">Stock watch</p><h2>Low inventory</h2></div>
            <Link className="text-link" href="/inventory">Inventory <span aria-hidden="true">→</span></Link>
          </div>
          {data.lowStockProducts.length ? (
            <ul className="stock-watch-list">
              {data.lowStockProducts.map((product) => (
                <li key={product.id}>
                  <Image src={product.imageUrl} alt="" width={48} height={48} unoptimized />
                  <span><strong>{product.name}</strong><small>{product.sku}</small></span>
                  <b>{product.stock} left</b>
                </li>
              ))}
            </ul>
          ) : (
            <div className="empty-state empty-state--compact">
              <h3>Stock looks healthy</h3>
              <p>Products with five units or fewer will appear here.</p>
            </div>
          )}
        </section>
      </div>
    </div>
  );
}
