import { authenticate } from "@/server/http/authenticate";
export function POST(request: Request) {
  return authenticate(request, "signup");
}
