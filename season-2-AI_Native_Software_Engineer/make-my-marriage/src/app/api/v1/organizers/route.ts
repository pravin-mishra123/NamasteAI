import { organizers } from "@/server/modules/organizers/http";
export function GET(request: Request) {
  return organizers(request, "list");
}
