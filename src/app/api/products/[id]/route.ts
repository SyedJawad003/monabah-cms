import { deleteProduct, getProduct, saveProduct } from "@/lib/db";
import { errorResponse, HttpError, isRecord, requireAdmin } from "@/lib/http";
import { parseProductInput } from "@/lib/product-input";

type RouteContext = { params: Promise<{ id: string }> };

export async function GET(_request: Request, context: RouteContext) {
  try {
    await requireAdmin();
    const { id } = await context.params;
    const product = await getProduct(id);
    if (!product) throw new HttpError(404, "Product not found.");
    return Response.json(product);
  } catch (error) {
    return errorResponse(error);
  }
}

export async function PATCH(request: Request, context: RouteContext) {
  try {
    await requireAdmin();
    const { id } = await context.params;
    let body: unknown;
    try {
      body = await request.json();
    } catch {
      throw new HttpError(400, "Send valid product details.");
    }
    if (!isRecord(body)) throw new HttpError(400, "Product details are required.");
    return Response.json(await saveProduct(parseProductInput(body), id));
  } catch (error) {
    return errorResponse(error);
  }
}

export async function DELETE(_request: Request, context: RouteContext) {
  try {
    await requireAdmin();
    const { id } = await context.params;
    await deleteProduct(id);
    return Response.json({ ok: true });
  } catch (error) {
    return errorResponse(error);
  }
}
