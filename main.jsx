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
  const data = await res.json();
  if (!res.ok) throw Error(data.error);
  return data;
}
const logo = (
  <strong>
    <Droplet fill="#13a386" color="#13a386" size={31} />
    Sweety
  </strong>
);
function Auth({ setUser }) {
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
        <p>Keep track of your blood glucose.</p>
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
  const [error, warn] = useState("");
  async function submit(e) {
    e.preventDefault();
    const data = Object.fromEntries(new FormData(e.target));
    data.slot = Number(data.slot);
    if (data.value)
      data.value = /^\d+$/.test(data.value) ? Number(data.value) : NaN;
    if (validate(data)) return warn(validate(data));
    try {
      await api(
        item.id ? "readings/" + item.id : "readings",
        data,
        item.id ? "PUT" : "POST",
      );
      done(data.day);
    } catch (e) {
      warn(e.message);
    }
  }
  return (
    <div className="overlay" onKeyDown={(e) => e.key === "Escape" && close()}>
      <form role="dialog" aria-label="Reading" onSubmit={submit} noValidate>
        <button
          type="button"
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
        <button className="primary">Save reading</button>
      </form>
    </div>
  );
}
const format = (d) =>
  new Date(d + "T12:00").toLocaleDateString("en-GB", {
    day: "numeric",
    month: "short",
    year: "numeric",
  });
function App() {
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
    api("readings?day=" + day + "&period=" + period)
      .then((r) => active && set(r))
      .catch((e) => active && warn(e.message));
    return () => {
      active = false;
    };
  }, [day, period, user, version]);
  if (user === undefined) return null;
  if (!user) return <Auth setUser={setUser} />;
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
      refresh((v) => v + 1);
    } catch (e) {
      warn(e.message);
    }
  }
  return (
    <>
      <header>
        <div>
          {logo}
          <span className="avatar">{user.name[0].toUpperCase()}</span>
          <b>{user.name}</b>
          <button
            aria-label="Log out"
            onClick={async () => {
              await api("logout", {});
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
          <div>
            <h1>Glucose overview</h1>
            <p>
              {day === today() ? "Today" : format(day)} · Blood glucose in mg/dl
            </p>
          </div>
          <button
            className="primary"
            onClick={() =>
              edit({
                day,
                slot:
                  period === "daily"
                    ? Math.max(
                        0,
                        slots.findIndex(
                          (_, i) => !report?.readings.some((r) => r.slot === i),
                        ),
                      )
                    : 0,
              })
            }
          >
            <Plus />
            Add reading
          </button>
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
            <button aria-label="Previous day" onClick={() => shift(-1)}>
              <ChevronLeft />
            </button>
            <input
              aria-label="Selected date"
              type="date"
              value={day}
              max={today()}
              onChange={(e) => {
                if (e.target.value) date(e.target.value);
              }}
            />
            <button
              aria-label="Next day"
              disabled={day >= today()}
              onClick={() => shift(1)}
            >
              <ChevronRight />
            </button>
          </div>
        </nav>
        <p role="alert">{error}</p>
        {report && (
          <>
            <section className="stats">
              {[
                ["Average", report.average, Activity],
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
                  {i < 3 ? "mg/dl" : period === "daily" ? "/ 4" : "total"}
                </article>
              ))}
            </section>
            <section className="list">
              <div>
                <h2>Reading log</h2>
                {format(report.start)}
                {period !== "daily" && " – " + format(report.finish)}
              </div>
              {!report.count ? (
                <center>
                  <Droplet />
                  <h3>No readings yet</h3>Add a reading to see your report here.
                </center>
              ) : (
                <>
                  <div className="labels">
                    <span>Time slot</span>
                    <span>Glucose</span>Actions
                  </div>
                  {report.readings.map((r) => {
                    const Icon = [Sunrise, Coffee, Sun, Moon][r.slot];
                    return (
                      <div key={r.id}>
                        <span>
                          <i className={"slot" + r.slot}>
                            <Icon />
                          </i>
                          <b>
                            {slots[r.slot]}
                            {period !== "daily" && (
                              <small>{format(r.day)}</small>
                            )}
                          </b>
                        </span>
                        <span>
                          <b>{r.value}</b> mg/dl
                        </span>
                        <button aria-label="Edit" onClick={() => edit(r)}>
                          <Pencil />
                        </button>
                        <button aria-label="Delete" onClick={() => remove(r)}>
                          <Trash2 />
                        </button>
                      </div>
                    );
                  })}
                </>
              )}
            </section>
          </>
        )}
      </main>
      {item && (
        <Editor
          item={item}
          close={() => edit(null)}
          done={(d) => {
            edit(null);
            date(d);
            select("daily");
            refresh((v) => v + 1);
          }}
        />
      )}
    </>
  );
}
createRoot(document.getElementById("root")).render(<App />);
