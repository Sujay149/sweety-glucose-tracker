// @vitest-environment jsdom
import React from "react";
import { it, expect, vi, afterEach, beforeAll } from "vitest";
import {
  fireEvent,
  render,
  screen,
  cleanup,
  within,
} from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { Editor } from "./ReadingDialogs";
import Doctor from "./Doctor";
import ReportView from "./ReportView";
import { api } from "./client";
vi.mock("./client", async (importOriginal) => ({
  ...(await importOriginal()),
  api: vi.fn(),
}));
beforeAll(() => {
  window.matchMedia = () => ({ matches: false });
  HTMLDialogElement.prototype.showModal = function () {
    this.open = true;
  };
  HTMLDialogElement.prototype.close = function () {
    this.open = false;
  };
});
afterEach(() => {
  cleanup();
  vi.resetAllMocks();
});
const day = "2024-04-12";
async function save(value, item = { day, slot: 0 }) {
  const done = vi.fn();
  const user = userEvent.setup();
  render(<Editor item={item} close={vi.fn()} done={done} />);
  const field = screen.getByLabelText("Blood glucose");
  await user.clear(field);
  if (value) await user.type(field, value);
  await user.click(
    screen.getByRole("button", {
      name: item.id ? "Save changes" : "Save reading",
    }),
  );
  return done;
}
it.each(["", "39", "601", "92.5"])(
  'rejects invalid input "%s"',
  async (value) => {
    await save(value);
    expect(screen.getByRole("alert").textContent).toContain(
      value ? "whole number" : "Please enter",
    );
    expect(api).not.toHaveBeenCalled();
  },
);
it("adds a reading with numeric slot and value", async () => {
  const done = await save("98");
  expect(api).toHaveBeenCalledWith(
    "readings",
    { day, slot: 0, value: 98 },
    "POST",
  );
  expect(done).toHaveBeenCalledWith(day);
});
it("edits the selected record", async () => {
  await save("111", { day, id: 7, slot: 2, value: 100 });
  expect(api).toHaveBeenCalledWith(
    "readings/7",
    { day, slot: 2, value: 111 },
    "PUT",
  );
});
it("keeps the editor open on a duplicate", async () => {
  api.mockRejectedValueOnce(Error("Duplicate slot"));
  const done = await save("111");
  expect(screen.getByRole("alert").textContent).toBe("Duplicate slot");
  expect(done).not.toHaveBeenCalled();
});
it("lists each recorded slot in the daily report", () => {
  render(
    <ReportView
      day={day}
      period="daily"
      report={{
        start: day,
        finish: day,
        low: 81,
        high: 101,
        count: 2,
        average: "91.0",
        readings: [
          { day, id: 1, slot: 0, value: 81 },
          { day, id: 2, slot: 2, value: 101 },
        ],
      }}
    />,
  );
  const rows = within(screen.getByRole("list")).getAllByRole("listitem");
  expect(rows.map((r) => r.textContent)).toEqual([
    "Morning (fasting)81 mg/dL",
    "After lunch101 mg/dL",
  ]);
});

it("refreshes an open doctor report on focus when the patient journal changes", async () => {
  let value = 95;
  api.mockImplementation(async (path) => {
    if (path === "practice") return { demo: true };
    if (path === "patients")
      return [
        { id: 1, name: "Test patient", revision: String(value), latest: day },
      ];
    if (path.startsWith("readings?"))
      return {
        start: day,
        finish: day,
        low: value,
        high: value,
        average: value.toFixed(1),
        count: 1,
        readings: [{ id: 1, day, slot: 0, value }],
      };
    throw Error(path);
  });
  render(<Doctor />);
  expect((await screen.findByRole("listitem")).textContent).toContain(
    "95 mg/dL",
  );
  value = 117;
  fireEvent.focus(window);
  await screen.findByText("117 mg/dL", { exact: false });
  expect(screen.getByRole("listitem").textContent).toContain("117 mg/dL");
});
