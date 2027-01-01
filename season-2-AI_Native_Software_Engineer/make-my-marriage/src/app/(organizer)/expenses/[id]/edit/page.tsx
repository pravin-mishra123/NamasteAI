import {
  ExpenseRecordPage,
  type RecordProps,
} from "@/features/expenses/record";
export const metadata = {
  title: "Edit Expense",
  robots: { index: false, follow: false },
};
export default function Page(props: RecordProps) {
  return <ExpenseRecordPage {...props} edit />;
}
