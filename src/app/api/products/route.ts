import { errorResponse, HttpError, requireAdmin } from "@/lib/http";
import { listProducts, saveProduct } from "@/lib/db";
import { parseProductInput } from "@/lib/product-input";

export async function GET(request: Request) {
  try {
    await requireAdmin();
    const params = new URL(request.url).searchParams;
    return Response.json(await listProducts({
      query: params.get("q")?.slice(0, 100) ?? undefined,
      category: params.get("category") ?? undefined,
      status: params.get("status") ?? undefined,
    }));
  } catch (error) {
    return errorResponse(error);
  }
}

export async function POST(request: Request) {
  try {
    await requireAdmin();
    let body: unknown;
    try {
      body = await request.json();
    } catch {
      throw new HttpError(400, "Send valid product details.");
    }
    return Response.json(await saveProduct(parseProductInput(body)), { status: 201 });
  } catch (error) {
    return errorResponse(error);
  }
}
