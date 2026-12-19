import type { NextRequest } from "next/server";
import { cookieName } from "@/server/auth/session";
import { authenticate } from "@/server/http/authenticate";
export function POST(request: NextRequest) {
  return authenticate(request, "login", request.cookies.get(cookieName)?.value);
}
