import { ProfileSettings } from "./Directory.jsx";
import React, { useState, useEffect } from "react";
import { LogOut, Stethoscope, RefreshCw } from "lucide-react";
import { api, format } from "./client";
import { today } from "./shared";
import ReportView from "./ReportView";
import "./doctor.css";
export default function Doctor({ logo, logout }) {
  const [patients, list] = useState(null),
    [patient, choose] = useState(""),
    [period, select] = useState("daily"),
    [day, date] = useState(today()),
    [report, set] = useState(null),
    [error, warn] = useState("");
  const [profile, show] = useState(null),
    [query, search] = useState(""),
    [pending, busy] = useState(false),
    [revision, reload] = useState(0);
  const refresh = () => reload((n) => n + 1);
  useEffect(() => {
    document.title = "Patient reports · Sweety";
    const update = () => {
      if (!document.hidden) refresh();
    };
    const timer = setInterval(update, 15000);
    window.addEventListener("focus", update);
    document.addEventListener("visibilitychange", update);
    return () => {
      clearInterval(timer);
      window.removeEventListener("focus", update);
      document.removeEventListener("visibilitychange", update);
    };
  }, []);
  useEffect(() => {
    let active = true;
    Promise.all([api("practice"), api("patients")])
      .then(([info, rows]) => {
        if (!active) return;
        show(info);
        list(rows);
        warn("");
        if (!rows.some((row) => String(row.id) === String(patient))) {
          set(null);
          choose(rows[0]?.id || "");
          if (rows.length)
            date(
              rows[0].latest && rows[0].latest < today()
                ? rows[0].latest
                : today(),
            );
        }
      })
      .catch((e) => {
        if (active) {
          set(null);
          list([]);
          choose("");
          warn(e.message);
        }
      });
    return () => {
      active = false;
    };
  }, [revision, patient]);
  async function decide(id, decision) {
    busy(true);
    try {
      await api("requests/" + id, { decision });
      refresh();
    } catch (e) {
      warn(e.message);
    } finally {
      busy(false);
    }
  }
  const matches =
    patients?.filter((row) =>
      row.name.toLowerCase().includes(query.toLowerCase().trim()),
    ) || [];
  const canShow = matches.some((row) => String(row.id) === String(patient));
  // The assignment poll also tells us when the selected journal changed.
  const reportRevision = patients?.find(
    (row) => String(row.id) === String(patient),
  )?.revision;
  useEffect(() => {
    if (!patient || !day || reportRevision == null) return;
    let active = true;
    warn("");
    set(null);
    api("readings?" + new URLSearchParams({ patient, day, period }))
      .then((data) => {
        if (active) set(data);
      })
      .catch((e) => {
        if (active) warn(e.message);
      });
    return () => {
      active = false;
    };
  }, [patient, day, period, reportRevision]);
  return (
    <>
      <header>
        <div>
          {logo}
          <Stethoscope />
          Doctor
          <button
            aria-label="Log out"
            onClick={async () => {
              try {
                await api("logout", {});
                logout();
              } catch (e) {
                warn(e.message);
              }
            }}
          >
            <LogOut />
          </button>
        </div>
      </header>
      <main className="reports clinician">
        <section className="hero">
          <h1>Patient reports</h1>
          <small>Read-only access</small>
        </section>
        {profile && !profile.demo && (
          <section className="practice panel">
            <div className="row">
              <h2>Doctor code · {profile.code}</h2>
              <button aria-label="Refresh requests" onClick={refresh}>
                <RefreshCw />
              </button>
            </div>
            {profile.verification === "verified" ? (
              <>
                <p>Account active · Share your code privately with patients.</p>
                <ProfileSettings profile={profile} refresh={refresh} />
                <h3>Connection requests ({profile.requests.length})</h3>
                {profile.requests.map((r) => (
                  <div className="row" key={r.id}>
                    <span>{r.name}</span>
                    <div className="actions">
                      <button
                        disabled={pending}
                        onClick={() => decide(r.id, "declined")}
                      >
                        Decline
                      </button>
                      <button
                        disabled={pending}
                        className="primary"
                        onClick={() => decide(r.id, "accepted")}
                      >
                        Accept
                      </button>
                    </div>
                  </div>
                ))}
              </>
            ) : (
              <p>
                {profile.verification === "pending"
                  ? "Verification pending. A Sweety administrator must review your registration before patients can connect."
                  : "Verification declined or suspended. Contact the Sweety administrator."}
              </p>
            )}
          </section>
        )}
        {patients?.length === 0 && profile?.verification === "verified" && (
          <p>No patients assigned yet.</p>
        )}
        {!!patients?.length && (
          <>
            <input
              className="patientSearch"
              type="search"
              placeholder="Search assigned patients"
              aria-label="Search assigned patients"
              value={query}
              onChange={(e) => {
                search(e.target.value);
                const first = patients.find((r) =>
                  r.name
                    .toLowerCase()
                    .includes(e.target.value.trim().toLowerCase()),
                );
                if (first && String(first.id) !== String(patient)) {
                  set(null);
                  choose(first.id);
                }
              }}
            />
            {!matches.length && <p>No matching patients.</p>}
            {canShow && (
              <>
                <label className="patientPicker">
                  Assigned patient
                  <select
                    value={patient}
                    onChange={(e) => {
                      set(null);
                      choose(e.target.value);
                    }}
                  >
                    {matches.map((p) => (
                      <option key={p.id} value={p.id}>
                        {p.name}
                      </option>
                    ))}
                  </select>
                </label>
                <nav aria-label="Report period">
                  <div>
                    {Object.entries({
                      daily: "Daily",
                      mtd: "Month to date",
                      previous: "Previous month",
                    }).map(([key, title]) => (
                      <button
                        key={key}
                        aria-pressed={key === period}
                        onClick={() => select(key)}
                      >
                        {title}
                      </button>
                    ))}
                  </div>
                  <input
                    aria-label="Report date"
                    type="date"
                    max={today()}
                    value={day}
                    onChange={(e) => {
                      if (e.target.validity.valid && e.target.value)
                        date(e.target.value);
                    }}
                  />
                </nav>
              </>
            )}
          </>
        )}
        {error ? (
          <p role="alert">{error}</p>
        ) : report && canShow ? (
          <div className={"workspace " + period}>
            <p className="range">
              {format(report.start)}
              {period !== "daily" && " – " + format(report.finish)}
            </p>
            <ReportView
              key={patient + day + period}
              readOnly
              report={report}
              day={day}
              period={period}
            />
          </div>
        ) : (
          (patients === null || canShow) && (
            <p role="status">Loading reports…</p>
          )
        )}
      </main>
    </>
  );
}
