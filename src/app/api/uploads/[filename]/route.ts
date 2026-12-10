import { readFile } from "node:fs/promises";
import { resolve } from "node:path";
import { uploadsDir } from "@/lib/db";
import { errorResponse, HttpError, requireAdmin } from "@/lib/http";

type RouteContext = { params: Promise<{ filename: string }> };
const contentTypes: Record<string, string> = {
  png: "image/png",
  jpg: "image/jpeg",
  webp: "image/webp",
};

export async function GET(_request: Request, context: RouteContext) {
  try {
    await requireAdmin();
    const { filename } = await context.params;
    const match = /^([0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12})\.(png|jpg|webp)$/.exec(filename);
    if (!match) throw new HttpError(404, "Image not found.");
    const bytes = await readFile(resolve(uploadsDir, filename));
    return new Response(new Uint8Array(bytes), {
      headers: {
        "Content-Type": contentTypes[match[2]],
        "Cache-Control": "private, no-store",
        "X-Content-Type-Options": "nosniff",
      },
    });
  } catch (error) {
    if (error instanceof Error && "code" in error && error.code === "ENOENT") {
      return Response.json({ error: "Image not found." }, { status: 404 });
    }
    return errorResponse(error);
  }
}
