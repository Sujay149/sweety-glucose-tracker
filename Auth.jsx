import React, { useEffect, useState } from "react";
import {
  ArrowRight,
  Eye,
  EyeOff,
  Mail,
  LockKeyhole,
  UserRound,
} from "lucide-react";
import "./auth.css";

const patientDemo = { email: "maya@example.com", password: "SweetyDemo42" };

function Landscape() {
  return (
    <svg
      className="landscape"
      aria-hidden="true"
      viewBox="0 0 600 420"
      preserveAspectRatio="none"
    >
      <circle cx="418" cy="144" r="87" fill="#ffdf8b" />
      <path
        fill="#f7fbff"
        d="M40 110h155c-3-14-15-23-32-21-14-46-76-37-81 2-18-7-34 5-42 19M475 125h109c-10-15-22-16-32-13-9-31-52-26-54 3-10-3-19 2-23 10"
      />
      <path
        d="M228 61q13-1 18 10 5-12 18-13M275 33q9 0 13 7 4-8 12-9M292 85q10-1 15 7 4-10 14-11"
        fill="none"
        stroke="#324c62"
        strokeWidth="3"
        strokeLinecap="round"
      />
      <path fill="#a5bcdc" d="M0 156Q104 128 237 203T600 167V420H0Z" />
      <path fill="#c4b9db" d="M0 289Q155 255 352 180Q495 124 600 181V420H0Z" />
      <path fill="#e2eac9" d="M0 210Q118 149 313 250T600 269V420H0Z" />
      <path fill="#a9c696" d="M0 348Q148 338 339 255T600 221V420H0Z" />
      <path fill="#779f85" d="M0 274Q160 230 350 340T600 342V420H0Z" />
      <path fill="#4d7869" d="M0 407Q139 412 344 346T600 322V420H0Z" />
      <path
        d="M201 440C235 337 560 360 400 295S155 255 154 186"
        stroke="#fff5da"
        strokeWidth="40"
        fill="none"
      />
      <path
        d="M201 440C235 337 560 360 400 295S155 255 154 186"
        stroke="#534f42"
        strokeWidth="3"
        strokeDasharray="3 12"
        strokeLinecap="round"
        fill="none"
      />
      {[
        [83, 269, 1],
        [46, 275, 0.65],
        [518, 253, 1.25],
        [560, 249, 0.8],
        [120, 373, 0.82],
        [481, 395, 0.58],
      ].map(([x, y, k]) => (
        <g
          key={x}
          transform={"translate(" + x + " " + y + ") scale(" + k + ")"}
        >
          <ellipse cy="-49" rx="17" ry="42" fill="#244f47" />
          <path
            d="M0 0V-68M0-27l-10-12M0-42l8-10"
            stroke="#142f2c"
            strokeWidth="3"
            fill="none"
          />
        </g>
      ))}
      {[
        [154, 186],
        [306, 267],
        [394, 349],
      ].map(([x, y]) => (
        <circle
          key={x}
          cx={x}
          cy={y}
          r="9"
          stroke="#111"
          strokeWidth="4"
          fill="white"
        />
      ))}
      <path
        d="M154 177C145 166 124 152 124 134a30 30 0 1 1 60 0c0 18-21 32-30 43"
        fill="#101010"
      />
      <path
        d="M154 117c-3 6-12 13-12 20a12 12 0 1 0 24 0c0-7-9-14-12-20"
        fill="#fff"
      />
    </svg>
  );
}

export default function Auth({ api, logo, setUser, expired }) {
  const [doctor, asDoctor] = useState(false);
  const demo = doctor
    ? { email: "doctor@example.com", password: "SweetyDoctor42" }
    : patientDemo;
  const [role, setRole] = useState("patient");
  const [signup, toggle] = useState(false),
    [visible, reveal] = useState(false),
    [busy, saving] = useState(false),
    [error, warn] = useState("");
  useEffect(() => {
    const previous = document.title;
    document.title = (signup ? "Sign up" : "Log in") + " · Sweety";
    return () => {
      document.title = previous;
    };
  }, [signup]);
  async function submit(e) {
    e.preventDefault();
    if (busy) return;
    const data = Object.fromEntries(new FormData(e.currentTarget));
    if (signup && !data.name.trim()) return warn("Enter your name.");
    if (new TextEncoder().encode(data.password).length > 72)
      return warn("Use a shorter password (maximum 72 bytes).");
    saving(true);
    warn("");
    try {
      setUser(await api(signup ? "register" : "login", data));
    } catch (e) {
      warn(
        e instanceof TypeError
          ? "Could not connect. Check your connection and try again."
          : e.message,
      );
      saving(false);
    }
  }
  return (
    <div className="auth">
      <div className="authShell">
        <div className="scene">
          {logo}
          <p>
            Your glucose,
            <br />
            day by day.
          </p>
          <Landscape />
        </div>
        <form onSubmit={submit} aria-labelledby="authTitle">
          <h1 id="authTitle">{signup ? "Create account" : "Welcome back"}</h1>
          <p>
            {signup
              ? role === "doctor"
                ? "Signed-in patients will see your name, specialization and registration number. You can hide your profile after signup."
                : "Your journal starts private. Choose a doctor later in My doctor."
              : expired
                ? "Your session expired. Log in to continue."
                : "Log in to your glucose journal."}
          </p>
          {!signup && (
            <section className="demoBox" aria-label="Demo account">
              <div className="row">
                <select
                  aria-label="Demo account"
                  value={doctor ? "doctor" : "patient"}
                  onChange={(e) => {
                    const isDoctor = e.target.value === "doctor";
                    asDoctor(isDoctor);
                    const form = e.target.form;
                    form.elements.email.value = isDoctor
                      ? "doctor@example.com"
                      : patientDemo.email;
                    form.elements.password.value = isDoctor
                      ? "SweetyDoctor42"
                      : patientDemo.password;
                    reveal(false);
                    warn("");
                  }}
                >
                  <option value="patient">Patient demo</option>
                  <option value="doctor">Doctor demo</option>
                </select>
                <button
                  type="button"
                  disabled={busy}
                  onClick={(e) => {
                    const form = e.currentTarget.form;
                    form.elements.email.value = demo.email;
                    form.elements.password.value = demo.password;
                    warn("");
                    reveal(false);
                    form.querySelector(".primary").focus();
                  }}
                >
                  Fill demo details
                </button>
              </div>
              <dl>
                <dt>Email</dt>
                <dd>{demo.email}</dd>
                <dt>Password</dt>
                <dd>{demo.password}</dd>
              </dl>
              <p>
                {doctor
                  ? "View assigned patients’ reports in read-only mode."
                  : "A fresh sample journal opens each time you log in."}
              </p>
            </section>
          )}
          {signup && (
            <div className="rolePicker">
              <input type="hidden" name="role" value={role} />
              {["patient", "doctor"].map((r) => (
                <button
                  key={r}
                  type="button"
                  aria-pressed={role === r}
                  onClick={() => {
                    setRole(r);
                    warn("");
                  }}
                >
                  {r === "patient" ? "Patient" : "Doctor"}
                </button>
              ))}
            </div>
          )}
          {signup && role === "doctor" && (
            <label>
              Medical registration number
              <span>
                <UserRound />
                <input
                  name="registration"
                  placeholder="Registration number"
                  minLength={3}
                  maxLength={64}
                  required
                />
              </span>
            </label>
          )}
          {signup && role === "doctor" && (
            <label>
              Specialization
              <span>
                <UserRound />
                <input
                  required
                  name="specialization"
                  minLength={2}
                  maxLength={80}
                  placeholder="e.g. Endocrinology"
                />
              </span>
            </label>
          )}
          {signup && (
            <label>
              Full name
              <span>
                <UserRound />
                <input
                  name="name"
                  placeholder="Your name"
                  autoComplete="name"
                  required
                />
              </span>
            </label>
          )}
          <label>
            Email address
            <span>
              <Mail />
              <input
                key={signup ? "signup-email" : "login-email"}
                name="email"
                type="email"
                autoComplete="email"
                placeholder="you@example.com"
                required
              />
            </span>
          </label>
          <label htmlFor="password">Password</label>
          <span className="passwordField">
            <LockKeyhole />
            <input
              id="password"
              name="password"
              key={signup ? "new" : "returning"}
              type={visible ? "text" : "password"}
              autoComplete={signup ? "new-password" : "current-password"}
              minLength={8}
              required
              placeholder={
                signup ? "At least 8 characters" : "Enter your password"
              }
            />
            <button
              type="button"
              aria-label={visible ? "Hide password" : "Show password"}
              onClick={() => reveal(!visible)}
            >
              {visible ? <EyeOff /> : <Eye />}
            </button>
          </span>
          <p role="alert">{error}</p>
          <button className="primary" disabled={busy}>
            {busy ? "Please wait…" : signup ? "Sign up" : "Log in"}{" "}
            <ArrowRight />
          </button>
          <div className="switchMode">
            {signup ? "Already have an account?" : "New to Sweety?"}{" "}
            <button
              type="button"
              disabled={busy}
              onClick={() => {
                toggle(!signup);
                setRole("patient");
                warn("");
                reveal(false);
              }}
            >
              {signup ? "Log in" : "Sign up"}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
