"use client";
import { useState, useEffect, useRef } from "react";
import { useRouter } from "next/navigation";
import { Search, SlidersHorizontal, X, RotateCcw } from "lucide-react";
import { Modal } from "./modal";
import { eventUrl, statusLabels } from "./time";
import { calendarUrl } from "./calendar-links";
import styles from "./manage.module.css";

export function Filters({
  query,
  status: initialStatus,
  date,
  listDate,
}: {
  query: string;
  status: string;
  date?: string;
  listDate?: string;
}) {
  const router = useRouter();
  const [status, setStatus] = useState(initialStatus);
  const [text, setText] = useState(query);
  const [draft, setDraft] = useState<string | null>(null);
  const input = useRef<HTMLInputElement>(null);
  const timer = useRef<ReturnType<typeof setTimeout> | undefined>(undefined);
  function navigate(term: string, filter: string) {
    const url = date
      ? calendarUrl(
          new URLSearchParams(window.location.search).get("date") || date,
          term.trim(),
          filter,
        )
      : eventUrl(term.trim(), filter, { calendarDate: listDate });
    router.replace(url, { scroll: false });
  }
  useEffect(() => () => clearTimeout(timer.current), []);
  function search(value: string) {
    setText(value);
    clearTimeout(timer.current);
    timer.current = setTimeout(() => {
      navigate(value, status);
    }, 400);
  }
  function apply(value: string, term = text) {
    clearTimeout(timer.current);
    setText(term);
    setStatus(value);
    setDraft(null);
    navigate(term, value);
  }
  return (
    <div className={styles.filters}>
      <div className={styles.search}>
        <Search size={18} />
        <input
          aria-label="Search events or venues"
          ref={input}
          type="text"
          value={text}
          maxLength={200}
          placeholder="Search events or venues..."
          onChange={(e) => search(e.target.value)}
          onKeyDown={(e) => {
            if (e.key === "Enter") apply(status);
          }}
        />
        {text && (
          <button
            aria-label="Clear search"
            onClick={() => {
              apply(status, "");
              input.current?.focus();
            }}
          >
            <X size={17} />
          </button>
        )}
      </div>
      <select
        className="hidden sm:block"
        aria-label="Event status"
        value={status}
        onChange={(e) => apply(e.target.value)}
      >
        <option value="">All statuses</option>
        {Object.entries(statusLabels).map(([key, label]) => (
          <option key={key} value={key}>
            {label}
          </option>
        ))}
      </select>
      <button
        className="flex items-center gap-1.5 sm:hidden"
        onClick={() => setDraft(status)}
      >
        <SlidersHorizontal size={16} />
        Filter{status ? " (1)" : ""}
      </button>
      {(text || status) && (
        <form
          id="reset-event-filters"
          action="/events"
          method="get"
          onSubmit={(e) => {
            e.preventDefault();
            apply("", "");
          }}
        >
          <button
            className="flex items-center gap-1.5 text-primary"
            type="submit"
          >
            <RotateCcw size={15} />
            Clear filters
          </button>
        </form>
      )}
      {draft !== null && (
        <Modal title="Filter Events" close={() => setDraft(null)}>
          <fieldset className="mt-5">
            <legend className="mb-2 font-semibold">Event Status</legend>
            {Object.entries({ "": "All statuses", ...statusLabels }).map(
              ([value, label]) => (
                <label
                  key={value}
                  className="flex justify-between border-b py-3"
                >
                  {label}
                  <input
                    className="accent-primary"
                    type="radio"
                    name="status"
                    checked={value === draft}
                    onChange={() => setDraft(value)}
                  />
                </label>
              ),
            )}
          </fieldset>
          <div className={styles.buttons}>
            <button onClick={() => setDraft("")}>Reset</button>
            <button className={styles.confirm} onClick={() => apply(draft)}>
              Apply Filters
            </button>
          </div>
        </Modal>
      )}
    </div>
  );
}
