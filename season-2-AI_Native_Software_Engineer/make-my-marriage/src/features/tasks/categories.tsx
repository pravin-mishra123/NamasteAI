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
  categoryTag,
  type TaskCategory,
} from "@/lib/contracts/tasks";
import { redirectAfterSessionEnd } from "../auth/session-sync";
import { Modal } from "../events/modal";
import ui from "../events/events.module.css";
import d from "../events/manage.module.css";
import s from "./browse.module.css";
import { Success, taskSuccess } from "./success";
type Action = "Add" | "Rename" | "Archive";
export function ManageCategories({
  rows,
  current,
  weddingId,
  back,
}: {
  rows: TaskCategory[] | null;
  current: string;
  weddingId: string;
  back: string;
}) {
  const [dialog, setDialog] = useState<{
    action: Action;
    row?: TaskCategory;
  }>();
  const [name, setName] = useState("");
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);
  const [refresh, setRefresh] = useState(false);
  const [touched, touch] = useState(false);
  const parsed = categoryName.safeParse(name);
  const archive = dialog?.action === "Archive";
  const row = dialog?.row;
  function open(action: Action, row?: TaskCategory) {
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
                kind: row ? undefined : "TASK",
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
      setRefresh(response.status === 412 || response.status === 404);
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
        <ArrowLeft size={16} /> Back to Tasks
      </a>
      <header className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h1>Manage Categories</h1>
          <p className="mt-2 text-muted-foreground">
            Organize your wedding tasks with categories that work for your
            celebration.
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
                        <Menu.Root>
                          <Menu.Trigger
                            className={d.trigger}
                            aria-label={"Actions for " + c.name}
                          >
                            <Ellipsis size={18} />
                          </Menu.Trigger>
                          <Menu.Portal>
                            <Menu.Content
                              className={d.menu}
                              align="end"
                              collisionPadding={10}
                            >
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
          title={archive ? "Archive category?" : dialog.action + " Category"}
          description={
            archive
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
              </label>
            )}
            {!archive && touched && !parsed.success && (
              <p role="alert" className="text-destructive">
                {name.trim()
                  ? "Please enter a shorter category name (80 characters maximum)."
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
