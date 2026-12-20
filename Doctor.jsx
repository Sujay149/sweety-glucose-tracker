import React, { useState, useEffect } from "react";
import { LogOut, Stethoscope } from "lucide-react";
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
  useEffect(() => {
    document.title = "Patient reports · Sweety";
    api("patients")
      .then((rows) => {
        list(rows);
        if (rows.length) {
          choose(rows[0].id);
          if (rows[0].latest && rows[0].latest < today()) date(rows[0].latest);
        }
      })
      .catch((e) => warn(e.message));
  }, []);
  useEffect(() => {
    if (!patient || !day) return;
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
  }, [patient, day, period]);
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
        {patients?.length === 0 && <p>No patients assigned yet.</p>}
        {!!patients?.length && (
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
                {patients.map((p) => (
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
        {error ? (
          <p role="alert">{error}</p>
        ) : report ? (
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
          patients?.length !== 0 && <p role="status">Loading reports…</p>
        )}
      </main>
    </>
  );
}
