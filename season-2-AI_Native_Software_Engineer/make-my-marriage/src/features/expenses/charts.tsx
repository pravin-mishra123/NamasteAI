import type { ExpenseSummary } from "@/server/modules/expenses/summary";
import {
  reportPath,
  historyPath,
  rupees,
  type ReportQuery,
} from "@/lib/contracts/expenses";
import s from "./analytics.module.css";

type Group = ExpenseSummary["categories"][number] & { date?: string };
type Kind = "categories" | "events";
const colors = [
  "#702d43",
  "#b56576",
  "#c9a96e",
  "#4a7c7e",
  "#9b89b3",
  "#56739c",
  "#ac6236",
];
function percent(row: Group, total: string) {
  return (Number(row.paise) / Number(total)) * 100;
}
function label(row: Group, total: string) {
  return (
    row.name +
    " · " +
    rupees(row.paise) +
    " · " +
    percent(row, total).toFixed(1) +
    "% · " +
    row.count +
    (row.count === 1 ? " expense" : " expenses")
  );
}
function selection(kind: Kind, row: Group) {
  return kind === "categories" ? { categoryId: row.id } : { eventId: row.id };
}
function drillDown(query: ReportQuery, kind: Kind, row: Group) {
  const field = kind === "categories" ? "categoryId" : "eventId";
  if (query[field] === row.id) return historyPath(query);
  return reportPath({ ...query, [field]: row.id, breakdown: undefined });
}
function Ring({
  rows,
  total,
  query,
}: {
  rows: Group[];
  total: string;
  query: ReportQuery;
}) {
  const segments: { row: Group; size: number; start: number }[] = [];
  let position = 0;
  for (const row of rows) {
    const size = percent(row, total);
    segments.push({ row, size, start: position });
    position += size;
  }
  return (
    <div className={s.ring}>
      <svg viewBox="0 0 100 100" aria-label="Category distribution">
        {segments.map(({ row: r, size, start }, i) => {
          return (
            <a
              key={r.id}
              href={drillDown(query, "categories", r)}
              aria-label={label(r, total)}
            >
              <title>{label(r, total)}</title>
              <circle
                cx="50"
                cy="50"
                r="42"
                strokeWidth="14"
                fill="none"
                pathLength="100"
                stroke={colors[i % colors.length]}
                strokeDasharray={size + " " + (100 - size)}
                strokeDashoffset={-start}
                transform="rotate(-90 50 50)"
              />
            </a>
          );
        })}
      </svg>
      <div>
        Total Spent<strong>{rupees(total)}</strong>
      </div>
    </div>
  );
}
export function Bars({
  rows,
  total,
  query,
  kind,
}: {
  rows: Group[];
  total: string;
  query: ReportQuery;
  kind: Kind;
}) {
  return (
    <div className={s.bars}>
      {rows.map((r, i) => (
        <a
          key={r.id}
          href={drillDown(query, kind, r)}
          aria-label={label(r, total)}
        >
          <div className={s.row}>
            <span>{r.name}</span>
            <b>
              {rupees(r.paise)}
              {kind === "categories" &&
                " · " + percent(r, total).toFixed(1) + "%"}
            </b>
          </div>
          <div className={s.track}>
            <div
              style={{
                width: percent(r, total) + "%",
                background: colors[i % colors.length],
              }}
            />
          </div>
          <small>
            {rupees(r.paise)} · {r.count}{" "}
            {r.count === 1 ? "expense" : "expenses"} ·{" "}
            {percent(r, total).toFixed(1)}%
          </small>
        </a>
      ))}
    </div>
  );
}
export function Distribution({
  data,
  kind,
  query: q,
}: {
  data: ExpenseSummary;
  kind: Kind;
  query: ReportQuery;
}) {
  const rows: Group[] = data[kind],
    total = data.totalPaise,
    category = kind === "categories";
  const full = q.breakdown === kind;
  const title = category ? "Category" : "Event";
  return (
    <section className={s.card}>
      <div className={s.row}>
        <h3>{full ? title + " Distribution" : "Spending by " + title}</h3>
        {!full && (
          <a href={reportPath({ ...q, breakdown: kind })}>View Breakdown →</a>
        )}
      </div>
      {category ? (
        <div className={s.distribution}>
          <Ring rows={rows} total={total} query={q} />
          <div className={s.legend}>
            {rows.map((r, i) => (
              <a
                key={r.id}
                href={drillDown(q, "categories", r)}
                aria-label={label(r, total)}
              >
                <i style={{ background: colors[i % colors.length] }} />
                <span>{r.name}</span>
                <b>
                  {rupees(r.paise)}{" "}
                  <span>({percent(r, total).toFixed(1)}%)</span>
                </b>
                <small>
                  {rupees(r.paise)} · {r.count}{" "}
                  {r.count === 1 ? "expense" : "expenses"} ·{" "}
                  {percent(r, total).toFixed(1)}%
                </small>
              </a>
            ))}
          </div>
        </div>
      ) : (
        <Bars rows={rows} query={q} total={total} kind={kind} />
      )}
      {full && (
        <div className={s.table}>
          <div className={s.group}>
            <span>{title}</span>
            <span>Expenses</span>
            <span>Total expenditure</span>
            <span>Share</span>
            <span>Action</span>
          </div>
          {rows.map((r, i) => (
            <div key={r.id} className={s.group}>
              <strong>
                {r.name}
                {r.date && !r.name.includes(r.date) && <small>{r.date}</small>}
              </strong>
              <span>
                {r.count}
                <span className={s.mobile}>
                  {" "}
                  {r.count === 1 ? "expense" : "expenses"}
                </span>
              </span>
              <b>{rupees(r.paise)}</b>
              <div>
                {percent(r, total).toFixed(1)}%
                <div className={s.track}>
                  <div
                    style={{
                      width: percent(r, total) + "%",
                      background: colors[i % colors.length],
                    }}
                  />
                </div>
              </div>
              <a href={historyPath(q, selection(kind, r))}>View Expenses</a>
            </div>
          ))}
        </div>
      )}
    </section>
  );
}
