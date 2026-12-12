import { HttpError } from "@/lib/errors";
import { isPublicBlobImageUrl } from "@/lib/blob";
import type { ProductInput } from "@/lib/db";
import { isRecord } from "@/lib/http";
import type { ProductCategory, ProductStatus } from "@/lib/types";

export function parseProductInput(value: unknown): ProductInput {
  if (!isRecord(value)) throw new HttpError(400, "Product details are required.");
  const name = typeof value.name === "string" ? value.name.trim() : "";
  const sku = typeof value.sku === "string" ? value.sku.trim().toUpperCase() : "";
  const slug = typeof value.slug === "string" ? value.slug.trim().toLowerCase() : "";
  const description = typeof value.description === "string" ? value.description.trim() : "";
  const category = value.category;
  const status = value.status;
  const imageUrl = typeof value.imageUrl === "string" ? value.imageUrl : "";
  const priceCents = value.priceCents;
  const stock = value.stock;

  if (name.length < 2 || name.length > 100) throw new HttpError(400, "Product name must be 2–100 characters.");
  if (!/^[A-Z0-9][A-Z0-9._-]{1,39}$/.test(sku)) throw new HttpError(400, "Enter a valid SKU (2–40 letters or numbers).");
  if (!/^[a-z0-9]+(?:-[a-z0-9]+)*$/.test(slug) || slug.length > 100) {
    throw new HttpError(400, "Use a simple, lowercase product URL such as everyday-tote.");
  }
  if (description.length > 500) throw new HttpError(400, "Description must be 500 characters or fewer.");
  if (category !== "Bags" && category !== "Hoodies") throw new HttpError(400, "Choose Bags or Hoodies.");
  if (status !== "active" && status !== "draft") throw new HttpError(400, "Choose Active or Draft.");
  if (!Number.isSafeInteger(priceCents) || Number(priceCents) < 0 || Number(priceCents) > 100_000_000) {
    throw new HttpError(400, "Enter a valid price.");
  }
  if (!Number.isSafeInteger(stock) || Number(stock) < 0 || Number(stock) > 1_000_000) {
    throw new HttpError(400, "Stock must be a whole number between 0 and 1,000,000.");
  }
  if (!/^\/products\/[a-z0-9-]+\.(svg|webp)$/.test(imageUrl) &&
      !/^\/api\/uploads\/[0-9a-f-]+\.(png|jpg|webp)$/.test(imageUrl) &&
      !isPublicBlobImageUrl(imageUrl)) {
    throw new HttpError(400, "Upload a product image before saving.");
  }

  return {
    sku,
    slug,
    name,
    category: category as ProductCategory,
    description,
    priceCents: Number(priceCents),
    stock: Number(stock),
    imageUrl,
    status: status as ProductStatus,
  };
}
