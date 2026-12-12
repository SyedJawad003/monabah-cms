import { connection } from "next/server";
import { getProductBlobUrlByFilename } from "@/lib/db";
import { errorResponse } from "@/lib/http";

const filenamePattern =
  /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}\.(?:png|jpg|webp)$/;

type RouteContext = { params: Promise<{ filename: string }> };

export async function GET(_request: Request, context: RouteContext) {
  try {
    await connection();
    const { filename } = await context.params;
    if (!filenamePattern.test(filename)) return new Response(null, { status: 404 });
    const imageUrl = await getProductBlobUrlByFilename(filename, true);
    if (!imageUrl) return new Response(null, { status: 404 });

    return new Response(null, {
      status: 307,
      headers: {
        Location: imageUrl,
        "Cache-Control": "public, max-age=60, stale-while-revalidate=300",
      },
    });
  } catch (error) {
    return errorResponse(error);
  }
}
