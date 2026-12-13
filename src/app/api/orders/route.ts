import { createOrder, listOrders } from "@/lib/db";
import { errorResponse, HttpError, isRecord, requireAdmin } from "@/lib/http";

function parseNewOrder(value: unknown) {
  if (!isRecord(value)) throw new HttpError(400, "Order details are required.");
  const customerName = typeof value.customerName === "string" ? value.customerName.trim() : "";
  const email = typeof value.email === "string" ? value.email.trim().toLowerCase() : "";
  const phone = typeof value.phone === "string" ? value.phone.trim() : "";
  const shippingAddress = typeof value.shippingAddress === "string" ? value.shippingAddress.trim() : "";
  if (customerName.length < 2 || customerName.length > 120) throw new HttpError(400, "Enter the customer's name.");
  if (email.length > 180 || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) throw new HttpError(400, "Enter a valid email address.");
  if (phone.length < 3 || phone.length > 50) throw new HttpError(400, "Enter a valid phone number.");
  if (shippingAddress.length < 5 || shippingAddress.length > 500) throw new HttpError(400, "Enter a shipping address.");
  if (!Array.isArray(value.items) || value.items.length < 1 || value.items.length > 25) {
    throw new HttpError(400, "Add at least one product to the order.");
  }
  const items = value.items.map((item) => {
    if (!isRecord(item) || typeof item.productId !== "string" ||
        !Number.isSafeInteger(item.quantity) || Number(item.quantity) < 1 || Number(item.quantity) > 999) {
      throw new HttpError(400, "Each order line needs a product and a quantity from 1 to 999.");
    }
    return { productId: item.productId, quantity: Number(item.quantity) };
  });
  return { customerName, email, phone, shippingAddress, items };
}

export async function GET(request: Request) {
  try {
    await requireAdmin();
    const status = new URL(request.url).searchParams.get("status") ?? undefined;
    return Response.json(await listOrders(status), {
      headers: { "Cache-Control": "no-store" },
    });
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
      throw new HttpError(400, "Send valid order details.");
    }
    return Response.json(await createOrder(parseNewOrder(body)), { status: 201 });
  } catch (error) {
    return errorResponse(error);
  }
}
