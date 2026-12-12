import { randomUUID } from "node:crypto";
import { put } from "@vercel/blob";
import { errorResponse, HttpError, requireAdmin } from "@/lib/http";

const MAX_IMAGE_BYTES = 5 * 1024 * 1024;

function imageExtension(bytes: Buffer) {
  if (bytes.length >= 8 && bytes.subarray(0, 8).equals(Buffer.from([137, 80, 78, 71, 13, 10, 26, 10]))) return "png";
  if (bytes.length >= 3 && bytes[0] === 0xff && bytes[1] === 0xd8 && bytes[2] === 0xff) return "jpg";
  if (bytes.length >= 12 &&
      bytes.toString("ascii", 0, 4) === "RIFF" &&
      bytes.toString("ascii", 8, 12) === "WEBP") return "webp";
  return null;
}

export async function POST(request: Request) {
  try {
    await requireAdmin();
    let form: FormData;
    try {
      form = await request.formData();
    } catch {
      throw new HttpError(400, "Choose a valid image file.");
    }
    const file = form.get("file");
    if (!(file instanceof File)) throw new HttpError(400, "Choose a product image.");
    if (file.size < 1 || file.size > MAX_IMAGE_BYTES) throw new HttpError(400, "Image size must be under 5 MB.");

    const bytes = Buffer.from(await file.arrayBuffer());
    const extension = imageExtension(bytes);
    if (!extension) throw new HttpError(400, "Use a JPEG, PNG, or WebP image.");
    const token = process.env.BLOB_READ_WRITE_TOKEN;
    if (!token) throw new Error("BLOB_READ_WRITE_TOKEN is not configured for the MONABAH CMS.");
    const filename = `${randomUUID()}.${extension}`;
    const blob = await put(filename, bytes, {
      access: "public",
      addRandomSuffix: false,
      contentType: extension === "jpg" ? "image/jpeg" : `image/${extension}`,
      token,
    });
    return Response.json({ imageUrl: blob.url }, { status: 201 });
  } catch (error) {
    return errorResponse(error);
  }
}
