import { ShieldCheck } from "lucide-react";
import { EventFrame, eventWorkspace } from "@/features/events/frame";
import ui from "@/features/events/events.module.css";
import { ManageCategories } from "@/features/categories/manage";
import {
  expenseBrowse,
  expensePath,
  type ExpenseParams,
} from "@/lib/contracts/expenses";
import { categories } from "@/server/modules/wedding/categories";
export const metadata = {
  title: "Manage Expense Categories",
  robots: { index: false, follow: false },
};
export default async function ExpenseCategories({
  searchParams,
}: {
  searchParams: Promise<ExpenseParams>;
}) {
  const { user, wedding } = await eventWorkspace();
  const back = expensePath("/expenses", expenseBrowse(await searchParams));
  return (
    <EventFrame expenses user={user} wedding={wedding}>
      {user.role === "ADMIN" ? (
        <ManageCategories
          expense
          key={user.id + wedding.id}
          rows={await categories(wedding.id, undefined, "EXPENSE", true).catch(
            () => null,
          )}
          current={user.id}
          weddingId={wedding.id}
          back={back}
        />
      ) : (
        <section className={ui.empty}>
          <ShieldCheck className="mb-3 text-primary" />
          <h1>Admin access required</h1>
          <p className="my-4">
            Only wedding Admins can manage expense categories. You can still use
            available categories when adding expenses.
          </p>
          <a className={ui.primary} href={back}>
            Back to Expenses
          </a>
        </section>
      )}
    </EventFrame>
  );
}
