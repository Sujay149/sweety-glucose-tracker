import React, { useState } from "react";
import { ChevronLeft, ChevronRight, ArrowUpRight } from "lucide-react";
import { href } from "./pages.jsx";
import { slots } from "./shared";
import { series } from "./trend";
import "./report.css";

const colors = ["#5599ed", "#efbe45", "#da5c50"];
function polar(fraction) {
  const angle = Math.PI * fraction;
  return [200 - 180 * Math.cos(angle), 200 - 180 * Math.sin(angle)];
}
function Gauge({ report }) {
  const { low, high, average, count } = report;
  const position = low === high ? 0.5 : (Number(average) - low) / (high - low);
  const [cx, cy] = polar(position);
  return (
    <section className="gauge">
      <div className="dial">
        <svg
          viewBox="0 0 400 222"
          role="img"
          aria-label={
            "Average " +
            average +
            " mg/dL on a scale from " +
            low +
            " to " +
            high
          }
        >
          {colors.map((color, i) => (
            <path
              key={color}
              d={
                "M" +
                polar(i / 3 + 0.025) +
                " A180 180 0 0 1 " +
                polar((i + 1) / 3 - 0.025)
              }
              fill="none"
              stroke={color}
              strokeWidth="22"
              strokeLinecap="round"
            />
          ))}
          <circle
            cx={cx}
            cy={cy}
            r="14"
            fill="#edf1f4"
            stroke={colors[Math.min(2, Math.floor(position * 3))]}
            strokeWidth="5"
          />
        </svg>
        <div>
          <strong>{average}</strong> mg/dL<p>Average blood sugar</p>
        </div>
      </div>
      <div className="legend">
        {[
          ["Lowest", low],
          ["Readings", count],
          ["Highest", high],
        ].map(([name, n], i) => (
          <span key={name}>
            <i style={{ background: colors[i] }} />
            {name}
            <b>{n}</b>
          </span>
        ))}
      </div>
      <p>
        {low === high
          ? "All readings are equal."
          : "The arc spans your lowest to highest reading."}
      </p>
    </section>
  );
}

const shortDay = (d) =>
  new Date(d + "T12:00").toLocaleDateString("en-GB", {
    month: "short",
    day: "numeric",
  });
function Bars({ title, items, children }) {
  const max = Math.max(1, ...items.map((item) => item.value || 0));
  const [picked, pick] = useState(null);
  const selected =
    items.find((item) => item.key === picked) ||
    items.find((item) => item.value === max);
  return (
    <section className="panel barChart">
      <div className="row">
        <h2>{title}</h2>
        {children}
      </div>
      <div className="chartInfo" aria-live="polite">
        {selected ? (
          <>
            {selected.title} · <b>{selected.value.toFixed(1)} mg/dL</b> ·{" "}
            {selected.count} {selected.count === 1 ? "reading" : "readings"}
          </>
        ) : (
          "No readings in this interval"
        )}
      </div>
      <div className="barArea">
        {items.map((item) => (
          <button
            key={item.key}
            disabled={!item.count}
            aria-label={item.title + " " + (item.value ?? "No reading")}
            aria-pressed={selected === item}
            onClick={() => pick(item.key)}
          >
            <span
              className="pillar"
              style={{ height: ((item.value || 0) / max) * 100 + "%" }}
            >
              <span>{item.value ?? "—"}</span>
            </span>
            <small>{item.label}</small>
          </button>
        ))}
      </div>
    </section>
  );
}
export default function ReportView({ report, period, day, readOnly = false }) {
  const [offset, move] = useState(0);
  const daily = period === "daily";
  const days = series(report);
  const end = days.length - offset;
  const week = days.slice(Math.max(0, end - 7), end);
  const means = slots.map((title, i) => {
    const rows = report.readings.filter((r) => r.slot === i);
    return {
      key: title,
      title,
      label: ["Fasting", "Breakfast", "Lunch", "Dinner"][i],
      count: rows.length,
      value: rows.length
        ? Number(
            (rows.reduce((sum, r) => sum + r.value, 0) / rows.length).toFixed(
              1,
            ),
          )
        : null,
    };
  });
  if (!report.count)
    return (
      <div className="panel empty">
        No readings for this period yet. Choose another date or add a reading.
      </div>
    );
  return (
    <div className="analysis">
      <div className="summary">
        <Gauge report={report} />
        {!readOnly && (
          <a href={href("history", day, period)}>
            View reading history <ArrowUpRight />
          </a>
        )}
      </div>
      <div className="charts">
        {!daily && (
          <Bars
            title="Daily averages"
            items={week.map((d) => ({
              ...d,
              key: d.day,
              title: shortDay(d.day),
              label: shortDay(d.day),
            }))}
          >
            <div className="paging">
              <button
                aria-label="Earlier days"
                disabled={end <= 7}
                onClick={() => move(offset + 7)}
              >
                <ChevronLeft />
              </button>
              <button
                aria-label="Later days"
                disabled={!offset}
                onClick={() => move(offset - 7)}
              >
                <ChevronRight />
              </button>
            </div>
          </Bars>
        )}
        <Bars
          title={daily ? "Blood sugar by time slot" : "Average by time slot"}
          items={means}
        />
        {daily && (
          <section className="panel dailyList">
            <h2>Daily readings</h2>
            <ul>
              {report.readings.map((r) => (
                <li key={r.id}>
                  {slots[r.slot]}
                  <b>{r.value} mg/dL</b>
                </li>
              ))}
            </ul>
          </section>
        )}
      </div>
    </div>
  );
}
