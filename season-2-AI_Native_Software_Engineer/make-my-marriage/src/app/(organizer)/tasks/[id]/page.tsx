import { TaskPage, type TaskRoute } from "@/features/tasks/task-page";
export const metadata = {
  title: "Task Details",
  robots: { index: false, follow: false },
};
export default function Details(props: TaskRoute) {
  return <TaskPage {...props} />;
}
