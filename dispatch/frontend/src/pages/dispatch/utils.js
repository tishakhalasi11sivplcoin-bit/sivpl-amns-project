const MONTH_NAMES = [
  "January",
  "February",
  "March",
  "April",
  "May",
  "June",
  "July",
  "August",
  "September",
  "October",
  "November",
  "December"
];
function todayDateIso() {
  const d = /* @__PURE__ */ new Date();
  return `${d.getFullYear()}-${pad2(d.getMonth() + 1)}-${pad2(d.getDate())}`;
}
function startOfMonthIso() {
  return todayDateIso().slice(0, 8) + "01";
}
function isoToDdMmYyyy(iso) {
  const [y, m, d] = iso.split("-");
  if (!y || !m || !d) return iso;
  return `${d}/${m}/${y}`;
}
function monthFromIso(iso) {
  const m = parseInt((iso || "").split("-")[1] ?? "0", 10);
  return m >= 1 && m <= 12 ? MONTH_NAMES[m - 1] : "";
}
function sheetTabFromIso(iso) {
  const monthName = monthFromIso(iso);
  const yy = (iso || "").split("-")[0]?.slice(-2) ?? "";
  return monthName && yy ? `Dispatch-${monthName}.${yy}` : "Dispatch";
}
function minutesToHhmm(min) {
  if (min == null || !Number.isFinite(min) || min < 0) return "";
  const h = Math.min(99, Math.floor(min / 60));
  const m = Math.floor(min % 60);
  return `${pad2(h)}:${pad2(m)}`;
}
function csvEscape(v) {
  let s = v == null ? "" : String(v);
  if (s.length && /^[=+\-@\t\r]/.test(s)) s = "'" + s;
  if (/[",\n]/.test(s)) s = '"' + s.replace(/"/g, '""') + '"';
  return s;
}
function downloadCsv(filename, lines) {
  const blob = new Blob([lines.join("\n")], { type: "text/csv;charset=utf-8" });
  const url = URL.createObjectURL(blob);
  const a = document.createElement("a");
  a.href = url;
  a.download = filename;
  a.click();
  URL.revokeObjectURL(url);
}
function efficiencyColor(eff) {
  if (eff >= 1.5) return "bg-emerald-600 text-white";
  if (eff >= 1.2) return "bg-emerald-500 text-white";
  if (eff >= 1) return "bg-lime-400 text-slate-900";
  if (eff >= 0.9) return "bg-amber-300 text-slate-900";
  if (eff >= 0.8) return "bg-orange-400 text-white";
  return "bg-rose-500 text-white";
}
function pad2(n) {
  return String(n).padStart(2, "0");
}
export {
  MONTH_NAMES,
  csvEscape,
  downloadCsv,
  efficiencyColor,
  isoToDdMmYyyy,
  minutesToHhmm,
  monthFromIso,
  sheetTabFromIso,
  startOfMonthIso,
  todayDateIso
};
