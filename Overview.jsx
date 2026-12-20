import React from "react";
import { Activity, ArrowUpRight, ArrowDownRight, Layers } from "lucide-react";
import Trend from "./Trend.jsx";
import { OverviewLinks } from "./pages.jsx";
function Progress({ report }) {
  const total =
    4 * (1 + (Date.parse(report.finish) - Date.parse(report.start)) / 86400000);
  return (
    <div
      className="progress"
      aria-label={report.count + " of " + total + " slots filled"}
    >
      <svg viewBox="0 0 180 100">
        <path d="M10 90 A80 80 0 0 1 170 90" pathLength="100" />
        {!!report.count && (
          <path
            d="M10 90 A80 80 0 0 1 170 90"
            pathLength="100"
            strokeDasharray={(report.count / total) * 100 + " 100"}
          />
        )}
      </svg>
      <span>{Math.round((report.count / total) * 100)}%</span>
    </div>
  );
}

export default function Overview({ report, month, openDay, page }) {
  const { period } = page;
  return (
    <>
      <section className="stats">
        {[
          ["Average blood sugar", report.average, Activity],
          ["Highest", report.high, ArrowUpRight],
          ["Lowest", report.low, ArrowDownRight],
          ["Readings", report.count, Layers],
        ].map(([label, value, Icon], i) => (
          <article key={label}>
            <div>
              <i>
                <Icon />
              </i>
              {label}
            </div>
            <em>{value ?? "—"}</em>
            {i < 3 ? "mg/dL" : period === "daily" ? "/ 4" : "total"}
            {i === 0 && (
              <div aria-hidden="true" className="bars">
                {[44, 30, 65, 90, 52, 34, 70, 47, 38, 60, 31].map((n, j) => (
                  <i key={j} style={{ height: n + "%" }} />
                ))}
              </div>
            )}
            {i === 3 && <Progress report={report} />}
          </article>
        ))}
      </section>
      <Trend report={month || report} open={openDay} />
      <OverviewLinks {...page} />
    </>
  );
}
