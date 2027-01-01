import { EventFrame, eventWorkspace } from "@/features/events/frame";
import { expenseCategories } from "@/server/modules/expenses/service";
import { AddExpense } from "@/features/expenses/add-expense";
import { expenseQuery } from "@/lib/contracts/expenses";
import { Temporal } from "@js-temporal/polyfill";
export const metadata = {
  title: "Add Expense",
  robots: { index: false, follow: false },
};
export default async function NewExpense({
  searchParams,
}: {
  searchParams: Promise<Record<string, string | string[] | undefined>>;
}) {
  const { user, wedding } = await eventWorkspace();
  const categories = await expenseCategories(wedding.id).catch(() => null);
  const page =
    expenseQuery.safeParse({ page: (await searchParams).page }).data?.page ?? 1;
  return (
    <EventFrame expenses user={user} wedding={wedding}>
      {categories ? (
        <AddExpense
          admin={user.role === "ADMIN"}
          key={user.id + wedding.id}
          current={user.id}
          name={user.name}
          weddingId={wedding.id}
          timezone={wedding.timezone}
          today={Temporal.Now.plainDateISO(wedding.timezone).toString()}
          categories={categories}
          back={page === 1 ? "/expenses" : "/expenses?page=" + page}
        />
      ) : (
        <p role="alert">
          Couldn’t load expense categories.{" "}
          <a className="underline" href={"/expenses/new?page=" + page}>
            Try Again
          </a>
        </p>
      )}
    </EventFrame>
  );
}
