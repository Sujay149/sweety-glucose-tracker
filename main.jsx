import Auth from "./Auth.jsx";
import "./editor.css";
import HistoryPage, { Badge } from "./HistoryPage.jsx";
import ReportView from "./ReportView.jsx";
import { usePage, href, Navigation, OverviewLinks } from "./pages.jsx";
import Trend from "./Trend.jsx";
import { csv } from "./trend";
import { Download, Printer, CalendarDays, Check, Undo2 } from "lucide-react";
import React, { useEffect, useState } from "react";
import { createRoot } from "react-dom/client";
import {
  Trash2,
  Minus,
  CheckCircle2,
  Droplet,
  LogOut,
  Plus,
  ArrowUpRight,
  ArrowDownRight,
  Activity,
  Layers,
  X,
  ChevronLeft,
  ChevronRight,
} from "lucide-react";
import { slots, today, validate } from "./shared";
import "./style.css";
async function api(path, body, method = body ? "POST" : "GET") {
  const res = await fetch("/api/" + path, {
    method,
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(body),
  });
  const data = await res.json().catch(() => {
    throw Error("Could not reach Sweety. Try again.");
  });
  if (res.status === 401 && path !== "login" && path !== "me")
    window.dispatchEvent(new Event("expired"));
  if (!res.ok) throw Error(data.error);
  return data;
}
const logo = (
  <strong>
    <Droplet fill="#111" color="#111" size={31} />
    Sweety
  </strong>
);
function DeleteReading({ reading, close, done }) {
  const ref = React.useRef();
  const [busy, saving] = useState(false);
  const [error, warn] = useState("");
  React.useLayoutEffect(() => {
    const dialog = ref.current;
    dialog.showModal();
    dialog.querySelector(".keep").focus();
    return () => dialog.close();
  }, []);
  async function submit() {
    if (busy) return;
    saving(true);
    warn("");
    try {
      await api("readings/" + reading.id, undefined, "DELETE");
      done();
    } catch (e) {
      warn(e.message);
      saving(false);
    }
  }
  return (
    <dialog
      className="readingEditor deleteReading"
      ref={ref}
      aria-labelledby="deleteTitle"
      aria-describedby="deleteDetails undoHint"
      onCancel={(e) => {
        e.preventDefault();
        if (!busy) close();
      }}
    >
      <form onSubmit={(e) => e.preventDefault()}>
        <div className="row">
          <i className="trashIcon">
            <Trash2 />
          </i>
          <button
            type="button"
            aria-label="Close"
            disabled={busy}
            className="round"
            onClick={close}
          >
            <X />
          </button>
        </div>
        <h2 id="deleteTitle">Delete reading?</h2>
        <div id="deleteDetails">
          <Badge slot={reading.slot} />
          <span>
            {slots[reading.slot]}
            <small>{format(reading.day)}</small>
          </span>
          <b>
            {reading.value} <small>mg/dL</small>
          </b>
        </div>
        <p id="undoHint">You’ll have 10 seconds to undo this deletion.</p>
        <p role="alert">{error}</p>
        <div className="editorActions">
          <button
            className="keep"
            type="button"
            disabled={busy}
            onClick={close}
          >
            Cancel
          </button>
          <button
            type="button"
            className="primary"
            disabled={busy}
            onClick={submit}
          >
            {busy ? "Deleting…" : "Delete reading"}
          </button>
        </div>
      </form>
    </dialog>
  );
}
function Editor({ item, close, done }) {
  const [busy, saving] = useState(false);
  const ref = React.useRef();
  const input = React.useRef();
  const [value, setValue] = useState(String(item.value ?? ""));
  const [day, setDay] = useState(item.day);
  const [slot, setSlot] = useState(item.slot);
  const number = /^\d+$/.test(value) ? Number(value) : NaN;
  function shiftDay(delta) {
    const d = new Date(day + "T12:00");
    d.setDate(d.getDate() + delta);
    setDay(today(d));
    warn("");
  }
  function adjust(delta) {
    setValue(String(number + delta));
    warn("");
  }
  useEffect(() => {
    const dialog = ref.current;
    dialog.showModal();
    if (window.matchMedia("(pointer:fine)").matches) input.current.select();
    return () => dialog.close();
  }, []);
  const [error, warn] = useState("");
  async function submit(e) {
    e.preventDefault();
    if (busy) return;
    const data = { day, slot, value: value === "" ? "" : number };
    const problem = validate(data);
    if (problem) {
      warn(problem);
      if (day) input.current.focus();
      return;
    }
    saving(true);
    try {
      await api(
        item.id ? "readings/" + item.id : "readings",
        data,
        item.id ? "PUT" : "POST",
      );
      done(data.day);
    } catch (e) {
      saving(false);
      warn(e.message);
    }
  }
  return (
    <dialog
      ref={ref}
      className="readingEditor"
      aria-labelledby="editorTitle"
      onCancel={(e) => {
        e.preventDefault();
        if (!busy) close();
      }}
    >
      <form onSubmit={submit} noValidate onChange={() => warn("")}>
        <div className="row">
          <h2 id="editorTitle">{item.id ? "Edit" : "Add"} reading</h2>
          <button
            type="button"
            className="round"
            disabled={busy}
            aria-label="Close"
            onClick={close}
          >
            <X />
          </button>
        </div>
        <fieldset disabled={busy}>
          <div className="measure">
            <label htmlFor="glucose">
              <Droplet fill="currentColor" />
              Blood glucose
            </label>
            <div className="stepper">
              <button
                className="round"
                type="button"
                aria-label="Decrease by one"
                disabled={!(number > 40 && number <= 600)}
                onClick={() => adjust(-1)}
              >
                <Minus />
              </button>
              <div>
                <input
                  id="glucose"
                  ref={input}
                  name="value"
                  inputMode="numeric"
                  autoComplete="off"
                  aria-describedby="units readingError"
                  placeholder="—"
                  value={value}
                  onChange={(e) => setValue(e.target.value)}
                />
                <span id="units">mg/dL</span>
              </div>
              <button
                className="round"
                type="button"
                aria-label="Increase by one"
                disabled={!(number >= 40 && number < 600)}
                onClick={() => adjust(1)}
              >
                <Plus />
              </button>
            </div>
            <small>Enter a whole number from 40 to 600</small>
          </div>
          <div className="editorDay">
            <button
              type="button"
              aria-label="One day earlier"
              disabled={!day}
              onClick={() => shiftDay(-1)}
            >
              <ChevronLeft />
            </button>
            <label className="date">
              <CalendarDays />
              {day
                ? (day === today() ? "Today, " : "") + format(day)
                : "Choose a date"}
              <input
                type="date"
                name="day"
                aria-label="Reading date"
                max={today()}
                value={day}
                onChange={(e) => setDay(e.target.value)}
              />
            </label>
            <button
              type="button"
              aria-label="One day later"
              disabled={!day || day >= today()}
              onClick={() => shiftDay(1)}
            >
              <ChevronRight />
            </button>
          </div>
          <fieldset className="slotChoices">
            <legend>Time slot</legend>
            {slots.map((s, i) => (
              <label key={s}>
                <input
                  type="radio"
                  name="slot"
                  value={i}
                  checked={slot === i}
                  onChange={() => setSlot(i)}
                />
                <Badge slot={i} />
                <span>
                  {i === 0 ? "Morning" : s}
                  {i === 0 && <small>Fasting</small>}
                </span>
                {slot === i && <CheckCircle2 />}
              </label>
            ))}
          </fieldset>
        </fieldset>
        <p role="alert" id="readingError">
          {error}
        </p>
        <div className="editorActions">
          <button disabled={busy} type="button" onClick={close}>
            Cancel
          </button>
          <button disabled={busy} className="primary">
            {busy ? "Saving…" : item.id ? "Save changes" : "Save reading"}
          </button>
        </div>
      </form>
    </dialog>
  );
}
const format = (d) =>
  new Date(d + "T12:00").toLocaleDateString("en-GB", {
    day: "numeric",
    month: "short",
    year: "numeric",
  });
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
    const timer = setTimeout(() => notify(null), 10000);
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
    if (!user) return;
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
      <main className={section}>
        <section className="hero">
          {section === "overview" ? (
            <div className="welcome">
              <p>
                Good{" "}
                {hour < 12 ? "morning" : hour < 18 ? "afternoon" : "evening"} 👋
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
              onClick={() => {
                const target = report?.finish || day;
                const used =
                  report?.readings.filter((r) => r.day === target) || [];
                edit({
                  day: target,
                  slot: Math.max(
                    0,
                    slots.findIndex((_, i) => !used.some((r) => r.slot === i)),
                  ),
                });
              }}
            >
              <Plus />
              Add reading
            </button>
          </div>
        </section>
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
                            {[44, 30, 65, 90, 52, 34, 70, 47, 38, 60, 31].map(
                              (n, j) => (
                                <i key={j} style={{ height: n + "%" }} />
                              ),
                            )}
                          </div>
                        )}
                        {i === 3 && <Progress report={report} />}
                      </article>
                    ))}
                  </section>

                  <Trend report={month || report} open={openDay} />
                </>
              )}
              {section === "overview" && <OverviewLinks {...page} />}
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
