"use client";
import { useState, type FormEvent } from "react";
import {
  ArrowLeft,
  Archive,
  Ellipsis,
  Folder,
  LockKeyhole,
  Pencil,
  Plus,
} from "lucide-react";
import { DropdownMenu as Menu } from "radix-ui";
import {
  categoryName,
  expenseCategoryName,
  categoryTag,
  type PlanningCategory,
} from "@/lib/contracts/categories";
import { redirectAfterSessionEnd } from "../auth/session-sync";
import { Modal } from "../events/modal";
import ui from "../events/events.module.css";
import d from "../events/manage.module.css";
import s from "../tasks/browse.module.css";
import styles from "../expenses/expenses.module.css";
import { Success, taskSuccess } from "../tasks/success";
type Action = "Add" | "Rename" | "Archive";
export function ManageCategories({
  rows,
  expense = false,
  current,
  weddingId,
  back,
}: {
  rows: PlanningCategory[] | null;
  expense?: boolean;
  current: string;
  weddingId: string;
  back: string;
}) {
  const [dialog, setDialog] = useState<{
    action: Action;
    row?: PlanningCategory;
  }>();
  const [name, setName] = useState("");
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);
  const [refresh, setRefresh] = useState(false);
  const [touched, touch] = useState(false);
  const [archived, showArchived] = useState(false);
  const [search, filter] = useState("");
  const visible =
    rows?.filter(
      (c) =>
        c.archived === archived &&
        c.name.toLowerCase().includes(search.trim().toLowerCase()),
    ) ?? [];
  const parsed = (expense ? expenseCategoryName : categoryName).safeParse(name);
  function actions(c: PlanningCategory) {
    return (
      <Menu.Root>
        <Menu.Trigger
          className={d.trigger}
          aria-label={"Actions for " + c.name}
        >
          <Ellipsis size={18} />
        </Menu.Trigger>
        <Menu.Portal>
          <Menu.Content className={d.menu} align="end" collisionPadding={10}>
            <Menu.Item onSelect={() => open("Rename", c)}>
              <Pencil />
              Rename Category
            </Menu.Item>
            <Menu.Item
              className="text-destructive"
              onSelect={() => open("Archive", c)}
            >
              <Archive />
              Archive Category
            </Menu.Item>
          </Menu.Content>
        </Menu.Portal>
      </Menu.Root>
    );
  }
  const archive = dialog?.action === "Archive";
  const row = dialog?.row;
  function open(action: Action, row?: PlanningCategory) {
    setDialog({ action, row });
    setName(row?.name ?? "");
    touch(false);
    setError("");
    setRefresh(false);
  }
  async function submit(e: FormEvent) {
    e.preventDefault();
    if (
      !dialog ||
      busy ||
      refresh ||
      (!archive && (!parsed.success || parsed.data === row?.name))
    )
      return;
    setBusy(true);
    setError("");
    try {
      const response = await fetch(
        "/api/v1/categories" + (row ? "/" + row.id : ""),
        {
          method: archive ? "DELETE" : row ? "PATCH" : "POST",
          headers: {
            "Content-Type": "application/json",
            "X-Expected-Account-Id": current,
            "X-Expected-Wedding-Id": weddingId,
            ...(row ? { "If-Match": categoryTag(row) } : {}),
          },
          body: archive
            ? undefined
            : JSON.stringify({
                name: parsed.data,
                kind: row ? undefined : expense ? "EXPENSE" : "TASK",
              }),
          signal: AbortSignal.timeout(15000),
        },
      );
      if (response.ok)
        return taskSuccess(
          "Category " +
            (archive ? "archived" : row ? "renamed" : "created") +
            " successfully.",
          location.href,
        );
      const { error } = await response.json();
      if (response.status === 401 || error.code === "PRECONDITION_FAILED")
        return redirectAfterSessionEnd("/access-check");
      setRefresh(
        response.status === 412 ||
          response.status === 404 ||
          response.status === 403,
      );
      setError(error.message);
    } catch {
      setError("We couldn’t save your category. Please try again.");
    } finally {
      setBusy(false);
    }
  }
  const add = (
    <button className={ui.primary} onClick={() => open("Add")}>
      <Plus size={18} />
      Add Category
    </button>
  );
  return (
    <div className={s.categories}>
      <Success />
      <a
        href={back}
        className="mb-5 inline-flex items-center gap-2 text-sm font-medium"
      >
        <ArrowLeft size={16} /> Back to {expense ? "Expenses" : "Tasks"}
      </a>
      <header className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h1>{expense ? "Manage Expense Categories" : "Manage Categories"}</h1>
          <p className="mt-2 text-muted-foreground">
            {expense
              ? "Organize your wedding spending with categories that work for you."
              : "Organize your wedding tasks with categories that work for your celebration."}
          </p>
        </div>
        {rows && add}
      </header>
      {!rows ? (
        <section role="alert">
          We couldn’t load your categories.{" "}
          <button className="underline" onClick={() => location.reload()}>
            Retry
          </button>
        </section>
      ) : expense ? (
        <section>
          <div className="mb-5 flex flex-wrap items-center justify-between gap-3">
            <div
              className={styles.switcher}
              role="group"
              aria-label="Category status"
            >
              {[false, true].map((flag) => (
                <button
                  key={String(flag)}
                  aria-pressed={archived === flag}
                  onClick={() => showArchived(flag)}
                >
                  {flag ? "Archived" : "Active"} Categories
                </button>
              ))}
            </div>
            <input
              type="search"
              className="min-h-11 min-w-0 flex-1 rounded-lg border px-3 sm:max-w-72"
              aria-label="Search categories"
              placeholder="Search categories"
              value={search}
              onChange={(e) => filter(e.target.value)}
            />
          </div>
          {archived && (
            <p className="mb-5 text-muted-foreground">
              Archived categories remain on existing expenses and can’t be
              selected for new ones.
            </p>
          )}
          {visible.length ? (
            <div className={styles.categoryTable}>
              <div className={styles.columnLabels}>
                <span>Category Name</span>
                <span>Type</span>
                <span>Expenses</span>
                <span>Actions</span>
              </div>
              {visible.map((c) => (
                <div key={c.id} className={styles.categoryRow}>
                  <div>
                    <span className={styles.badge} data-category={c.name}>
                      {c.name}
                    </span>
                  </div>
                  <span className="text-muted-foreground">
                    {c.isDefault ? "Default" : "Custom"}
                  </span>
                  <span>
                    {c.count} {c.count === 1 ? "expense" : "expenses"}
                  </span>
                  {c.archived ? (
                    <span className="text-muted-foreground">Archived</span>
                  ) : c.isDefault ? (
                    <span className="inline-flex items-center gap-1 text-xs text-muted-foreground">
                      <LockKeyhole size={14} />
                      Protected
                    </span>
                  ) : (
                    actions(c)
                  )}
                </div>
              ))}
            </div>
          ) : (
            <div className="py-10 text-center">
              <Folder size={32} className="mx-auto mb-3 text-primary" />
              <h2>
                {search ? "No matching categories" : "No archived categories"}
              </h2>
              <p className="mt-2 text-muted-foreground">
                {search
                  ? "Try adjusting your search."
                  : "Categories you archive will appear here."}
              </p>
            </div>
          )}
        </section>
      ) : (
        [true, false].map((defaults) => {
          const group = rows.filter((c) => c.isDefault === defaults);
          return (
            <section key={String(defaults)}>
              <h2>{defaults ? "Default" : "Custom"} Categories</h2>
              <p className="mt-1 mb-5 text-sm text-muted-foreground">
                {defaults
                  ? "These categories are provided to help you get started."
                  : "Create categories specific to your wedding preparations."}
              </p>
              {group.length ? (
                <ul>
                  {group.map((c) => (
                    <li key={c.id}>
                      <Folder size={18} />
                      <span>{c.name}</span>
                      <small>
                        {c.count} {c.count === 1 ? "task" : "tasks"}
                      </small>
                      {defaults ? (
                        <small className="flex items-center gap-1 rounded-full bg-muted px-2 py-1">
                          <LockKeyhole size={13} />
                          Default
                        </small>
                      ) : (
                        actions(c)
                      )}
                    </li>
                  ))}
                </ul>
              ) : (
                <div className="flex flex-col items-center gap-3 py-5 text-center">
                  <Folder className="text-primary" size={30} />
                  <strong>No custom categories yet</strong>
                  <p className="text-sm text-muted-foreground">
                    Create your own categories to organize wedding preparations
                    your way.
                  </p>
                  {add}
                </div>
              )}
            </section>
          );
        })
      )}
      {dialog && (
        <Modal
          title={
            archive
              ? "Archive category?"
              : dialog.action + (expense ? " Expense Category" : " Category")
          }
          description={
            expense
              ? archive
                ? `“${row?.name}” · ${row?.count} linked ${row?.count === 1 ? "expense" : "expenses"}. Existing expenses will keep this category. It will no longer be available when adding new expenses.`
                : row
                  ? "The updated name will appear on every expense using this category."
                  : "Create a category to organize your wedding expenses."
              : archive
                ? `“${row?.name}” will no longer be available for new assignments. Existing tasks keep this category (${row?.count} linked).`
                : row
                  ? "The updated name will appear on all tasks using this category."
                  : "Create a category to organize your wedding tasks."
          }
          busy={busy}
          close={() => setDialog(undefined)}
        >
          <form method="post" onSubmit={submit}>
            {!archive && (
              <label className="mt-5 block font-medium">
                Category Name *
                <input
                  className={s.name}
                  disabled={busy}
                  required
                  placeholder="Enter a category name"
                  value={name}
                  onChange={(e) => {
                    touch(true);
                    setError("");
                    setName(e.target.value);
                  }}
                  onBlur={() => touch(true)}
                />
                {expense && (
                  <small className="block text-right font-normal text-muted-foreground">
                    {name.length} / 50
                  </small>
                )}
              </label>
            )}
            {!archive && touched && !parsed.success && (
              <p role="alert" className="text-destructive">
                {name.trim()
                  ? expense
                    ? "Use at most 50 characters."
                    : "Please enter a shorter category name (80 characters maximum)."
                  : "Enter a category name."}
              </p>
            )}
            {error && (
              <p role="alert" className="mt-3 text-destructive">
                {error}
              </p>
            )}
            <div className={d.buttons}>
              <button
                type="button"
                data-safe={archive || undefined}
                disabled={busy}
                onClick={() => setDialog(undefined)}
              >
                Cancel
              </button>
              {refresh ? (
                <button
                  className={d.confirm}
                  type="button"
                  onClick={() => location.reload()}
                >
                  Refresh Categories
                </button>
              ) : (
                <button
                  type="submit"
                  className={archive ? d.danger : d.confirm}
                  disabled={
                    busy ||
                    (!archive && (!parsed.success || parsed.data === row?.name))
                  }
                >
                  {busy
                    ? "Saving…"
                    : error
                      ? "Retry"
                      : archive
                        ? "Archive Category"
                        : row
                          ? "Save Changes"
                          : expense
                            ? "Add Category"
                            : "Create Category"}
                </button>
              )}
            </div>
          </form>
        </Modal>
      )}
    </div>
  );
}
