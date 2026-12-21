import { organizers } from "@/server/modules/organizers/http";
export async function POST(
  request: Request,
  { params }: { params: Promise<{ id: string }> },
) {
  return organizers(request, "resend", (await params).id);
}
