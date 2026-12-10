"use client";

import Image from "next/image";
import Link from "next/link";
import { FormEvent, useState } from "react";
import { useRouter } from "next/navigation";
import type { Product } from "@/lib/types";

type FormFields = {
  name: string;
  sku: string;
  slug: string;
  category: "Bags" | "Hoodies";
  description: string;
  price: string;
  stock: string;
  status: "active" | "draft";
};

function slugify(value: string) {
  return value.trim().toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "");
}

export default function ProductForm({ product }: { product?: Product }) {
  const router = useRouter();
  const [fields, setFields] = useState<FormFields>({
    name: product?.name ?? "",
    sku: product?.sku ?? "",
    slug: product?.slug ?? "",
    category: product?.category ?? "Bags",
    description: product?.description ?? "",
    price: product ? (product.priceCents / 100).toFixed(2) : "",
    stock: product ? String(product.stock) : "0",
    status: product?.status ?? "active",
  });
  const [imageUrl] = useState(product?.imageUrl ?? "");
  const [file, setFile] = useState<File | null>(null);
  const [slugTouched, setSlugTouched] = useState(Boolean(product));
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);

  function updateField<K extends keyof FormFields>(key: K, value: FormFields[K]) {
    setFields((current) => ({ ...current, [key]: value }));
  }

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setError("");
    setBusy(true);
    try {
      let nextImageUrl = imageUrl;
      if (file) {
        const upload = new FormData();
        upload.set("file", file);
        const uploadResponse = await fetch("/api/uploads", { method: "POST", body: upload });
        const uploadResult = await uploadResponse.json() as { imageUrl?: string; error?: string };
        if (!uploadResponse.ok || !uploadResult.imageUrl) {
          throw new Error(uploadResult.error ?? "The image could not be uploaded.");
        }
        nextImageUrl = uploadResult.imageUrl;
      }
      if (!nextImageUrl) throw new Error("Choose a product image before saving.");

      const response = await fetch(product ? `/api/products/${encodeURIComponent(product.id)}` : "/api/products", {
        method: product ? "PATCH" : "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          ...fields,
          priceCents: Math.round(Number(fields.price) * 100),
          stock: Number(fields.stock),
          imageUrl: nextImageUrl,
        }),
      });
      const result = await response.json() as { id?: string; error?: string };
      if (!response.ok) throw new Error(result.error ?? "The product could not be saved.");
      router.push("/products");
      router.refresh();
    } catch (saveError) {
      setError(saveError instanceof Error ? saveError.message : "The product could not be saved.");
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="page-stack page-stack--narrow">
      <div className="page-heading">
        <div><p className="eyebrow">Catalog management</p><h1>{product ? "Edit" : "Add"} <em>product.</em></h1><p className="page-subtitle">Keep the listing details and inventory up to date.</p></div>
        <Link className="text-link" href="/products">← Back to products</Link>
      </div>
      <form className="panel product-edit-form" onSubmit={submit}>
        <section className="form-section">
          <div className="form-section-heading"><span>01</span><div><h2>Product details</h2><p>Name, category, and customer-facing information.</p></div></div>
          <div className="form-grid">
            <label className="field field--wide">Product name
              <input required minLength={2} maxLength={100} value={fields.name} onChange={(event) => {
                const name = event.target.value;
                updateField("name", name);
                if (!slugTouched) updateField("slug", slugify(name));
              }} />
            </label>
            <label className="field">Category
              <select value={fields.category} onChange={(event) => updateField("category", event.target.value as FormFields["category"])}>
                <option value="Bags">Bags</option><option value="Hoodies">Hoodies</option>
              </select>
            </label>
            <label className="field">SKU
              <input required minLength={2} maxLength={40} value={fields.sku} onChange={(event) => updateField("sku", event.target.value.toUpperCase())} placeholder="MON-BAG-001" />
            </label>
            <label className="field">Product URL
              <input required value={fields.slug} onChange={(event) => { setSlugTouched(true); updateField("slug", slugify(event.target.value)); }} placeholder="everyday-tote" />
              <small>Lowercase letters, numbers, and hyphens.</small>
            </label>
            <label className="field field--wide">Description
              <textarea rows={4} maxLength={500} value={fields.description} onChange={(event) => updateField("description", event.target.value)} placeholder="A short product description" />
            </label>
          </div>
        </section>

        <section className="form-section">
          <div className="form-section-heading"><span>02</span><div><h2>Price &amp; stock</h2><p>Set your current selling price and available quantity.</p></div></div>
          <div className="form-grid form-grid--three">
            <label className="field">Price (PKR)
              <div className="input-prefix"><span>PKR</span><input type="number" min="0" max="1000000" step="0.01" required value={fields.price} onChange={(event) => updateField("price", event.target.value)} placeholder="2000" /></div>
            </label>
            <label className="field">Stock quantity
              <input type="number" min="0" max="1000000" step="1" required value={fields.stock} onChange={(event) => updateField("stock", event.target.value)} />
            </label>
            <label className="field">Listing status
              <select value={fields.status} onChange={(event) => updateField("status", event.target.value as FormFields["status"])}>
                <option value="active">Active</option><option value="draft">Draft</option>
              </select>
            </label>
          </div>
        </section>

        <section className="form-section">
          <div className="form-section-heading"><span>03</span><div><h2>Product image</h2><p>Use a clear JPG, PNG, or WebP product photo (5 MB max).</p></div></div>
          <div className="image-upload-row">
            {imageUrl ? <Image className="image-preview" src={imageUrl} alt="Current product" width={104} height={104} unoptimized /> : <div className="image-preview image-preview--empty">◇</div>}
            <label className="field upload-field">Upload image
              <input type="file" accept="image/jpeg,image/png,image/webp" onChange={(event) => setFile(event.target.files?.[0] ?? null)} />
              <small>{file ? file.name : "JPG, PNG, or WebP · up to 5 MB"}</small>
            </label>
          </div>
        </section>

        {error && <p className="form-error" role="alert">{error}</p>}
        <div className="form-footer">
          <Link className="button button--outline" href="/products">Cancel</Link>
          <button className="button button--dark" disabled={busy}>{busy ? "Saving..." : product ? "Save changes" : "Create product"}</button>
        </div>
      </form>
    </div>
  );
}
