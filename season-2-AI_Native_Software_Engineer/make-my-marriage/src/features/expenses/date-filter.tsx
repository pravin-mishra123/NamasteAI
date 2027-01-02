"use client";
import { useState, useRef } from "react";
import { CalendarDays } from "lucide-react";
import {
  reportPath,
  summaryQuery,
  type ReportQuery,
} from "@/lib/contracts/expenses";
import { dates, dateText } from "./periods";
import ui from "../events/events.module.css";
import s from "./analytics.module.css";
export function DateFilter({
  query: q,
  today,
}: {
  query: ReportQuery;
  today: string;
}) {
  const presets = dates(today);
  const current = presets.find((p) => p.start === q.start && p.end === q.end);
  const [error, setError] = useState("");
  const modal = useRef<HTMLDialogElement>(null);
  const all = reportPath({ ...q, start: undefined, end: undefined });
  const custom = [q.start && dateText(q.start), q.end && dateText(q.end)]
    .filter(Boolean)
    .join(" – ");
  return (
    <div className={s.filter}>
      <label>
        <CalendarDays size={16} />
        <select
          aria-label="Analytics date range"
          value={current?.name ?? "custom"}
          onChange={(e) => {
            const p = presets.find((p) => p.name === e.target.value);
            if (p)
              window.location.assign(
                reportPath({ ...q, start: p.start, end: p.end }),
              );
            else {
              setError("");
              modal.current?.showModal();
            }
          }}
        >
          {presets.map((p) => (
            <option key={p.name}>{p.name}</option>
          ))}
          {!current && (
            <option value="custom" disabled>
              {custom}
            </option>
          )}
          <option value="choose">Custom Range</option>
        </select>
      </label>
      {custom && <a href={all}>Reset</a>}
      <dialog ref={modal} aria-labelledby="range-title" className={s.modal}>
        <form
          method="get"
          noValidate
          onSubmit={(e) => {
            e.preventDefault();
            const form = new FormData(e.currentTarget);
            const start = String(form.get("start")),
              end = String(form.get("end"));
            if (
              !start ||
              !end ||
              !summaryQuery.safeParse({ start, end }).success
            )
              return setError(
                "Enter both dates. The end date must be on or after the start date.",
              );
            window.location.assign(reportPath({ ...q, start, end }));
          }}
        >
          <h2 id="range-title">Custom Date Range</h2>
          <label>
            Start date
            <input name="start" type="date" required defaultValue={q.start} />
          </label>
          <label>
            End date
            <input name="end" type="date" required defaultValue={q.end} />
          </label>
          {error && (
            <p role="alert" className="text-red-700">
              {error}
            </p>
          )}
          <div className={s.row}>
            <a href={all}>Clear</a>
            <button type="button" onClick={() => modal.current?.close()}>
              Cancel
            </button>
            <button className={ui.primary}>Apply Date Range</button>
          </div>
        </form>
      </dialog>
    </div>
  );
}
