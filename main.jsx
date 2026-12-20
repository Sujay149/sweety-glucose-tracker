import { House, History, ChartPie, Hand } from "lucide-react";
import Trend from "./Trend.jsx";
import { csv } from "./trend";
import { Download, Printer, CalendarDays, Check, Undo2 } from "lucide-react";
import React, { useEffect, useState } from "react";
import { createRoot } from "react-dom/client";
import {
  Droplet,
  LogOut,
  Plus,
  ArrowUpRight,
  ArrowDownRight,
  Activity,
  Layers,
  Sunrise,
  Coffee,
  Sun,
  Moon,
  Pencil,
  Trash2,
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
function Auth({ setUser, expired }) {
  const [signup, toggle] = useState(false),
    [error, warn] = useState("");
  async function submit(e) {
    e.preventDefault();
    try {
      setUser(
        await api(
          signup ? "register" : "login",
          Object.fromEntries(new FormData(e.target)),
        ),
      );
    } catch (e) {
      warn(e.message);
    }
  }
  return (
    <section className="auth">
      <form onSubmit={submit}>
        {logo}
        <h1>{signup ? "Create account" : "Welcome back"}</h1>
        <p>
          {expired
            ? "Session expired. Please log in again."
            : "Your personal blood glucose journal."}
        </p>
        {signup && (
          <label>
            Name
            <input name="name" required />
          </label>
        )}
        <label>
          Email
          <input name="email" type="email" required />
        </label>
        <label>
          Password
          <input
            name="password"
            type="password"
            minLength={8}
            placeholder="At least 8 characters"
            required
          />
        </label>
        <p role="alert">{error}</p>
        <button className="primary">{signup ? "Sign up" : "Log in"}</button>
        <button
          type="button"
          onClick={() => {
            toggle(!signup);
            warn("");
          }}
        >
          {signup ? "Already registered? Log in" : "New to Sweety? Sign up"}
        </button>
      </form>
    </section>
  );
}
function Editor({ item, close, done }) {
  const [busy, saving] = useState(false);
  const ref = React.useRef();
  useEffect(() => {
    ref.current.showModal();
  }, []);
  const [error, warn] = useState("");
  async function submit(e) {
    e.preventDefault();
    const data = Object.fromEntries(new FormData(e.target));
    data.slot = Number(data.slot);
    if (data.value)
      data.value = /^\d+$/.test(data.value) ? Number(data.value) : NaN;
    if (validate(data)) return warn(validate(data));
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
      onCancel={(e) => {
        e.preventDefault();
        if (!busy) close();
      }}
    >
      <form aria-label="Reading" onSubmit={submit} noValidate>
        <button
          type="button"
          disabled={busy}
          className="right"
          aria-label="Close"
          onClick={close}
        >
          <X />
        </button>
        <h2>{item.id ? "Edit" : "Add"} reading</h2>
        <label>
          Date
          <input type="date" name="day" defaultValue={item.day} max={today()} />
        </label>
        <label>
          Time slot
          <select name="slot" defaultValue={item.slot}>
            {slots.map((s, i) => (
              <option key={s} value={i}>
                {s}
              </option>
            ))}
          </select>
        </label>
        <label>
          Glucose (mg/dl)
          <input
            autoFocus
            name="value"
            inputMode="numeric"
            placeholder="Enter value"
            defaultValue={item.value}
          />
        </label>
        <p role="alert">{error}</p>
        <button disabled={busy} className="primary">
          {busy ? "Saving…" : "Save reading"}
        </button>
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
function Week({ day, choose }) {
  const end = new Date(day + "T12:00");
  end.setDate(end.getDate() + 3);
  const last = today(end) > today() ? new Date() : end;
  return (
    <div className="week">
      {Array.from({ length: 7 }, (_, i) => {
        const d = new Date(last);
        d.setDate(last.getDate() - 6 + i);
        const key = today(d);
        return (
          <button
            key={key}
            aria-pressed={day === key}
            aria-label={format(key)}
            onClick={() => choose(key)}
          >
            {d.getDate()}
            <small>{d.toLocaleDateString("en", { weekday: "short" })}</small>
          </button>
        );
      })}
    </div>
  );
}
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
  const [section, go] = useState("home");
  const hour = new Date().getHours();
  function jump(id) {
    go(id);
    document.getElementById(id)?.scrollIntoView({ block: "start" });
  }

  const [month, setMonth] = useState(null),
    [notice, notify] = useState(null),
    [expired, expire] = useState(false);
  useEffect(() => {
    const reset = () => {
      expire(true);
      setUser(null);
      set(null);
      edit(null);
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
    [day, date] = useState(today()),
    [period, select] = useState("daily"),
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
    Promise.all([load(period), period === "daily" ? load("mtd") : null])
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
  }, [day, period, user, version]);
  if (user === undefined) return null;
  if (!user)
    return (
      <Auth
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
  async function remove(r) {
    if (!confirm("Delete " + slots[r.slot] + " on " + format(r.day) + "?"))
      return;
    try {
      await api("readings/" + r.id, undefined, "DELETE");
      notify({ text: "Reading deleted", undo: r });
      refresh((v) => v + 1);
    } catch (e) {
      warn(e.message);
    }
  }
  return (
    <>
      <header id="home">
        <div>
          {logo}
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
              date(today());
              select("daily");
              set(null);
              setUser(null);
            }}
          >
            <LogOut />
          </button>
        </div>
      </header>
      <main>
        <section className="hero">
          <div className="welcome">
            <p>
              Good {hour < 12 ? "morning" : hour < 18 ? "afternoon" : "evening"}{" "}
              👋
            </p>
            <h1>{user.name}</h1>
          </div>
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
        <nav>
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
        {error && (
          <p role="alert">
            {error}
            <button onClick={() => refresh((v) => v + 1)}>Retry</button>
          </p>
        )}
        {!report && !error && <p role="status">Loading readings…</p>}
        {report && (
          <>
            <div className={"workspace " + period}>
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

              <Trend
                report={month}
                open={(d) => {
                  date(d);
                  select("daily");
                }}
              />
              <section id="history" className="panel log">
                <div className="row">
                  <h2>Reading log</h2>
                  <small>
                    {format(report.start)}
                    {period !== "daily" && " – " + format(report.finish)}
                  </small>
                </div>
                {period === "daily" && <Week day={day} choose={date} />}
                {!report.count && (
                  <p>No readings yet. Add your first reading.</p>
                )}
                {period === "daily" ? (
                  slots.map((name, i) => {
                    const Icon = [Sunrise, Coffee, Sun, Moon][i],
                      r = report.readings.find((r) => r.slot === i);
                    return (
                      <div className="entry" key={name}>
                        <i className={"slot s" + i}>
                          <Icon />
                        </i>
                        <span>
                          {name.replace(" (fasting)", "")}
                          {!i && <small>Fasting</small>}
                        </span>
                        {r ? (
                          <>
                            <b>
                              {r.value} <small>mg/dl</small>
                            </b>
                            <button
                              aria-label={"Edit " + name}
                              onClick={() => edit(r)}
                            >
                              <Pencil />
                            </button>
                            <button
                              aria-label={"Delete " + name}
                              onClick={() => remove(r)}
                            >
                              <Trash2 />
                            </button>
                          </>
                        ) : (
                          <button
                            className="add"
                            onClick={() => edit({ day, slot: i })}
                          >
                            <Plus />
                            Add
                          </button>
                        )}
                      </div>
                    );
                  })
                ) : (
                  <div className="table">
                    <div className="columns">
                      <span>Date</span>
                      <span>Fasting</span>
                      <span>Breakfast</span>
                      <span>Lunch</span>
                      <span>Dinner</span>
                    </div>
                    {Array.from(new Set(report.readings.map((r) => r.day)))
                      .reverse()
                      .map((d) => (
                        <div className="entry" key={d}>
                          <button
                            onClick={() => {
                              date(d);
                              select("daily");
                            }}
                          >
                            {format(d)}
                          </button>
                          {slots.map((name, i) => {
                            const r = report.readings.find(
                              (r) => r.day === d && r.slot === i,
                            );
                            return (
                              <button
                                key={name}
                                title={name}
                                aria-label={
                                  format(d) +
                                  " " +
                                  name +
                                  " " +
                                  (r?.value ?? "Add")
                                }
                                onClick={() => edit(r || { day: d, slot: i })}
                              >
                                {r?.value ?? "+"}
                              </button>
                            );
                          })}
                        </div>
                      ))}
                  </div>
                )}
              </section>
            </div>
          </>
        )}
      </main>
      <div className="dock">
        {[
          ["home", House, "Overview"],
          ["history", History, "Reading log"],
          ["reports", ChartPie, "Glucose trend"],
        ].map(([id, Icon, name]) => (
          <button
            key={id}
            aria-label={name}
            aria-pressed={section === id}
            onClick={() => jump(id)}
          >
            <Icon />
          </button>
        ))}
      </div>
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
            notify({ text: item.id ? "Changes saved" : "Reading saved" });
            if (d < report.start || d > report.finish) {
              date(d);
              select("daily");
            }
            refresh((v) => v + 1);
          }}
        />
      )}
    </>
  );
}
createRoot(document.getElementById("root")).render(<App />);
