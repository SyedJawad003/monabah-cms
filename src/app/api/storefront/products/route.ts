import { connection } from "next/server";
import { listProducts } from "@/lib/db";
import { errorResponse } from "@/lib/http";

export async function GET() {
  try {
    await connection();
    const products = (await listProducts({ category: "Bags", status: "active" }))
      .sort((left, right) => left.sku.localeCompare(right.sku))
      .map((product) => ({
        slug: product.slug,
        name: product.name,
        category: product.category,
        description: product.description,
        priceCents: product.priceCents,
        imageUrl: product.imageUrl,
        stock: product.stock,
        inStock: product.stock > 0,
      }));

    return Response.json(
      { products },
      {
        headers: {
          "Cache-Control": "no-store",
          "X-Content-Type-Options": "nosniff",
        },
      },
    );
  } catch (error) {
    return errorResponse(error);
  }
}
