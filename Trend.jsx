import React, { useState } from "react";
import { series } from "./trend";
import { slots } from "./shared";
export default function Trend({ report, open }) {
  const [filter, change] = useState("all"),
    [hover, focus] = useState(null);
  const days = series(report, filter);
  const values = days.map((d) => d.value).filter((v) => v !== null);
  const step = Math.max(
    5,
    Math.ceil((Math.max(...values) - Math.min(...values)) / 15) * 5,
  );
  const bottom = Math.floor(Math.min(...values) / step) * step;
  const x = (i) => (days.length === 1 ? 50 : (i * 100) / (days.length - 1));
  const y = (v) => 100 - ((v - bottom) * 25) / step;
  const point = (i) => x(i) + "," + y(days[i].value);
  const segments = [];
  days.forEach((d, i) => {
    if (d.value === null) return;
    if (!days[i - 1]?.value) segments.push([]);
    segments.at(-1).push(i);
  });
  const chosen = days[hover];
  const month = new Date(report.start + "T12:00").toLocaleDateString("en-GB", {
    month: "long",
    year: "numeric",
  });
  return (
    <section id="reports" className="panel trend">
      <div className="row">
        <h2>Glucose trend</h2>
        <select
          aria-label="Chart series"
          value={filter}
          onChange={(e) => change(e.target.value)}
        >
          <option value="all">Daily average</option>
          {slots.map((s, i) => (
            <option value={i} key={s}>
              {s}
            </option>
          ))}
        </select>
      </div>
      <p>{month} · mg/dl</p>
      {!values.length ? (
        <div className="empty">No readings for this selection yet.</div>
      ) : (
        <>
          <div className="plot" onMouseLeave={() => focus(null)}>
            {[0, 1, 2, 3, 4].map((j) => (
              <div
                className="gridline"
                key={j}
                style={{ bottom: j * 25 + "%" }}
              >
                <span>{bottom + j * step}</span>
              </div>
            ))}
            <svg
              viewBox="0 0 100 100"
              preserveAspectRatio="none"
              aria-hidden="true"
            >
              <defs>
                <linearGradient id="wash" x2="0" y2="1">
                  <stop stopColor="#5299f8" stopOpacity=".28" />
                  <stop offset="1" stopColor="#5299f8" stopOpacity=".015" />
                </linearGradient>
              </defs>
              {segments.map((group) => (
                <g key={group[0]}>
                  <polygon
                    fill="url(#wash)"
                    points={[
                      x(group[0]) + ",100",
                      ...group.map(point),
                      x(group.at(-1)) + ",100",
                    ].join(" ")}
                  />
                  <polyline
                    fill="none"
                    stroke="#4185df"
                    strokeWidth="2.7"
                    strokeLinejoin="round"
                    vectorEffect="non-scaling-stroke"
                    points={group.map(point).join(" ")}
                  />
                </g>
              ))}
            </svg>
            {days.map(({ day, value }, i) => (
              <button
                key={day}
                className="point"
                style={{
                  left: x(i) + "%",
                  width: 100 / Math.max(10, days.length - 1) + "%",
                }}
                aria-label={day + " " + (value ?? "No reading")}
                onFocus={() => focus(i)}
                onBlur={() => focus(null)}
                onMouseEnter={() => focus(i)}
                onClick={() => open(day)}
              >
                {value !== null && <i style={{ top: y(value) + "%" }} />}
                {(i === days.length - 1 ||
                  (i % Math.ceil(days.length / 6) === 0 &&
                    days.length - i > days.length / 9)) && (
                  <small>{Number(day.slice(-2))}</small>
                )}
              </button>
            ))}
            {chosen && (
              <output
                style={{ left: Math.min(78, Math.max(22, x(hover))) + "%" }}
              >
                {Number(chosen.day.slice(-2))} {month.slice(0, 3)} ·{" "}
                {chosen.value === null ? "No data" : chosen.value + " mg/dl"}
              </output>
            )}
          </div>
          <footer>
            <span>
              {values.length} of {days.length} days logged
            </span>{" "}
            Select a day to view
          </footer>
        </>
      )}
    </section>
  );
}
