import { getProductBlobUrlByFilename } from "@/lib/db";
import { errorResponse, HttpError, requireAdmin } from "@/lib/http";

type RouteContext = { params: Promise<{ filename: string }> };

export async function GET(_request: Request, context: RouteContext) {
  try {
    await requireAdmin();
    const { filename } = await context.params;
    if (!/^([0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12})\.(png|jpg|webp)$/.test(filename)) {
      throw new HttpError(404, "Image not found.");
    }
    const imageUrl = await getProductBlobUrlByFilename(filename);
    if (!imageUrl) throw new HttpError(404, "Image not found.");
    return new Response(null, {
      status: 307,
      headers: {
        Location: imageUrl,
        "Cache-Control": "private, no-store",
      },
    });
  } catch (error) {
    return errorResponse(error);
  }
}
