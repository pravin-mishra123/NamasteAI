import { TaskPage, type TaskRoute } from "@/features/tasks/task-page";
export const metadata = {
  title: "Edit Task",
  robots: { index: false, follow: false },
};
export default function Edit(props: TaskRoute) {
  return <TaskPage {...props} edit />;
}
