export function series(report, filter = "all") {
  const days = [];
  const start = Date.parse(report.start);
  for (let ms = start; ms <= Date.parse(report.finish); ms += 86400000) {
    const day = new Date(ms).toISOString().slice(0, 10);
    const values = report.readings.filter(
      (r) => r.day === day && (filter === "all" || r.slot === Number(filter)),
    );
    const value = values.length
      ? Number(
          (values.reduce((s, r) => s + r.value, 0) / values.length).toFixed(1),
        )
      : null;
    days.push({ day, value, count: values.length });
  }
  return days;
}
export function csv(report, slots) {
  return [
    "Date,Time slot,Glucose (mg/dl)",
    ...report.readings.map((r) => [r.day, slots[r.slot], r.value].join(",")),
  ].join("\r\n");
}
