import { isAuthenticated } from "@/lib/session";
import { HttpError } from "@/lib/errors";

export { HttpError };

export async function requireAdmin() {
  if (!(await isAuthenticated())) {
    throw new HttpError(401, "Your session has expired. Please sign in again.");
  }
}

export function errorResponse(error: unknown) {
  if (error instanceof HttpError) {
    return Response.json({ error: error.message }, { status: error.status });
  }

  console.error("CMS request failed:", error);
  return Response.json({ error: "The request could not be completed." }, { status: 500 });
}

export function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null && !Array.isArray(value);
}
