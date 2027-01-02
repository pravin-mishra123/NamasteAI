"use client";
import { Tooltip } from "radix-ui";
import { useState, useMemo } from "react";
import { ChevronLeft, ChevronRight } from "lucide-react";
import {
  historyPath,
  reportPath,
  rupees,
  type ReportQuery,
} from "@/lib/contracts/expenses";
import { periods, dateText } from "./periods";
import controls from "@/components/ui/switcher.module.css";
import s from "./analytics.module.css";
import { amountInWords } from "./words";

function expenseCount(count: number) {
  return count + (count === 1 ? " expense" : " expenses");
}

export function Trend({
  days,
  query: q,
}: {
  days: { id: string; count: number; paise: string }[];
  query: ReportQuery;
}) {
  const series = useMemo(() => periods(days, q), [days, q]);
  const [offset, setOffset] = useState(0);
  const [selected, select] = useState<string>();
  const activeOffset = offset >= series.length ? 0 : offset;
  const end = series.length - activeOffset;
  const start = Math.max(0, end - 12);
  const points = Array.from({ length: end - start }, (_, i) =>
    series.at(start + i),
  );
  const peak = points.reduce(
    (v, p) => (BigInt(p.paise) > BigInt(v) ? p.paise : v),
    "0",
  );
  const max = Math.max(1, Number(peak));
  const x = (i: number) => ((i + 0.5) * 100) / points.length;
  const y = (amount: string) => 94 - (Number(amount) / max) * 86;
  const line = points.map((p, i) => x(i) + "," + y(p.paise)).join(" ");
  const point = points.find((p) => p.start === selected);
  function step(n: number) {
    setOffset(n);
    select(undefined);
  }
  return (
    <section className={s.card}>
      <div className={s.row}>
        <h3>Spending Over Time</h3>
        <nav aria-label="Trend interval" className={controls.switcher}>
          {(["daily", "weekly", "monthly"] as const).map((interval) => (
            <a
              key={interval}
              className="capitalize"
              aria-current={
                (q.interval ?? "monthly") === interval ? "page" : undefined
              }
              href={reportPath({ ...q, interval }) + "#trend"}
            >
              {interval}
            </a>
          ))}
        </nav>
      </div>
      <div className={s.row}>
        <small>
          {dateText(points[0].start)} – {dateText(points.at(-1)!.end)}
        </small>
        {series.length > 12 && (
          <div className="flex">
            <button
              aria-label="Earlier dates"
              className="p-3"
              disabled={!start}
              onClick={() => step(activeOffset + 12)}
            >
              <ChevronLeft size={17} />
            </button>
            <button
              aria-label="Later dates"
              disabled={!activeOffset}
              className="p-3"
              onClick={() => step(activeOffset - 12)}
            >
              <ChevronRight size={17} />
            </button>
          </div>
        )}
      </div>
      <div className={s.plot}>
        <small className="absolute -top-3 left-0">{rupees(peak)}</small>
        <svg
          aria-hidden="true"
          viewBox="0 0 100 100"
          preserveAspectRatio="none"
        >
          <defs>
            <linearGradient id="area" x1="0" y1="0" x2="0" y2="1">
              <stop stopColor="#702d43" stopOpacity=".17" />
              <stop offset="1" stopColor="#702d43" stopOpacity="0" />
            </linearGradient>
          </defs>
          {[8, 36, 65, 94].map((y) => (
            <line
              key={y}
              x2="100"
              y1={y}
              y2={y}
              stroke="#ddd5d2"
              strokeDasharray="4 4"
              vectorEffect="non-scaling-stroke"
            />
          ))}
          <polygon
            points={x(0) + ",94 " + line + " " + x(points.length - 1) + ",94"}
            fill="url(#area)"
          />
          <polyline
            points={line}
            stroke="#702d43"
            fill="none"
            strokeWidth="2.5"
            vectorEffect="non-scaling-stroke"
          />
        </svg>
        <Tooltip.Provider delayDuration={150}>
          {points.map((p, i) => {
            const label =
              p.label + ", " + rupees(p.paise) + ", " + expenseCount(p.count);
            return (
              <Tooltip.Root key={p.start}>
                <Tooltip.Trigger asChild>
                  <button
                    type="button"
                    aria-pressed={selected === p.start}
                    aria-label={label}
                    onClick={() => select(p.start)}
                  >
                    <i style={{ top: y(p.paise) + "%" }} />
                    {(i === 0 ||
                      i === points.length - 1 ||
                      points.length <= 4 ||
                      (i % Math.ceil(points.length / 4) === 0 &&
                        i < points.length - 2)) && <span>{p.label}</span>}
                  </button>
                </Tooltip.Trigger>
                <Tooltip.Portal>
                  <Tooltip.Content
                    sideOffset={4}
                    collisionPadding={12}
                    className="z-50 max-w-[80vw] rounded-lg bg-primary px-3 py-2 text-xs text-white shadow-md"
                  >
                    {label}
                  </Tooltip.Content>
                </Tooltip.Portal>
              </Tooltip.Root>
            );
          })}
        </Tooltip.Provider>
      </div>
      <div className={s.tip} aria-live="polite">
        {point ? (
          <>
            <div>
              <strong>
                {q.interval === "weekly"
                  ? dateText(point.start) + " – " + dateText(point.end)
                  : point.label}{" "}
                · {rupees(point.paise)}
              </strong>
              <small>
                {amountInWords(point.paise)} · {expenseCount(point.count)}
              </small>
            </div>
            {point.count > 0 && (
              <a href={historyPath(q, { start: point.start, end: point.end })}>
                View Expenses →
              </a>
            )}
          </>
        ) : (
          <small>
            Select a point to see the amount and expenses for that period.
          </small>
        )}
      </div>
    </section>
  );
}
