"use client";
import { useState } from "react";
import { Check, ChevronDown, Folder } from "lucide-react";
import { unavailable, type Option } from "@/lib/contracts/tasks";
import { TaskPanel } from "./panel";
import ui from "../events/events.module.css";
import s from "./browse.module.css";

export function CategoryPicker({
  categories,
  value,
  original,
  invalid,
  change,
  manageHref,
}: {
  categories: Option[];
  value: string;
  original?: Option;
  invalid: boolean;
  change: (id: string) => void;
  manageHref: string;
}) {
  const [open, setOpen] = useState(false);
  const [text, setText] = useState("");
  const selected = categories.find((c) => c.id === value);
  const options = categories.filter(
    (c) =>
      !(invalid && c.id === value) &&
      c.name.toLowerCase().includes(text.trim().toLowerCase()),
  );
  function choice(c: Option) {
    return (
      <button
        type="button"
        className="flex min-h-11 w-full cursor-pointer items-center gap-2 rounded-lg px-2 text-left wrap-anywhere hover:bg-muted aria-pressed:bg-muted"
        key={c.id}
        aria-pressed={c.id === value}
        onClick={() => {
          change(c.id);
          setOpen(false);
        }}
      >
        {c.name}
        {c.id === value && <Check className="ml-auto shrink-0" size={17} />}
      </button>
    );
  }
  return (
    <div className={ui.field}>
      <label htmlFor="categoryId">
        Category{" "}
        <span className="font-normal text-muted-foreground">(optional)</span>
      </label>
      <TaskPanel
        title="Select Category"
        align="start"
        className={s.picker}
        open={open}
        onOpenChange={(next) => {
          setOpen(next);
          setText("");
        }}
        trigger={
          <button
            type="button"
            id="categoryId"
            aria-invalid={invalid}
            className="mt-1.5 flex min-h-11 w-full items-center gap-2 rounded-[9px] border border-[#d9cece] px-3 text-left font-normal wrap-anywhere aria-invalid:border-destructive"
          >
            <Folder size={17} className="shrink-0 text-primary" />
            {invalid
              ? "Category unavailable"
              : (selected?.name ??
                (value && original?.id === value
                  ? original.name + " (archived)"
                  : "Uncategorized"))}
            <ChevronDown size={16} className="ml-auto shrink-0" />
          </button>
        }
      >
        <input
          className={s.name}
          type="search"
          placeholder="Search categories"
          aria-label="Search categories"
          value={text}
          onChange={(e) => setText(e.target.value)}
        />
        <div className="min-h-0 overflow-y-auto overscroll-contain">
          {!text.trim() && choice({ id: "", name: "Uncategorized" })}
          {[true, false].map((defaults) => {
            const group = options.filter((c) => !!c.isDefault === defaults);
            return (
              group.length > 0 && (
                <section key={String(defaults)}>
                  <h3 className="mt-3 px-2 text-xs font-semibold tracking-wide text-muted-foreground uppercase">
                    {defaults ? "Default" : "Custom"} Categories
                  </h3>
                  {group.map(choice)}
                </section>
              )
            );
          })}
          {!options.length && text.trim() && (
            <p role="status" className="py-4">
              No matching categories.
            </p>
          )}
        </div>
        <a
          href={manageHref}
          onClick={() => setOpen(false)}
          className="mt-2 border-t pt-3 font-medium text-primary"
        >
          Manage Categories
        </a>
      </TaskPanel>
      {invalid && <small role="alert">{unavailable.categoryId}</small>}
    </div>
  );
}
