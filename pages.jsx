import React, { useState, useEffect } from "react";
import {
  House,
  History,
  ChartPie,
  Search,
  Pencil,
  Trash2,
  ChevronRight,
} from "lucide-react";
import { dateError, today, slots } from "./shared";
const pages = {
  overview: ["Overview", House],
  history: ["History", History],
  reports: ["Reports", ChartPie],
};
function current() {
  const [name, query] = location.hash.slice(2).split("?");
  const params = new URLSearchParams(query);
  const day = params.get("day"),
    period = params.get("period");
  return {
    section: Object.hasOwn(pages, name) ? name : "overview",
    day: dateError(day) ? today() : day,
    period: ["mtd", "previous"].includes(period) ? period : "daily",
  };
}
export function href(section, day, period) {
  return "#/" + section + "?" + new URLSearchParams({ day, period });
}
export function usePage() {
  const [page, setPage] = useState(current);
  useEffect(() => {
    function change() {
      setPage(current());
    }
    window.addEventListener("hashchange", change);
    return () => window.removeEventListener("hashchange", change);
  }, []);
  useEffect(() => {
    document.title = pages[page.section][0] + " · Sweety";
    window.scrollTo(0, 0);
  }, [page.section]);
  return page;
}
export function Navigation({ section, day, period }) {
  return (
    <div role="navigation" aria-label="Main" className="dock">
      {Object.entries(pages).map(([id, [label, Icon]]) => (
        <a
          key={id}
          href={href(id, day, period)}
          aria-label={label}
          aria-current={section === id ? "page" : undefined}
          onClick={() => {
            if (id === section) window.scrollTo(0, 0);
          }}
        >
          <Icon />
          <span>{label}</span>
        </a>
      ))}
    </div>
  );
}
export function OverviewLinks({ day, period }) {
  return (
    <div className="links">
      <a href={href("history", day, period)}>
        <History />
        Reading history
        <ChevronRight />
      </a>
      <a href={href("reports", day, period)}>
        <ChartPie />
        Detailed reports
        <ChevronRight />
      </a>
    </div>
  );
}
export function Breakdown({ report, day, period }) {
  const means = slots.map((name, i) => {
    const rows = report.readings.filter((r) => r.slot === i);
    return {
      name,
      count: rows.length,
      value: rows.length
        ? rows.reduce((sum, r) => sum + r.value, 0) / rows.length
        : 0,
    };
  });
  const max = Math.max(1, ...means.map((m) => m.value));
  return (
    <section className="panel breakdown">
      <div className="row">
        <h2>Average by time slot</h2>
        <a href={href("history", day, period)}>
          View history <ChevronRight />
        </a>
      </div>
      {!report.count ? (
        <p>No readings in this period.</p>
      ) : (
        means.map(({ name, count, value }) => (
          <div className="mean" key={name}>
            <span>
              {name}
              <small>
                {count} {count === 1 ? "reading" : "readings"}
              </small>
            </span>
            <div>
              <i style={{ width: (100 * value) / max + "%" }} />
            </div>
            <b>{count ? value.toFixed(1) + " mg/dL" : "—"}</b>
          </div>
        ))
      )}
    </section>
  );
}
export function Records({ report, edit, remove, format, choose }) {
  const [search, filter] = useState("");
  const rows = report.readings
    .filter((r) =>
      [r.day, format(r.day), slots[r.slot], r.value]
        .join(" ")
        .toLowerCase()
        .includes(search.trim().toLowerCase()),
    )
    .sort((a, b) => b.day.localeCompare(a.day));
  return (
    <>
      <label className="search">
        <Search />
        <input
          type="search"
          aria-label="Search records"
          placeholder="Search by date, time slot or value"
          value={search}
          onChange={(e) => filter(e.target.value)}
        />
      </label>
      {!rows.length && !!report.count && <p>No matches in this period.</p>}
      {rows.map((r) => (
        <div className="record" key={r.id}>
          <button onClick={() => choose(r.day)}>
            {format(r.day)}
            <small>{slots[r.slot]}</small>
          </button>
          <b>
            {r.value} <small>mg/dL</small>
          </b>
          <button
            aria-label={"Edit " + slots[r.slot] + " " + r.day}
            onClick={() => edit(r)}
          >
            <Pencil />
          </button>
          <button
            aria-label={"Delete " + slots[r.slot] + " " + r.day}
            onClick={() => remove(r)}
          >
            <Trash2 />
          </button>
        </div>
      ))}
    </>
  );
}
