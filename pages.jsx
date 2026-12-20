import React, { useState, useEffect } from "react";
import {
  House,
  History,
  ChartPie,
  ChevronRight,
  Stethoscope,
} from "lucide-react";
import { dateError, today } from "./shared";
const pages = {
  overview: ["Overview", House],
  history: ["History", History],
  reports: ["Reports", ChartPie],
  doctor: ["My doctor", Stethoscope],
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
      <a href={href("doctor", day, period)}>
        <Stethoscope />
        My doctor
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
