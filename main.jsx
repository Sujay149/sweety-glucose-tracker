import MyDoctor from "./MyDoctor.jsx";
import Doctor from "./Doctor.jsx";
import { api, format } from "./client";
import Overview from "./Overview";
import { DeleteReading, Editor } from "./ReadingDialogs";
import Auth from "./Auth.jsx";

import HistoryPage from "./HistoryPage.jsx";
import ReportView from "./ReportView.jsx";
import { usePage, href, Navigation } from "./pages.jsx";

import { csv } from "./trend";
import { Download, Printer, CalendarDays, Check, Undo2 } from "lucide-react";
import React, { useEffect, useState } from "react";
import { createRoot } from "react-dom/client";
import { Droplet, LogOut, Plus, ChevronLeft, ChevronRight } from "lucide-react";
import { slots, today } from "./shared";
import "./style.css";
const logo = (
  <strong>
    <Droplet fill="#111" color="#111" size={31} />
    Sweety
  </strong>
);
function App() {
  const page = usePage();
  const { section, day, period } = page;
  const hour = new Date().getHours();
  function date(d) {
    location.hash = href(section, d, period);
  }
  function select(p) {
    location.hash = href(section, day, p);
  }
  function openDay(d) {
    location.hash = href("history", d, "daily");
  }
  const [pendingDelete, remove] = useState(null);
  const [month, setMonth] = useState(null),
    [notice, notify] = useState(null),
    [expired, expire] = useState(false);
  useEffect(() => {
    const reset = () => {
      expire(true);
      setUser(null);
      set(null);
      edit(null);
      remove(null);
      notify(null);
      setMonth(null);
    };
    window.addEventListener("expired", reset);
    return () => window.removeEventListener("expired", reset);
  }, []);
  useEffect(() => {
    if (!notice) return;
    const timer = setTimeout(() => notify(null), notice.undo ? 10000 : 2500);
    return () => clearTimeout(timer);
  }, [notice]);
  const [user, setUser] = useState(),
    [report, set] = useState(null),
    [item, edit] = useState(null),
    [version, refresh] = useState(0),
    [error, warn] = useState("");
  useEffect(() => {
    api("me")
      .then(setUser)
      .catch(() => setUser(null));
  }, []);
  useEffect(() => {
    if (!user || user.role === "doctor" || section === "doctor") return;
    let active = true;
    set(null);
    warn("");
    const load = (p) => api("readings?day=" + day + "&period=" + p);
    Promise.all([
      load(period),
      period === "daily" && section === "overview" ? load("mtd") : null,
    ])
      .then(([r, m]) => {
        if (active) {
          set(r);
          setMonth(m || r);
        }
      })
      .catch((e) => active && warn(e.message));
    return () => {
      active = false;
    };
  }, [day, period, user, version, section]);
  useEffect(() => {
    edit(null);
    remove(null);
  }, [section, day, period]);
  if (user === undefined) return null;
  if (!user)
    return (
      <Auth
        api={api}
        logo={logo}
        expired={expired}
        setUser={(u) => {
          expire(false);
          setUser(u);
        }}
      />
    );
  if (user.role === "doctor")
    return (
      <Doctor
        logo={logo}
        logout={() => {
          setUser(null);
          location.hash = "/overview";
        }}
      />
    );
  const target = report?.finish || day;
  const freeSlot = slots.findIndex(
    (_, i) => !report?.readings.some((r) => r.day === target && r.slot === i),
  );
  function shift(n) {
    const d = new Date(day + "T12:00");
    d.setDate(d.getDate() + n);
    date(today(d));
  }
  return (
    <>
      <header id="home">
        <div>
          {logo}
          <Navigation {...page} />
          <span className="avatar">{user.name[0].toUpperCase()}</span>
          <b>{user.name}</b>
          <button
            aria-label="Log out"
            onClick={async () => {
              try {
                await api("logout", {});
              } catch (e) {
                warn(e.message);
                return;
              }
              notify(null);
              setMonth(null);
              location.hash = "/overview";
              set(null);
              setUser(null);
            }}
          >
            <LogOut />
          </button>
        </div>
      </header>
      {section === "doctor" ? (
        <MyDoctor demo={user.demo} />
      ) : (
        <main className={section}>
          <section className="hero">
            {section === "overview" ? (
              <div className="welcome">
                <p>
                  Good{" "}
                  {hour < 12 ? "morning" : hour < 18 ? "afternoon" : "evening"}{" "}
                  👋
                </p>
                <h1>{user.name}</h1>
              </div>
            ) : (
              <h1>{section === "history" ? "History" : "Reports"}</h1>
            )}
            <div className="tools">
              <button
                disabled={!report?.count}
                onClick={() => {
                  const a = document.createElement("a");
                  a.href =
                    "data:text/csv;charset=utf-8," +
                    encodeURIComponent(csv(report, slots));
                  a.download =
                    "sweety-" + report.start + "-" + report.finish + ".csv";
                  a.click();
                }}
              >
                <Download />
                Export CSV
              </button>
              <button
                title="Print report"
                aria-label="Print report"
                onClick={() => window.print()}
              >
                <Printer />
              </button>
              <button
                className="primary"
                disabled={!report}
                aria-label={freeSlot < 0 ? "View full day" : "Add reading"}
                onClick={() =>
                  freeSlot < 0
                    ? openDay(target)
                    : edit({ day: target, slot: freeSlot })
                }
              >
                {freeSlot < 0 ? (
                  <>
                    <Check />
                    Day complete
                  </>
                ) : (
                  <>
                    <Plus />
                    Add reading
                  </>
                )}
              </button>
            </div>
          </section>
          {report && freeSlot < 0 && (
            <p className="fullDay" role="status">
              All 4 slots are filled for {format(target)}.{" "}
              <button onClick={() => openDay(target)}>View readings</button> or
              choose another date.
            </p>
          )}
          {section === "history" ? (
            <HistoryPage
              report={report}
              {...page}
              select={select}
              choose={openDay}
              format={format}
              edit={edit}
              remove={remove}
            />
          ) : (
            <nav aria-label="Report period">
              <div>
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
              <div>
                {day !== today() && (
                  <button onClick={() => date(today())}>Today</button>
                )}
                <button aria-label="Previous day" onClick={() => shift(-1)}>
                  <ChevronLeft />
                </button>
                <label className="date">
                  <CalendarDays />
                  {format(day)}
                  <input
                    aria-label="Selected date"
                    type="date"
                    value={day}
                    max={today()}
                    onChange={(e) => {
                      if (e.target.value && e.target.validity.valid)
                        date(e.target.value);
                    }}
                  />
                </label>
                <button
                  aria-label="Next day"
                  disabled={day >= today()}
                  onClick={() => shift(1)}
                >
                  <ChevronRight />
                </button>
              </div>
            </nav>
          )}
          {error && (
            <p role="alert">
              {error}
              <button onClick={() => refresh((v) => v + 1)}>Retry</button>
            </p>
          )}
          {!report && !error && <p role="status">Loading readings…</p>}
          {report && section !== "history" && (
            <>
              <div className={"workspace " + period}>
                {section === "reports" && (
                  <p className="range">
                    {format(report.start)}
                    {period !== "daily" && " – " + format(report.finish)}
                  </p>
                )}
                {section === "overview" && (
                  <Overview
                    report={report}
                    month={month}
                    openDay={openDay}
                    page={page}
                  />
                )}
                {section === "reports" && (
                  <ReportView
                    key={report.start + period + report.finish}
                    report={report}
                    {...page}
                  />
                )}
              </div>
            </>
          )}
        </main>
      )}

      {pendingDelete && (
        <DeleteReading
          reading={pendingDelete}
          close={() => remove(null)}
          done={() => {
            notify({ text: "Reading deleted", undo: pendingDelete });
            remove(null);
            refresh((v) => v + 1);
          }}
        />
      )}
      {notice && (
        <aside role="status">
          <Check />
          {notice.text}
          {notice.undo && (
            <button
              onClick={async () => {
                const r = notice.undo;
                notify(null);
                try {
                  await api("readings", r);
                  refresh((v) => v + 1);
                  notify({ text: "Reading restored" });
                } catch (e) {
                  warn(e.message);
                }
              }}
            >
              <Undo2 />
              Undo
            </button>
          )}
        </aside>
      )}
      {item && (
        <Editor
          item={item}
          close={() => edit(null)}
          done={(d) => {
            edit(null);
            remove(null);
            notify({ text: item.id ? "Changes saved" : "Reading saved" });
            if (d < report.start || d > report.finish) {
              openDay(d);
            }
            refresh((v) => v + 1);
          }}
        />
      )}
    </>
  );
}
createRoot(document.getElementById("root")).render(<App />);
