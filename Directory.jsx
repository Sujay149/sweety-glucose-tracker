import React, { useState, useEffect, useRef } from "react";
import {
  Search,
  MapPin,
  IdCard,
  X,
  ChevronRight,
  Stethoscope,
} from "lucide-react";
import { api } from "./client";
import "./directory.css";

const samples = [
  [
    "Dr. Priya Shah",
    "Endocrinology",
    "Orchard Clinic",
    "Diabetes care and glucose monitoring for adults.",
  ],
  [
    "Dr. Noah Kim",
    "Family Medicine",
    "Lakeview Practice",
    "Primary care and long-term health planning for families.",
  ],
  [
    "Dr. Maya Singh",
    "Internal Medicine",
    "Meadow Health",
    "Preventive care and management of chronic conditions.",
  ],
  [
    "Dr. Leo Chen",
    "Pediatric Endocrinology",
    "Oak Children’s Clinic",
    "Diabetes and endocrine care for children and adolescents.",
  ],
].map(([name, specialization, clinic, bio], i) => ({
  id: i + 1,
  name,
  specialization,
  clinic,
  bio,
  registration: "SAMPLE-00" + (i + 1),
}));

export function ProfileSettings({ profile, refresh }) {
  const [busy, wait] = useState(false),
    [message, show] = useState("");
  async function save(e) {
    e.preventDefault();
    const data = Object.fromEntries(new FormData(e.currentTarget));
    wait(true);
    show("");
    try {
      const result = await api(
        "practice",
        { ...data, listed: !!data.listed },
        "PUT",
      );
      show(
        result.listed
          ? "Profile listed in Find a doctor."
          : "Profile saved. Only your private code works for new requests.",
      );
      refresh();
    } catch (e) {
      show(e.message);
    } finally {
      wait(false);
    }
  }
  return (
    <details className="profileSettings">
      <summary>
        Directory profile · {profile.listed ? "Listed" : "Private"}
      </summary>
      <form onSubmit={save}>
        <label>
          Specialization
          <input
            minLength={2}
            maxLength={80}
            name="specialization"
            defaultValue={profile.specialization || ""}
          />
        </label>
        <label>
          Clinic or practice (optional)
          <input
            maxLength={100}
            name="clinic"
            defaultValue={profile.clinic || ""}
          />
        </label>
        <label>
          About your practice (optional)
          <textarea
            name="bio"
            maxLength={500}
            rows={3}
            defaultValue={profile.bio || ""}
          />
        </label>
        <label className="publish">
          <input
            name="listed"
            type="checkbox"
            defaultChecked={profile.listed}
          />
          List my name, registration number and profile details for signed-in
          patients.
        </label>
        <p>
          Unlisting keeps existing connections, pending requests and your
          private code active.
        </p>
        <button disabled={busy} className="primary">
          Save profile
        </button>
        <p role="status">{message}</p>
      </form>
    </details>
  );
}

function Portrait({ doctor }) {
  return (
    <i className={"badge badge" + (doctor.id % 4)}>
      {doctor.name
        .replace(/^Dr\.?\s+/i, "")
        .split(/\s+/)
        .slice(0, 2)
        .map((w) => w[0])
        .join("")
        .toUpperCase()}
    </i>
  );
}
function Profile({ doctor, demo, close, send, busy, error }) {
  const ref = useRef();
  useEffect(() => {
    const dialog = ref.current;
    dialog.showModal();
    return () => dialog.close();
  }, []);
  return (
    <dialog
      className="readingEditor directoryProfile"
      ref={ref}
      aria-labelledby="doctorName"
      onCancel={(e) => {
        e.preventDefault();
        if (!busy) close();
      }}
    >
      <div className="row">
        <Portrait doctor={doctor} />
        <button
          className="round"
          disabled={busy}
          onClick={close}
          aria-label="Close profile"
        >
          <X />
        </button>
      </div>
      <h2 id="doctorName">{doctor.name}</h2>
      <p>{doctor.specialization || "Specialization not provided"}</p>
      {doctor.clinic && (
        <p>
          <MapPin />
          {doctor.clinic}
        </p>
      )}
      <p>
        <IdCard />
        {demo ? "Sample profile" : "Self-reported"} · Registration{" "}
        {doctor.registration}
      </p>
      {doctor.bio && <p className="bio">{doctor.bio}</p>}
      {demo ? (
        <p>
          Preview only. Use a personal patient account to send requests to
          listed doctors.
        </p>
      ) : (
        <>
          <p className="consent">
            Sweety does not verify credentials. Confirm the doctor’s identity
            before sharing. Send your name to this doctor and share all past and
            future glucose reports with them in read-only mode once they accept?
          </p>
          <p role="alert">{error}</p>
          <div className="actions">
            <button disabled={busy} onClick={close}>
              Cancel
            </button>
            <button
              className="primary"
              disabled={busy}
              onClick={() => send(doctor.id)}
            >
              {busy ? "Sending…" : "Send request"}
            </button>
          </div>
        </>
      )}
    </dialog>
  );
}

export default function Directory({ demo, send, busy, error, clear }) {
  const [term, search] = useState(""),
    [specialty, filter] = useState(""),
    [page, move] = useState(1),
    [result, set] = useState(null),
    [doctor, preview] = useState(null),
    [version, reload] = useState(0);
  useEffect(() => {
    set(null);
    let active = true;
    const timer = setTimeout(async () => {
      const q = term.trim().toLowerCase(),
        specialization = specialty.trim().toLowerCase();
      try {
        const data = demo
          ? {
              doctors: samples.filter(
                (d) =>
                  (d.name.toLowerCase().includes(q) ||
                    d.specialization.toLowerCase().includes(q)) &&
                  d.specialization.toLowerCase().includes(specialization),
              ),
            }
          : await api(
              "doctors?" + new URLSearchParams({ q, specialization, page }),
            );
        if (active) set(data);
      } catch (e) {
        if (active) set({ error: e.message });
      }
    }, 200);
    return () => {
      active = false;
      clearTimeout(timer);
    };
  }, [term, specialty, page, demo, version]);
  return (
    <section className="directory" aria-label="Find a doctor">
      <div className="row">
        <h2>Find a doctor</h2>
        <small>{demo ? "Sample profiles" : "Doctor profiles"}</small>
      </div>
      {!demo && (
        <p>
          Doctor accounts activate automatically. Sweety does not verify
          credentials. Use sample data only.
        </p>
      )}
      <div className="directorySearch">
        <label>
          <Search />
          <input
            aria-label="Search doctors"
            type="search"
            maxLength={100}
            placeholder="Doctor name or specialty"
            value={term}
            onChange={(e) => {
              search(e.target.value);
              move(1);
            }}
          />
        </label>
        <label>
          <Stethoscope />
          <input
            aria-label="Filter by specialization"
            type="search"
            maxLength={80}
            placeholder="Specialization"
            value={specialty}
            onChange={(e) => {
              filter(e.target.value);
              move(1);
            }}
          />
        </label>
      </div>
      {!result ? (
        <p role="status">Finding doctors…</p>
      ) : result.error ? (
        <button onClick={() => reload((v) => v + 1)}>
          Could not load doctors. Retry
        </button>
      ) : (
        <>
          {!result.doctors.length && (
            <div className="panel">
              <p>
                {term || specialty
                  ? "No matching doctors. Try a different name or specialization."
                  : "No doctors are listed yet. You can still use a private doctor code."}
              </p>
              {(term || specialty || page > 1) && (
                <button
                  onClick={() => {
                    search("");
                    filter("");
                    move(1);
                  }}
                >
                  Reset search
                </button>
              )}
            </div>
          )}
          <div className="directoryRows">
            {result.doctors.map((d) => (
              <button
                key={d.id}
                className="doctorCard"
                onClick={() => {
                  clear();
                  preview(d);
                }}
              >
                <Portrait doctor={d} />
                <span>
                  <b>{d.name}</b>
                  <small>
                    {d.specialization || "Specialization not provided"}
                  </small>
                  {d.clinic && <small>{d.clinic}</small>}
                </span>
                <ChevronRight />
              </button>
            ))}
          </div>
          {(page > 1 || result.more) && (
            <div className="row">
              <button disabled={page === 1} onClick={() => move(page - 1)}>
                Previous
              </button>
              Page {page}
              <button disabled={!result.more} onClick={() => move(page + 1)}>
                Next
              </button>
            </div>
          )}
        </>
      )}
      {doctor && (
        <Profile
          doctor={doctor}
          demo={demo}
          busy={busy}
          error={error}
          send={send}
          close={() => {
            clear();
            preview(null);
            reload((v) => v + 1);
          }}
        />
      )}
    </section>
  );
}
