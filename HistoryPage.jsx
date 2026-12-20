import React, { useState, useLayoutEffect, useRef } from "react";
import {
  CalendarDays,
  ChevronLeft,
  ChevronRight,
  Search,
  SlidersHorizontal,
  Plus,
  Pencil,
  Trash2,
  Sunrise,
  Coffee,
  Salad,
  Soup,
} from "lucide-react";
import { today, slots } from "./shared";
import "./history.css";

const names = ["Fasting", "Breakfast", "Lunch", "Dinner"];
export function Badge({ slot }) {
  const Icon = [Sunrise, Coffee, Salad, Soup][slot];
  return (
    <i className={"badge badge" + slot}>
      <Icon />
    </i>
  );
}
function Calendar({ selected, choose, format }) {
  const date = new Date(selected + "T12:00");
  const month = date.getMonth(),
    year = date.getFullYear();
  const limit = new Date(year, month + 1, 0).getDate();
  const strip = useRef();
  useLayoutEffect(() => {
    const el = strip.current;
    const active = el.querySelector("[aria-pressed=true]");
    function center() {
      if (active)
        el.scrollLeft =
          active.offsetLeft + active.offsetWidth / 2 - el.clientWidth / 2;
    }
    center();
    const observer = new ResizeObserver(center);
    observer.observe(el);
    return () => observer.disconnect();
  }, [selected]);
  function shift(n) {
    const last = new Date(year, month + n + 1, 0).getDate();
    const next = today(
      new Date(year, month + n, Math.min(date.getDate(), last)),
    );
    choose(next > today() ? today() : next);
  }
  return (
    <section className="calendar">
      <div className="row">
        <h2>Select date</h2>
        <div className="month">
          <button aria-label="Previous month" onClick={() => shift(-1)}>
            <ChevronLeft />
          </button>
          <label className="date">
            <CalendarDays />
            {date.toLocaleDateString("en-GB", {
              month: "long",
              year: "numeric",
            })}
            <input
              type="date"
              aria-label="Selected date"
              max={today()}
              value={selected}
              onChange={(e) => {
                if (e.target.value && e.target.validity.valid)
                  choose(e.target.value);
              }}
            />
          </label>
          <button
            aria-label="Next month"
            disabled={selected.slice(0, 7) === today().slice(0, 7)}
            onClick={() => shift(1)}
          >
            <ChevronRight />
          </button>
        </div>
      </div>
      <div className="days" ref={strip}>
        {Array.from({ length: limit }, (_, i) => {
          const d = new Date(year, month, i + 1),
            key = today(d);
          return (
            <button
              key={key}
              aria-label={format(key)}
              aria-pressed={key === selected}
              disabled={key > today()}
              onClick={() => choose(key)}
            >
              {i + 1}
              <small>{d.toLocaleDateString("en", { weekday: "short" })}</small>
            </button>
          );
        })}
      </div>
    </section>
  );
}
const defaults = { slot: "all", min: "", max: "", sort: "latest" };
export default function HistoryPage({
  report,
  day,
  period,
  select,
  choose,
  format,
  edit,
  remove,
}) {
  const [query, search] = useState(""),
    [filters, update] = useState(defaults),
    [expanded, toggle] = useState(false);
  const [requestedPage, go] = useState(1);
  useLayoutEffect(() => go(1), [day, period, query, filters]);
  const { slot, min, max, sort } = filters;
  const active = Object.keys(defaults).filter(
    (k) => filters[k] !== defaults[k],
  ).length;
  const selected = report?.finish || day;
  const readings = report?.readings || [];
  const results = readings.filter(
    (r) =>
      (slot === "all" || r.slot === Number(slot)) &&
      (!min || r.value >= Number(min)) &&
      (!max || r.value <= Number(max)) &&
      [r.day, format(r.day), slots[r.slot], r.value]
        .join(" ")
        .toLowerCase()
        .includes(query.trim().toLowerCase()),
  );
  if (sort === "latest") results.sort((a, b) => b.day.localeCompare(a.day));
  if (sort === "high") results.sort((a, b) => b.value - a.value);
  if (sort === "low") results.sort((a, b) => a.value - b.value);
  const pages = Math.ceil(results.length / 20);
  const current = Math.min(requestedPage, pages || 1);
  function field(name) {
    return {
      value: filters[name],
      onChange: (e) => update({ ...filters, [name]: e.target.value }),
    };
  }
  function reset() {
    update(defaults);
    search("");
  }
  return (
    <div className="journal">
      <div className="lookup">
        <div className="find">
          <Search />
          <input
            type="search"
            aria-label="Search records"
            placeholder="Search your records…"
            value={query}
            onChange={(e) => search(e.target.value)}
          />
          <button
            aria-label="Filters"
            aria-expanded={expanded}
            onClick={() => toggle(!expanded)}
          >
            <SlidersHorizontal />
            {active || null}
          </button>
        </div>
        {expanded && (
          <div className="filters">
            <label>
              Time slot
              <select {...field("slot")}>
                <option value="all">All slots</option>
                {slots.map((s, i) => (
                  <option value={i} key={s}>
                    {s}
                  </option>
                ))}
              </select>
            </label>
            <label>
              Sort by
              <select {...field("sort")}>
                <option value="latest">Newest day</option>
                <option value="old">Oldest day</option>
                <option value="high">Highest first</option>
                <option value="low">Lowest first</option>
              </select>
            </label>
            <label>
              Min (mg/dL)
              <input type="number" placeholder="40" {...field("min")} />
            </label>
            <label>
              Max (mg/dL)
              <input type="number" placeholder="600" {...field("max")} />
            </label>
            <button onClick={reset}>Reset</button>
          </div>
        )}
      </div>
      <div className="chooser">
        <Calendar selected={selected} choose={choose} format={format} />
        <div className="row">
          <h2>Daily summary</h2>
          <small>{format(selected)}</small>
        </div>
        <div className="summaries">
          {names.map((name, i) => {
            const r = readings.find((r) => r.day === selected && r.slot === i);
            return (
              <button
                key={name}
                disabled={!report}
                aria-label={(r ? "Update " : "Add ") + slots[i]}
                onClick={() => edit(r || { day: selected, slot: i })}
              >
                <Badge slot={i} />
                <span>
                  {r ? (
                    <>
                      {r.value} <small>mg/dL</small>
                    </>
                  ) : (
                    <Plus />
                  )}
                </span>
                {name}
              </button>
            );
          })}
        </div>
      </div>
      <section className="results">
        <div className="scope">
          {Object.entries({
            daily: "Daily",
            mtd: "Month to date",
            previous: "Previous month",
          }).map(([key, title]) => (
            <button
              key={key}
              aria-pressed={period === key}
              onClick={() => select(key)}
            >
              {title}
            </button>
          ))}
        </div>
        {report && (
          <>
            <div className="row">
              <h2>
                Reading log <small aria-live="polite">({results.length})</small>
              </h2>
              {query || active ? (
                <button onClick={reset}>Clear filters</button>
              ) : selected !== today() ? (
                <button onClick={() => choose(today())}>Today</button>
              ) : null}
            </div>
            {!results.length && (
              <p className="noRows">
                {min && max && Number(min) > Number(max)
                  ? "Minimum must be less than or equal to maximum."
                  : readings.length
                    ? "No matches. Try another period or clear filters."
                    : "No readings in this period yet."}
              </p>
            )}
            {pages > 1 && (
              <div className="historyPages">
                <button
                  aria-label="Previous page"
                  disabled={current === 1}
                  onClick={() => go(current - 1)}
                >
                  <ChevronLeft />
                </button>
                <span aria-live="polite">
                  Page {current} of {pages}
                </span>
                <button
                  aria-label="Next page"
                  disabled={current === pages}
                  onClick={() => go(current + 1)}
                >
                  <ChevronRight />
                </button>
              </div>
            )}
            {results.slice((current - 1) * 20, current * 20).map((r) => (
              <div key={r.id} className="reading">
                <Badge slot={r.slot} />
                <button className="detail" onClick={() => choose(r.day)}>
                  <span>
                    {r.value} <small>mg/dL</small>
                  </span>
                  <small>
                    {slots[r.slot]}
                    {period !== "daily" && " · " + format(r.day)}
                  </small>
                </button>
                <button
                  aria-label={"Edit " + slots[r.slot]}
                  onClick={() => edit(r)}
                >
                  <Pencil />
                </button>
                <button
                  aria-label={"Delete " + slots[r.slot]}
                  onClick={() => remove(r)}
                >
                  <Trash2 />
                </button>
              </div>
            ))}
          </>
        )}
      </section>
    </div>
  );
}
