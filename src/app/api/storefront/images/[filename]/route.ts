import { readFile } from "node:fs/promises";
import { resolve } from "node:path";
import { connection } from "next/server";
import { uploadsDir, listProducts } from "@/lib/db";

const filenamePattern =
  /^([0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12})\.(png|jpg|webp)$/;
const contentTypes: Record<string, string> = {
  png: "image/png",
  jpg: "image/jpeg",
  webp: "image/webp",
};

type RouteContext = { params: Promise<{ filename: string }> };

export async function GET(_request: Request, context: RouteContext) {
  await connection();
  const { filename } = await context.params;
  const match = filenamePattern.exec(filename);
  if (!match) return new Response(null, { status: 404 });

  const imageUrl = `/api/uploads/${filename}`;
  const isPublished = listProducts({ status: "active" }).some(
    (product) => product.imageUrl === imageUrl,
  );
  if (!isPublished) return new Response(null, { status: 404 });

  let bytes: Buffer;
  try {
    bytes = await readFile(resolve(uploadsDir, filename));
  } catch (error) {
    if (error instanceof Error && "code" in error && error.code === "ENOENT") {
      return new Response(null, { status: 404 });
    }
    throw error;
  }

  return new Response(new Uint8Array(bytes), {
    headers: {
      "Content-Type": contentTypes[match[2]],
      "Cache-Control": "public, max-age=60, stale-while-revalidate=300",
      "X-Content-Type-Options": "nosniff",
    },
  });
}
