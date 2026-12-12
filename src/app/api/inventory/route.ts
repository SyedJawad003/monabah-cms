import { adjustInventory, getInventoryMovements, listProducts } from "@/lib/db";
import { errorResponse, HttpError, isRecord, requireAdmin } from "@/lib/http";

export async function GET() {
  try {
    await requireAdmin();
    const [products, movements] = await Promise.all([listProducts(), getInventoryMovements()]);
    return Response.json({ products, movements });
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
      throw new HttpError(400, "Send a valid inventory adjustment.");
    }
    if (!isRecord(body) || typeof body.productId !== "string" ||
        !Number.isSafeInteger(body.adjustment) || Number(body.adjustment) === 0 ||
        Math.abs(Number(body.adjustment)) > 100_000 ||
        typeof body.reason !== "string" || body.reason.trim().length < 2 || body.reason.trim().length > 120) {
      throw new HttpError(400, "Choose a product, enter a non-zero adjustment, and add a short reason.");
    }
    return Response.json(await adjustInventory(body.productId, Number(body.adjustment), body.reason.trim()));
  } catch (error) {
    return errorResponse(error);
  }
}
