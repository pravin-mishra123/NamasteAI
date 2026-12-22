import { organizers } from "@/server/modules/organizers/http";
export async function PATCH(
  request: Request,
  { params }: { params: Promise<{ id: string }> },
) {
  return organizers(request, "role", (await params).id);
}
export async function DELETE(
  request: Request,
  { params }: { params: Promise<{ id: string }> },
) {
  return organizers(request, "remove", (await params).id);
}
