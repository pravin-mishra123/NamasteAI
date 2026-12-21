import { organizers } from "@/server/modules/organizers/http";
export async function DELETE(
  request: Request,
  { params }: { params: Promise<{ id: string }> },
) {
  return organizers(request, "revoke", (await params).id);
}
