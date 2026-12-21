import { join } from "@/server/modules/organizers/join";
export function POST(request: Request) {
  return join(request, false);
}
