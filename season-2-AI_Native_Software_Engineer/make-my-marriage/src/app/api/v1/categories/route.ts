import { categoryRequest } from "@/server/http/task-categories";
function handle(request: Request) {
  return categoryRequest(request);
}
export { handle as GET, handle as POST };
