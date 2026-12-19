import { NextResponse, type NextRequest } from "next/server";
import {
  cookieName,
  sessionCookieOptions,
  revokeSession,
  validOrigin,
  findAccount,
} from "@/server/auth/session";
import { responses } from "@/server/http/json";

export async function POST(request: NextRequest) {
  const { fail, unavailable } = responses();
  try {
    if (!validOrigin(request)) return fail(403, "FORBIDDEN", "Invalid origin.");
    const token = request.cookies.get(cookieName)?.value;
    const response =
      token && (await findAccount(token))
        ? new NextResponse(null, {
            status: 204,
            headers: {
              "Cache-Control": "no-store",
              "X-Request-Id": crypto.randomUUID(),
            },
          })
        : fail(401, "INVALID_SESSION", "Sign in to continue.");
    if (token && response.ok) await revokeSession(token);
    response.cookies.set(cookieName, "", {
      ...sessionCookieOptions,
      maxAge: 0,
    });
    return response;
  } catch {
    return unavailable();
  }
}
