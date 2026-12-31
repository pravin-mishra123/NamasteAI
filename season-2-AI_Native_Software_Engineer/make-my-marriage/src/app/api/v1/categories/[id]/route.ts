import { categoryRequest } from "@/server/http/task-categories";
async function handle(
  request: Request,
  { params }: { params: Promise<{ id: string }> },
) {
  return categoryRequest(request, (await params).id);
}
export { handle as GET, handle as PATCH, handle as DELETE };
