import Directory from "./Directory.jsx";
import React, { useState, useEffect } from "react";
import { Stethoscope, RefreshCw, ShieldCheck } from "lucide-react";
import { api } from "./client";
import "./connections.css";

export default function MyDoctor({ demo }) {
  const [link, set] = useState(),
    [code, type] = useState(""),
    [match, preview] = useState(null),
    [busy, wait] = useState(false),
    [error, warn] = useState(""),
    [confirm, ask] = useState(false);
  async function refresh() {
    try {
      set((await api("connection")).link);
    } catch (e) {
      warn(e.message);
    }
  }
  useEffect(() => {
    if (demo) return;
    refresh();
    const update = () => {
      if (!document.hidden) refresh();
    };
    window.addEventListener("focus", update);
    const timer = setInterval(update, 15000);
    return () => {
      clearInterval(timer);
      window.removeEventListener("focus", update);
    };
  }, [demo]);
  async function act(path, body, method) {
    wait(true);
    warn("");
    try {
      const result = await api(path, body, method);
      if (path === "lookup") preview(result);
      else {
        preview(null);
        type("");
        ask(false);
        await refresh();
      }
    } catch (e) {
      warn(e.message);
      await refresh();
    } finally {
      wait(false);
    }
  }
  const connected = link?.status === "accepted",
    pending = link?.status === "pending";
  return (
    <main className="care">
      <section className="hero">
        <h1>My doctor</h1>
        {!demo && (
          <button aria-label="Refresh connection" onClick={refresh}>
            <RefreshCw />
          </button>
        )}
      </section>
      <div className="careGrid">
        <section className="panel">
          <i className="badge badge3">
            <Stethoscope />
          </i>
          {demo ? (
            <>
              <h2>Sample journal</h2>
              <p>
                Sign up as a patient to connect with a doctor. Demo accounts
                cannot share records.
              </p>
            </>
          ) : link === undefined ? (
            <p>Checking your connection…</p>
          ) : link ? (
            <div aria-live="polite">
              <h2>{link.name}</h2>
              <p>{link.specialization}</p>
              <b>
                {link.verification !== "verified"
                  ? "Access suspended"
                  : connected
                    ? "Connected"
                    : pending
                      ? "Awaiting approval"
                      : "Request declined"}
              </b>
              <p>
                {link.verification !== "verified"
                  ? "This doctor cannot view your reports."
                  : connected
                    ? "Your doctor can view your reports. Disconnect to stop future access."
                    : pending
                      ? "Your doctor can see your name. Your readings stay private until acceptance."
                      : "No readings were shared. Clear this request to choose a doctor."}
              </p>
              {connected && confirm ? (
                <div className="actions">
                  <button onClick={() => ask(false)}>Keep connection</button>
                  <button
                    className="danger"
                    disabled={busy}
                    onClick={() =>
                      act("connection/" + link.id, undefined, "DELETE")
                    }
                  >
                    Confirm disconnect
                  </button>
                </div>
              ) : (
                <button
                  disabled={busy}
                  className="primary"
                  onClick={() =>
                    connected
                      ? ask(true)
                      : act("connection/" + link.id, undefined, "DELETE")
                  }
                >
                  {connected
                    ? "Disconnect"
                    : pending
                      ? "Cancel request"
                      : "Clear request"}
                </button>
              )}
            </div>
          ) : match ? (
            <>
              <h2>{match.name}</h2>
              <p>Code · {match.code}</p>
              <p>
                Sweety does not verify credentials. Confirm this doctor’s
                identity before sharing.
              </p>
              <p>
                Send your name to this doctor and allow read-only access to all
                past and future glucose reports once accepted?
              </p>
              <div className="actions">
                <button onClick={() => preview(null)}>Back</button>
                <button
                  className="primary"
                  disabled={busy}
                  onClick={() =>
                    act("connection", { code: match.code, consent: true })
                  }
                >
                  Send request
                </button>
              </div>
            </>
          ) : (
            <>
              <h2>No doctor connected</h2>
              <p>Browse the directory or enter your doctor’s private code.</p>
              <form
                onSubmit={(e) => {
                  e.preventDefault();
                  act("lookup", { code });
                }}
              >
                <label>
                  Doctor code
                  <input
                    required
                    value={code}
                    maxLength={12}
                    placeholder="12-character code"
                    onChange={(e) => type(e.target.value.toUpperCase())}
                  />
                </label>
                <button className="primary" disabled={busy}>
                  Find by code
                </button>
              </form>
            </>
          )}
          <p role="alert">{error}</p>
        </section>
        <section className="panel">
          <i className="badge badge2">
            <ShieldCheck />
          </i>
          <h2>You control access</h2>
          <p>
            Connecting is optional. Only one doctor can be connected at a time.
          </p>
          <p>
            Your doctor can read your reports but cannot add, change or delete
            your readings.
          </p>
          <p>Cancel a pending request or disconnect here at any time.</p>
        </section>
      </div>
      {(demo || link === null) && !match && (
        <Directory
          demo={demo}
          send={(doctorId) => act("connection", { doctorId, consent: true })}
          busy={busy}
          error={error}
          clear={() => warn("")}
        />
      )}
    </main>
  );
}
