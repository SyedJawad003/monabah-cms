import { getOrder, transitionOrder } from "@/lib/db";
import { errorResponse, HttpError, isRecord, requireAdmin } from "@/lib/http";
import type { OrderStatus } from "@/lib/types";

type RouteContext = { params: Promise<{ id: string }> };
const statuses: OrderStatus[] = ["processing", "shipped", "delivered", "cancelled"];

export async function GET(_request: Request, context: RouteContext) {
  try {
    await requireAdmin();
    const { id } = await context.params;
    const order = await getOrder(id);
    if (!order) throw new HttpError(404, "Order not found.");
    return Response.json(order);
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
      throw new HttpError(400, "Send a valid order update.");
    }
    if (!isRecord(body) || typeof body.status !== "string" || !statuses.includes(body.status as OrderStatus)) {
      throw new HttpError(400, "Choose a valid order status.");
    }
    const trackingNumber = body.trackingNumber === undefined || body.trackingNumber === null
      ? null
      : typeof body.trackingNumber === "string" ? body.trackingNumber.trim() : "";
    if (trackingNumber && trackingNumber.length > 100) throw new HttpError(400, "Tracking number must be 100 characters or fewer.");
    return Response.json(await transitionOrder(id, body.status as OrderStatus, trackingNumber || null));
  } catch (error) {
    return errorResponse(error);
  }
}
