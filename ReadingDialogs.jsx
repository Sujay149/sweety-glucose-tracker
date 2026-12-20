import React, { useEffect, useState } from "react";
import { Badge } from "./HistoryPage";
import {
  Trash2,
  Minus,
  CheckCircle2,
  Droplet,
  Plus,
  CalendarDays,
  X,
  ChevronLeft,
  ChevronRight,
} from "lucide-react";
import { slots, today, validate } from "./shared";
import { api, format } from "./client";
import "./editor.css";
export function DeleteReading({ reading, close, done }) {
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
export function Editor({ item, close, done }) {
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
