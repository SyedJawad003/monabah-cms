import { cookies } from "next/headers";
import { errorResponse, isRecord } from "@/lib/http";
import {
  configuredAdminPassword,
  createSessionToken,
  passwordMatches,
  SESSION_COOKIE,
  sessionTtlSeconds,
} from "@/lib/session";

export async function POST(request: Request) {
  try {
    let body: unknown;
    try {
      body = await request.json();
    } catch {
      return Response.json({ error: "Send a valid sign-in request." }, { status: 400 });
    }

    if (!isRecord(body) || typeof body.password !== "string") {
      return Response.json({ error: "Enter the administrator password." }, { status: 400 });
    }

    const expected = configuredAdminPassword();
    if (!passwordMatches(body.password, expected)) {
      return Response.json({ error: "The password is incorrect." }, { status: 401 });
    }

    (await cookies()).set(SESSION_COOKIE, createSessionToken(), {
      httpOnly: true,
      sameSite: "strict",
      secure: process.env.NODE_ENV === "production",
      path: "/",
      maxAge: sessionTtlSeconds,
    });
    return Response.json({ ok: true });
  } catch (error) {
    return errorResponse(error);
  }
}
