"use client";

import Image from "next/image";
import Link from "next/link";
import { useMemo, useState } from "react";
import { useRouter } from "next/navigation";
import { formatMoney } from "@/lib/format";
import type { Product } from "@/lib/types";
import ProductImporter from "@/components/product-importer";

export default function ProductManager({ products }: { products: Product[] }) {
  const router = useRouter();
  const [query, setQuery] = useState("");
  const [category, setCategory] = useState("All");
  const [message, setMessage] = useState("");
  const [error, setError] = useState("");
  const [deleting, setDeleting] = useState("");

  const visibleProducts = useMemo(() => products.filter((product) => {
    const matchesText = `${product.name} ${product.sku}`.toLowerCase().includes(query.toLowerCase());
    const matchesCategory = category === "All" || product.category === category;
    return matchesText && matchesCategory;
  }), [category, products, query]);

  async function removeProduct(product: Product) {
    if (!window.confirm(`Delete "${product.name}"? Existing order records will keep their saved product details.`)) return;
    setError("");
    setMessage("");
    setDeleting(product.id);
    try {
      const response = await fetch(`/api/products/${encodeURIComponent(product.id)}`, { method: "DELETE" });
      const result = await response.json() as { error?: string };
      if (!response.ok) throw new Error(result.error ?? "Could not delete this product.");
      setMessage(`${product.name} was deleted.`);
      router.refresh();
    } catch (deleteError) {
      setError(deleteError instanceof Error ? deleteError.message : "Could not delete this product.");
    } finally {
      setDeleting("");
    }
  }

  return (
    <div className="page-stack">
      <div className="page-heading">
        <div><p className="eyebrow">Catalog</p><h1>All <em>products.</em></h1><p className="page-subtitle">Create pieces, update pricing, and keep stock accurate.</p></div>
        <Link className="button button--dark" href="/products/new">Add product <span aria-hidden="true">+</span></Link>
      </div>

      <ProductImporter />

      <div className="toolbar">
        <label className="search-field">
          <span aria-hidden="true">⌕</span>
          <input value={query} onChange={(event) => setQuery(event.target.value)} placeholder="Search products or SKU" aria-label="Search products" />
        </label>
        <div className="filter-tabs" role="group" aria-label="Filter product category">
          {["All", "Bags", "Hoodies"].map((item) => (
            <button type="button" className={category === item ? "is-active" : ""} onClick={() => setCategory(item)} key={item}>{item}</button>
          ))}
        </div>
        <span className="toolbar-count">{visibleProducts.length} {visibleProducts.length === 1 ? "item" : "items"}</span>
      </div>

      {message && <p className="form-success" role="status">{message}</p>}
      {error && <p className="form-error" role="alert">{error}</p>}

      <section className="panel product-table-panel">
        {visibleProducts.length ? (
          <div className="table-scroll">
            <table className="data-table product-table">
              <thead><tr><th>Product</th><th>SKU</th><th>Category</th><th>Price</th><th>Stock</th><th>Status</th><th><span className="visually-hidden">Actions</span></th></tr></thead>
              <tbody>
                {visibleProducts.map((product) => (
                  <tr key={product.id}>
                    <td>
                      <div className="product-cell">
                        <Image src={product.imageUrl} alt="" width={54} height={54} unoptimized />
                        <span><strong>{product.name}</strong><small>{product.slug}</small></span>
                      </div>
                    </td>
                    <td className="sku-cell">{product.sku}</td>
                    <td><span className="category-chip">{product.category}</span></td>
                    <td>{formatMoney(product.priceCents)}</td>
                    <td><span className={product.stock <= 5 ? "stock-value stock-value--low" : "stock-value"}>{product.stock}</span></td>
                    <td><span className={`status-pill status-pill--${product.status}`}>{product.status === "active" ? "Active" : "Draft"}</span></td>
                    <td>
                      <div className="row-actions">
                        <Link className="icon-action" href={`/products/${encodeURIComponent(product.id)}`} aria-label={`Edit ${product.name}`}>Edit</Link>
                        <button className="icon-action icon-action--danger" disabled={deleting === product.id} onClick={() => removeProduct(product)} type="button">
                          {deleting === product.id ? "..." : "Delete"}
                        </button>
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        ) : (
          <div className="empty-state"><span className="empty-state__icon">◇</span><h2>No products found</h2><p>Try a different search or add your first product.</p><Link className="button button--dark" href="/products/new">Add product</Link></div>
        )}
      </section>
    </div>
  );
}
