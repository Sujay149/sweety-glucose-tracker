export const slots = [
  "Morning (fasting)",
  "After breakfast",
  "After lunch",
  "After dinner",
];
export function today(d = new Date()) {
  return [
    d.getFullYear(),
    String(d.getMonth() + 1).padStart(2, "0"),
    String(d.getDate()).padStart(2, "0"),
  ].join("-");
}
export function dateError(day) {
  if (
    typeof day !== "string" ||
    !/^\d{4}-\d\d-\d\d$/.test(day) ||
    day < "0001-02-01" ||
    isNaN(Date.parse(day)) ||
    new Date(day).toISOString().slice(0, 10) !== day
  )
    return "Choose a valid date.";
  if (day > today()) return "Date cannot be in the future.";
}
export function validate({ day, value, slot }) {
  if (dateError(day)) return dateError(day);
  if (!Number.isInteger(slot) || !slots[slot]) return "Choose a time slot.";
  if (value == null || value === "") return "Please enter a glucose value.";
  if (!Number.isInteger(value) || value < 40 || value > 600)
    return "Enter a whole number between 40 and 600 mg/dl.";
}
