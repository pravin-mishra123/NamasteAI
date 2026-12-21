import { organizers } from "@/server/modules/organizers/http";
export function GET(request: Request) {
  return organizers(request, "history");
}
export function POST(request: Request) {
  return organizers(request, "create");
}
