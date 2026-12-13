import { errorResponse, HttpError, requireAdmin } from "@/lib/http";
import { importProducts } from "@/lib/db";
import { parseProductInput } from "@/lib/product-input";
import { parseProductsCsv } from "@/lib/products-csv";

const maxFileSize = 5 * 1024 * 1024;

function slugify(value: string) {
  return value
    .normalize("NFKD")
    .replace(/[\u0300-\u036f]/g, "")
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-|-$/g, "")
    .slice(0, 100)
    .replace(/-$/g, "");
}

function productStatus(value: string) {
  const status = value.trim().toLowerCase();
  if (!status || ["1", "yes", "true", "publish", "published", "active"].includes(status)) return "active";
  if (["0", "-1", "no", "false", "draft", "private", "pending"].includes(status)) return "draft";
  return status;
}

function duplicateIssues(rows: { lineNumber: number; sku: string; slug: string }[]) {
  const issues: { lineNumber: number; message: string }[] = [];
  for (const field of ["sku", "slug"] as const) {
    const groups = new Map<string, number[]>();
    for (const row of rows) {
      const key = row[field].toLowerCase();
      const lines = groups.get(key) ?? [];
      lines.push(row.lineNumber);
      groups.set(key, lines);
    }
    for (const lines of groups.values()) {
      if (lines.length > 1) {
        for (const lineNumber of lines) {
          issues.push({ lineNumber, message: `Duplicate ${field.toUpperCase()} in this CSV (rows ${lines.join(", ")}).` });
        }
      }
    }
  }
  return issues;
}

export async function POST(request: Request) {
  try {
    await requireAdmin();
    const contentLength = Number(request.headers.get("content-length") ?? 0);
    if (Number.isFinite(contentLength) && contentLength > maxFileSize + 64 * 1024) {
      throw new HttpError(413, "Choose a CSV file smaller than 5 MB.");
    }

    const formData = await request.formData();
    const file = formData.get("file");
    if (!(file instanceof File)) throw new HttpError(400, "Choose a CSV file to import.");
    if (file.size > maxFileSize) throw new HttpError(413, "Choose a CSV file smaller than 5 MB.");

    let rows;
    try {
      rows = parseProductsCsv(await file.text());
    } catch (error) {
      throw new HttpError(400, error instanceof Error ? error.message : "Could not read this CSV file.");
    }

    const parsed: { lineNumber: number; input: ReturnType<typeof parseProductInput> }[] = [];
    const issues: { lineNumber: number; message: string }[] = [];
    for (const row of rows) {
      const category = row.values.category.split(/[|,]/, 1)[0].split(">")[0].trim();
      const imageUrl = row.values.image.split(/\s*(?:\||,)\s*/, 1)[0].trim();
      const rawPrice = row.values.regularPrice.trim();
      const rawStock = row.values.stock.trim();
      const price = Number(rawPrice);
      const stock = Number(rawStock);
      if (!/^\d+(?:\.\d{1,2})?$/.test(rawPrice) || !Number.isSafeInteger(Math.round(price * 100))) {
        issues.push({ lineNumber: row.lineNumber, message: "Regular price must be a non-negative PKR amount with up to 2 decimal places." });
        continue;
      }
      if (!/^\d+$/.test(rawStock) || !Number.isSafeInteger(stock)) {
        issues.push({ lineNumber: row.lineNumber, message: "Stock must be a non-negative whole number." });
        continue;
      }

      try {
        const name = row.values.name.trim();
        parsed.push({
          lineNumber: row.lineNumber,
          input: parseProductInput({
            name,
            sku: row.values.sku,
            slug: row.values.slug.trim() || slugify(name),
            category,
            description: row.values.description,
            priceCents: Math.round(price * 100),
            stock,
            status: productStatus(row.values.status),
            imageUrl,
          }),
        });
      } catch (error) {
        issues.push({
          lineNumber: row.lineNumber,
          message: error instanceof Error ? error.message : "Product details are invalid.",
        });
      }
    }

    issues.push(...duplicateIssues(parsed.map(({ lineNumber, input }) => ({
      lineNumber,
      sku: input.sku,
      slug: input.slug,
    }))));
    if (issues.length) {
      return Response.json({
        error: `No products were imported. Fix the ${issues.length} CSV validation issue${issues.length === 1 ? "" : "s"} and try again.`,
        issues: issues.slice(0, 50),
      }, { status: 400 });
    }

    const result = await importProducts(parsed.map(({ input }) => input));
    return Response.json(result);
  } catch (error) {
    return errorResponse(error);
  }
}
