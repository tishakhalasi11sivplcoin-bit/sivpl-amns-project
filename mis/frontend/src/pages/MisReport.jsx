import { useEffect, useMemo, useState } from "react";
const REPORTS = [
  {
    key: "mrp1",
    title: "MRP1 Productivity Dash Board",
    subtitle: "Weekly & monthly production performance for AMNS",
    emoji: "\u{1F4CA}",
    accent: "indigo"
  },
  {
    key: "hemm-dp",
    title: "HEMM D-P Dash Board",
    subtitle: "Per-equipment diesel \xD7 productivity (weekly / monthly)",
    emoji: "\u26FD",
    accent: "amber"
  },
  {
    key: "driver",
    title: "Driver Dashboard",
    subtitle: "Operator \u2194 equipment days (pivoted both ways)",
    emoji: "\u{1F69A}",
    accent: "emerald"
  }
];
function MisReport() {
  const [reportKey, setReportKey] = useState("mrp1");
  const active = REPORTS.find((r) => r.key === reportKey) ?? REPORTS[0];
  return <div className="min-h-screen bg-slate-50 text-slate-900">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 py-6">
        <div className="pt-2">
          <a
    href="/master-dashboard/"
    className="inline-flex items-center gap-1 text-sm font-medium text-indigo-700 hover:text-indigo-900 hover:underline"
  >
            ← Back to Dashboard
          </a>
        </div>

        <header className="mt-4">
          <h1 className="text-2xl sm:text-3xl font-bold tracking-tight text-slate-900">
            MIS Reports
          </h1>
          <p className="mt-1 text-sm text-slate-500">
            Production MIS dashboards for AMNS. Pick a report from the list.
          </p>
        </header>

        <div className="mt-5 flex flex-col lg:flex-row gap-4">
          <ReportListNav
    reports={REPORTS}
    active={reportKey}
    onPick={setReportKey}
  />
          <div className="flex-1 min-w-0">
            {active.key === "mrp1" && <Mrp1Dashboard />}
            {active.key === "hemm-dp" && <HemmDashboard />}
            {active.key === "driver" && <DriverDashboard />}
          </div>
        </div>
      </div>
    </div>;
}
function ReportListNav({
  reports,
  active,
  onPick
}) {
  const accentMap = {
    indigo: { bg: "bg-indigo-50", text: "text-indigo-700", sub: "text-indigo-500" },
    emerald: { bg: "bg-emerald-50", text: "text-emerald-700", sub: "text-emerald-500" },
    amber: { bg: "bg-amber-50", text: "text-amber-700", sub: "text-amber-500" },
    rose: { bg: "bg-rose-50", text: "text-rose-700", sub: "text-rose-500" }
  };
  return <aside className="bg-white rounded-lg border border-slate-200 p-3 self-start lg:sticky lg:top-4 w-full lg:w-[280px] shrink-0">
      <div className="text-[11px] font-semibold tracking-wider text-slate-500 uppercase px-2 mb-2">
        Reports
      </div>
      <ul className="space-y-1">
        {reports.map((r) => {
    const isActive = r.key === active;
    const c = accentMap[r.accent];
    return <li key={r.key}>
              <button
      type="button"
      onClick={() => onPick(r.key)}
      className={`w-full text-left px-3 py-2 rounded-md transition flex items-start gap-2 ${isActive ? `${c.bg} ${c.text}` : "hover:bg-slate-50 text-slate-700"}`}
      data-testid={`nav-report-${r.key}`}
    >
                <span className="text-base leading-none mt-0.5">{r.emoji}</span>
                <div className="flex-1 min-w-0">
                  <div className="text-sm font-semibold">{r.title}</div>
                  <div className={`text-xs ${isActive ? c.sub : "text-slate-500"}`}>
                    {r.subtitle}
                  </div>
                </div>
              </button>
            </li>;
  })}
      </ul>
      <div className="mt-3 px-2 pt-3 border-t border-slate-100 text-[11px] text-slate-400">
        More reports coming soon.
      </div>
    </aside>;
}
function Mrp1Dashboard() {
  const [section, setSection] = useState("weekly");
  return <div className="space-y-4">
      <div className="bg-white rounded-lg border border-slate-200 p-4">
        <div className="flex items-start justify-between gap-3 flex-wrap">
          <div>
            <div className="text-[11px] uppercase tracking-widest text-slate-500">
              Report
            </div>
            <h2 className="text-xl font-bold text-slate-900">
              MRP1 Productivity Dash Board
            </h2>
            <p className="text-sm text-slate-500 mt-0.5">
              {section === "weekly" ? "Week-on-week production performance for AMNS." : "Month-on-month production performance for AMNS."}
            </p>
          </div>
          <div className="flex items-center gap-2">
            <SectionPill
    label="Weekly"
    active={section === "weekly"}
    onClick={() => setSection("weekly")}
    accent="emerald"
  />
            <SectionPill
    label="Monthly"
    active={section === "monthly"}
    onClick={() => setSection("monthly")}
    accent="indigo"
  />
          </div>
        </div>
      </div>

      <div>
        {section === "weekly" ? <WeeklyReports /> : <MonthlyReports />}
      </div>
    </div>;
}
function SectionPill({
  label,
  active,
  onClick,
  accent
}) {
  const base = "px-4 py-2 text-sm font-semibold rounded-lg border transition";
  const inactive = "bg-white border-slate-200 text-slate-600 hover:bg-slate-50";
  const activeCls = accent === "emerald" ? "bg-emerald-600 border-emerald-600 text-white shadow-sm" : "bg-indigo-600 border-indigo-600 text-white shadow-sm";
  return <button
    type="button"
    onClick={onClick}
    className={`${base} ${active ? activeCls : inactive}`}
  >
      {label}
    </button>;
}
function defaultSatFriRange() {
  const today = /* @__PURE__ */ new Date();
  const dow = today.getDay();
  const daysBackToFriday = (dow - 5 + 7) % 7 || 7;
  const friday = new Date(today);
  friday.setDate(friday.getDate() - daysBackToFriday);
  const saturday = new Date(friday);
  saturday.setDate(saturday.getDate() - 6);
  return { from: toIso(saturday), to: toIso(friday) };
}
function toIso(d) {
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`;
}
function shiftWeek(from, to, weeks) {
  const f = /* @__PURE__ */ new Date(`${from}T00:00:00`);
  const t = /* @__PURE__ */ new Date(`${to}T00:00:00`);
  f.setDate(f.getDate() + weeks * 7);
  t.setDate(t.getDate() + weeks * 7);
  return { from: toIso(f), to: toIso(t) };
}
function fmtDateShort(iso) {
  const [y, m, d] = iso.split("-");
  return `${d}-${m}-${y}`;
}
function dayName(iso) {
  const dt = /* @__PURE__ */ new Date(`${iso}T00:00:00`);
  return ["Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat"][dt.getDay()];
}
function WeeklyReports() {
  const initial = useMemo(() => defaultSatFriRange(), []);
  const [from, setFrom] = useState(initial.from);
  const [to, setTo] = useState(initial.to);
  const [data, setData] = useState(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState(null);
  useEffect(() => {
    let cancelled = false;
    setLoading(true);
    setError(null);
    const url = `/api/trip-log/mis-weekly?from=${encodeURIComponent(from)}&to=${encodeURIComponent(to)}`;
    fetch(url).then((r) => r.json()).then((j) => {
      if (cancelled) return;
      if (!j?.ok) {
        setError(String(j?.error ?? "Failed to load"));
        setData(null);
      } else {
        setData(j);
      }
    }).catch((e) => {
      if (!cancelled) setError(String(e));
    }).finally(() => {
      if (!cancelled) setLoading(false);
    });
    return () => {
      cancelled = true;
    };
  }, [from, to]);
  const days = data?.calendarDays ?? 7;
  function jumpWeek(delta) {
    const next = shiftWeek(from, to, delta);
    setFrom(next.from);
    setTo(next.to);
  }
  function thisWeek() {
    const r = defaultSatFriRange();
    setFrom(r.from);
    setTo(r.to);
  }
  return <div className="space-y-5">
      {
    /* Filter strip */
  }
      <div className="bg-white border border-slate-200 rounded-xl p-4 shadow-sm">
        <div className="flex flex-wrap items-end gap-3">
          <div>
            <label className="block text-xs font-semibold text-slate-600 mb-1">
              From {dayName(from) !== "Sat" && <span className="text-amber-600 font-normal">(not a Saturday)</span>}
            </label>
            <input
    type="date"
    value={from}
    onChange={(e) => setFrom(e.target.value)}
    className="border border-slate-300 rounded-md px-2 py-1.5 text-sm"
  />
          </div>
          <div>
            <label className="block text-xs font-semibold text-slate-600 mb-1">
              To {dayName(to) !== "Fri" && <span className="text-amber-600 font-normal">(not a Friday)</span>}
            </label>
            <input
    type="date"
    value={to}
    onChange={(e) => setTo(e.target.value)}
    className="border border-slate-300 rounded-md px-2 py-1.5 text-sm"
  />
          </div>
          <div className="flex items-end gap-2">
            <button
    type="button"
    onClick={() => jumpWeek(-1)}
    className="text-xs px-2.5 py-1.5 rounded-md border border-slate-300 hover:bg-slate-100"
  >
              ← Prev week
            </button>
            <button
    type="button"
    onClick={thisWeek}
    className="text-xs px-2.5 py-1.5 rounded-md border border-slate-300 hover:bg-slate-100"
  >
              Latest Sat-Fri
            </button>
            <button
    type="button"
    onClick={() => jumpWeek(1)}
    className="text-xs px-2.5 py-1.5 rounded-md border border-slate-300 hover:bg-slate-100"
  >
              Next week →
            </button>
          </div>
          <div className="ml-auto flex items-center gap-3">
            <div className="text-xs text-slate-500 text-right">
              Window: <strong>{fmtDateShort(from)}</strong> → <strong>{fmtDateShort(to)}</strong>
              {" \xB7 "}
              {days} calendar days
              {data && data.dataDays !== days && <span className="text-amber-600">
                  {" "}({data.dataDays} with data)
                </span>}
            </div>
            <button
    type="button"
    disabled={!data || loading}
    onClick={() => data && exportWeeklyCsv(data, days)}
    className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-semibold rounded-md bg-emerald-600 text-white hover:bg-emerald-700 disabled:bg-slate-300 disabled:cursor-not-allowed"
    title="Download as CSV (opens in Excel / paste-able into Google Sheets)"
  >
              📥 Export CSV
            </button>
          </div>
        </div>
      </div>

      {
    /* Section header */
  }
      <div className="border rounded-xl px-4 py-3 bg-emerald-50 border-emerald-200 text-emerald-800">
        <div className="text-sm font-bold tracking-wide uppercase">
          MRP1 Productivity Dash Board — Weekly
        </div>
      </div>

      {loading && !data && <div className="text-sm text-slate-500 py-6 text-center">Loading…</div>}
      {error && <div className="text-sm text-rose-600 py-3 px-4 bg-rose-50 border border-rose-200 rounded-md">
          Error: {error}
        </div>}

      {data && data.byReportType.length === 0 && <div className="bg-white border border-dashed border-slate-300 rounded-xl p-10 text-center text-sm text-slate-500">
          No data in this window.
        </div>}

      {data && data.byReportType.map((bucket) => <ProductivityTable
    key={bucket.reportType}
    reportType={bucket.reportType}
    activities={bucket.activities}
    grandTotal={bucket.grandTotal}
    days={days}
  />)}
    </div>;
}
function ProductivityTable({
  reportType,
  activities,
  grandTotal,
  days
}) {
  const ORDER = ["Idle", "Maintenance", "Non Productive", "Runing", "Shutdown Maintenance", "Temporary stop"];
  const sorted = [...activities].sort((a, b) => {
    const ai = ORDER.indexOf(a.activity);
    const bi = ORDER.indexOf(b.activity);
    if (ai === -1 && bi === -1) return a.activity.localeCompare(b.activity);
    if (ai === -1) return 1;
    if (bi === -1) return -1;
    return ai - bi;
  });
  return <div className="bg-white border border-slate-200 rounded-xl shadow-sm overflow-hidden">
      <div className="px-4 py-2.5 bg-slate-50 border-b border-slate-200 flex items-center justify-between">
        <div className="text-sm font-bold text-slate-800">{reportType}</div>
        <div className="text-xs text-slate-500">
          Grand Total: <strong>{grandTotal.toLocaleString("en-IN")}</strong> mins
          {" \xB7 "}Total Days: <strong>{days}</strong>
        </div>
      </div>
      <div className="overflow-x-auto">
        <table className="w-full text-sm">
          <thead>
            <tr className="bg-slate-100 text-slate-700">
              <th className="px-3 py-2 text-left font-semibold w-14">Sl. No</th>
              <th className="px-3 py-2 text-left font-semibold">Activities</th>
              <th className="px-3 py-2 text-right font-semibold">Duration (mins)</th>
              <th className="px-3 py-2 text-right font-semibold">%</th>
              <th className="px-3 py-2 text-right font-semibold">Mins/Day</th>
              <th className="px-3 py-2 text-right font-semibold">Hrs/Day</th>
            </tr>
          </thead>
          <tbody>
            {sorted.map((row, idx) => {
    const pct = grandTotal > 0 ? row.minutes / grandTotal * 100 : 0;
    const minsPerDay = days > 0 ? row.minutes / days : 0;
    const hrsPerDay = days > 0 ? row.minutes / (60 * days) : 0;
    return <tr key={row.activity} className="border-t border-slate-100">
                  <td className="px-3 py-2 text-slate-500">{idx + 1}</td>
                  <td className="px-3 py-2 font-medium text-slate-800">{row.activity}</td>
                  <td className="px-3 py-2 text-right tabular-nums">
                    {row.minutes.toLocaleString("en-IN")}
                  </td>
                  <td className="px-3 py-2 text-right tabular-nums text-slate-600">
                    {pct.toFixed(2)}%
                  </td>
                  <td className="px-3 py-2 text-right tabular-nums">
                    {Math.round(minsPerDay).toLocaleString("en-IN")}
                  </td>
                  <td className="px-3 py-2 text-right tabular-nums">
                    {hrsPerDay.toFixed(1)}
                  </td>
                </tr>;
  })}
            <tr className="border-t-2 border-slate-300 bg-slate-50 font-semibold">
              <td className="px-3 py-2" />
              <td className="px-3 py-2 text-slate-800">Grand Total</td>
              <td className="px-3 py-2 text-right tabular-nums">
                {grandTotal.toLocaleString("en-IN")}
              </td>
              <td className="px-3 py-2 text-right tabular-nums">100.00%</td>
              <td className="px-3 py-2 text-right tabular-nums">
                {days > 0 ? Math.round(grandTotal / days).toLocaleString("en-IN") : "\u2014"}
              </td>
              <td className="px-3 py-2 text-right tabular-nums">
                {days > 0 ? (grandTotal / (60 * days)).toFixed(1) : "\u2014"}
              </td>
            </tr>
          </tbody>
        </table>
      </div>
    </div>;
}
function lastCompleteMonthRange() {
  const today = /* @__PURE__ */ new Date();
  const firstOfThisMonth = new Date(today.getFullYear(), today.getMonth(), 1);
  const lastDayOfPrevMonth = new Date(firstOfThisMonth);
  lastDayOfPrevMonth.setDate(lastDayOfPrevMonth.getDate() - 1);
  const firstOfPrevMonth = new Date(lastDayOfPrevMonth.getFullYear(), lastDayOfPrevMonth.getMonth(), 1);
  return { from: toIso(firstOfPrevMonth), to: toIso(lastDayOfPrevMonth) };
}
function shiftMonth(from, to, months) {
  const f = /* @__PURE__ */ new Date(`${from}T00:00:00`);
  const target = new Date(f.getFullYear(), f.getMonth() + months, 1);
  const lastDay = new Date(target.getFullYear(), target.getMonth() + 1, 0);
  return { from: toIso(target), to: toIso(lastDay) };
}
function thisMonthRange() {
  const today = /* @__PURE__ */ new Date();
  const first = new Date(today.getFullYear(), today.getMonth(), 1);
  const last = new Date(today.getFullYear(), today.getMonth() + 1, 0);
  return { from: toIso(first), to: toIso(last) };
}
function monthLabel(iso) {
  const d = /* @__PURE__ */ new Date(`${iso}T00:00:00`);
  return d.toLocaleDateString("en-IN", { month: "long", year: "numeric" });
}
function MonthlyReports() {
  const initial = useMemo(() => lastCompleteMonthRange(), []);
  const [from, setFrom] = useState(initial.from);
  const [to, setTo] = useState(initial.to);
  const [data, setData] = useState(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState(null);
  useEffect(() => {
    let cancelled = false;
    setLoading(true);
    setError(null);
    const url = `/api/trip-log/mis-monthly?from=${encodeURIComponent(from)}&to=${encodeURIComponent(to)}&topN=10`;
    fetch(url).then((r) => r.json()).then((j) => {
      if (cancelled) return;
      if (!j?.ok) {
        setError(String(j?.error ?? "Failed to load"));
        setData(null);
      } else {
        setData(j);
      }
    }).catch((e) => {
      if (!cancelled) setError(String(e));
    }).finally(() => {
      if (!cancelled) setLoading(false);
    });
  }, [from, to]);
  const days = data?.calendarDays ?? 30;
  function jumpMonth(delta) {
    const next = shiftMonth(from, to, delta);
    setFrom(next.from);
    setTo(next.to);
  }
  function setThisMonth() {
    const r = thisMonthRange();
    setFrom(r.from);
    setTo(r.to);
  }
  function setLastMonth() {
    const r = lastCompleteMonthRange();
    setFrom(r.from);
    setTo(r.to);
  }
  return <div className="space-y-5">
      {
    /* Filter strip */
  }
      <div className="bg-white border border-slate-200 rounded-xl p-4 shadow-sm">
        <div className="flex flex-wrap items-end gap-3">
          <div>
            <label className="block text-xs font-semibold text-slate-600 mb-1">From</label>
            <input
    type="date"
    value={from}
    onChange={(e) => setFrom(e.target.value)}
    className="border border-slate-300 rounded-md px-2 py-1.5 text-sm"
  />
          </div>
          <div>
            <label className="block text-xs font-semibold text-slate-600 mb-1">To</label>
            <input
    type="date"
    value={to}
    onChange={(e) => setTo(e.target.value)}
    className="border border-slate-300 rounded-md px-2 py-1.5 text-sm"
  />
          </div>
          <div className="flex items-end gap-2">
            <button
    type="button"
    onClick={() => jumpMonth(-1)}
    className="text-xs px-2.5 py-1.5 rounded-md border border-slate-300 hover:bg-slate-100"
  >
              ← Prev month
            </button>
            <button
    type="button"
    onClick={setLastMonth}
    className="text-xs px-2.5 py-1.5 rounded-md border border-slate-300 hover:bg-slate-100"
  >
              Last full month
            </button>
            <button
    type="button"
    onClick={setThisMonth}
    className="text-xs px-2.5 py-1.5 rounded-md border border-slate-300 hover:bg-slate-100"
  >
              This month
            </button>
            <button
    type="button"
    onClick={() => jumpMonth(1)}
    className="text-xs px-2.5 py-1.5 rounded-md border border-slate-300 hover:bg-slate-100"
  >
              Next month →
            </button>
          </div>
          <div className="ml-auto flex items-center gap-3">
            <div className="text-right">
              <div className="text-base font-bold text-indigo-700">
                {monthLabel(from)}
                {monthLabel(from) !== monthLabel(to) && <span className="text-slate-500"> → {monthLabel(to)}</span>}
              </div>
              <div className="text-xs text-slate-500">
                {fmtDateShort(from)} → {fmtDateShort(to)} · {days} days
              </div>
            </div>
            <button
    type="button"
    disabled={!data || loading}
    onClick={() => data && exportMonthlyCsv(data, days)}
    className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-semibold rounded-md bg-indigo-600 text-white hover:bg-indigo-700 disabled:bg-slate-300 disabled:cursor-not-allowed"
    title="Download as CSV (opens in Excel / paste-able into Google Sheets)"
  >
              📥 Export CSV
            </button>
          </div>
        </div>
      </div>

      {loading && !data && <div className="text-sm text-slate-500 py-6 text-center">Loading…</div>}
      {error && <div className="text-sm text-rose-600 py-3 px-4 bg-rose-50 border border-rose-200 rounded-md">
          Error: {error}
        </div>}

      {data && data.byReportType.length === 0 && <div className="bg-white border border-dashed border-slate-300 rounded-xl p-10 text-center text-sm text-slate-500">
          No data in this window.
        </div>}

      {data && data.byReportType.length > 0 && <>
          {
    /* Section 1: Productivity Dashboard — 3-col grid */
  }
          <div className="border rounded-xl px-4 py-3 bg-indigo-50 border-indigo-200 text-indigo-800">
            <div className="text-sm font-bold tracking-wide uppercase">
              MRP1 Productivity Report — Dashboard
            </div>
            <div className="text-xs text-indigo-700/80 mt-0.5">
              Activity-wise breakdown across all report types
            </div>
          </div>
          <div className="grid grid-cols-1 lg:grid-cols-2 xl:grid-cols-3 gap-4">
            {data.byReportType.map((bucket) => <CompactProductivityTable
    key={bucket.reportType}
    reportType={bucket.reportType}
    activities={bucket.activities}
    grandTotal={bucket.grandTotal}
    days={days}
  />)}
          </div>

          {
    /* Section 2: Top Downtime Reasons — 3-col grid */
  }
          <div className="border rounded-xl px-4 py-3 bg-rose-50 border-rose-200 text-rose-800 mt-2">
            <div className="text-sm font-bold tracking-wide uppercase">
              Top 10 Downtime Reasons
            </div>
            <div className="text-xs text-rose-700/80 mt-0.5">
              Non-Runing minutes grouped by remarks — the biggest time sinks per
              report type
            </div>
          </div>
          <div className="grid grid-cols-1 lg:grid-cols-2 xl:grid-cols-3 gap-4">
            {data.byReportType.map((bucket) => <TopReasonsTable
    key={bucket.reportType}
    reportType={bucket.reportType}
    rows={bucket.topReasons}
    reasonsTotal={bucket.reasonsTotal}
    days={days}
  />)}
          </div>
        </>}
    </div>;
}
function CompactProductivityTable({
  reportType,
  activities,
  grandTotal,
  days
}) {
  const ORDER = ["Idle", "Maintenance", "Non Productive", "Runing", "Shutdown Maintenance", "Temporary stop"];
  const sorted = [...activities].sort((a, b) => {
    const ai = ORDER.indexOf(a.activity);
    const bi = ORDER.indexOf(b.activity);
    if (ai === -1 && bi === -1) return a.activity.localeCompare(b.activity);
    if (ai === -1) return 1;
    if (bi === -1) return -1;
    return ai - bi;
  });
  return <div className="bg-white border border-slate-200 rounded-xl shadow-sm overflow-hidden">
      <div className="px-3.5 py-2 bg-gradient-to-r from-indigo-600 to-indigo-500 text-white">
        <div className="text-sm font-bold">{reportType}</div>
        <div className="text-[11px] opacity-90">
          {grandTotal.toLocaleString("en-IN")} mins · {days} days
        </div>
      </div>
      <table className="w-full text-xs">
        <thead>
          <tr className="bg-slate-100 text-slate-600">
            <th className="px-2 py-1.5 text-left font-semibold w-8">#</th>
            <th className="px-2 py-1.5 text-left font-semibold">Activity</th>
            <th className="px-2 py-1.5 text-right font-semibold">Mins</th>
            <th className="px-2 py-1.5 text-right font-semibold">%</th>
            <th className="px-2 py-1.5 text-right font-semibold">M/D</th>
            <th className="px-2 py-1.5 text-right font-semibold">H/D</th>
          </tr>
        </thead>
        <tbody>
          {sorted.map((row, idx) => {
    const pct = grandTotal > 0 ? row.minutes / grandTotal * 100 : 0;
    const minsPerDay = days > 0 ? row.minutes / days : 0;
    const hrsPerDay = days > 0 ? row.minutes / (60 * days) : 0;
    const accent = activityAccent(row.activity);
    return <tr key={row.activity} className="border-t border-slate-100">
                <td className="px-2 py-1.5 text-slate-400">{idx + 1}</td>
                <td className="px-2 py-1.5 font-medium text-slate-800">
                  <span
      className="inline-block w-1.5 h-1.5 rounded-full mr-1.5 align-middle"
      style={{ background: accent }}
    />
                  {row.activity}
                </td>
                <td className="px-2 py-1.5 text-right tabular-nums">
                  {row.minutes.toLocaleString("en-IN")}
                </td>
                <td className="px-2 py-1.5 text-right tabular-nums text-slate-500">
                  {pct.toFixed(2)}%
                </td>
                <td className="px-2 py-1.5 text-right tabular-nums">
                  {Math.round(minsPerDay).toLocaleString("en-IN")}
                </td>
                <td className="px-2 py-1.5 text-right tabular-nums">
                  {hrsPerDay.toFixed(1)}
                </td>
              </tr>;
  })}
          <tr className="border-t-2 border-slate-300 bg-slate-50 font-semibold">
            <td className="px-2 py-1.5" />
            <td className="px-2 py-1.5 text-slate-800">Grand Total</td>
            <td className="px-2 py-1.5 text-right tabular-nums">
              {grandTotal.toLocaleString("en-IN")}
            </td>
            <td className="px-2 py-1.5 text-right tabular-nums">100%</td>
            <td className="px-2 py-1.5 text-right tabular-nums">
              {days > 0 ? Math.round(grandTotal / days).toLocaleString("en-IN") : "\u2014"}
            </td>
            <td className="px-2 py-1.5 text-right tabular-nums">
              {days > 0 ? (grandTotal / (60 * days)).toFixed(1) : "\u2014"}
            </td>
          </tr>
        </tbody>
      </table>
    </div>;
}
function TopReasonsTable({
  reportType,
  rows,
  reasonsTotal,
  days
}) {
  if (rows.length === 0) {
    return <div className="bg-white border border-slate-200 rounded-xl shadow-sm overflow-hidden">
        <div className="px-3.5 py-2 bg-gradient-to-r from-rose-600 to-rose-500 text-white">
          <div className="text-sm font-bold">{reportType}</div>
          <div className="text-[11px] opacity-90">No downtime in window</div>
        </div>
        <div className="p-4 text-xs text-slate-400 text-center">—</div>
      </div>;
  }
  const maxMins = Math.max(...rows.map((r) => r.minutes), 1);
  return <div className="bg-white border border-slate-200 rounded-xl shadow-sm overflow-hidden">
      <div className="px-3.5 py-2 bg-gradient-to-r from-rose-600 to-rose-500 text-white">
        <div className="text-sm font-bold">{reportType}</div>
        <div className="text-[11px] opacity-90">
          Total downtime: {reasonsTotal.toLocaleString("en-IN")} mins ·
          {" "}{(reasonsTotal / 60).toFixed(1)} hrs · {days} days
        </div>
      </div>
      <table className="w-full text-xs">
        <thead>
          <tr className="bg-slate-100 text-slate-600">
            <th className="px-2 py-1.5 text-left font-semibold w-8">#</th>
            <th className="px-2 py-1.5 text-left font-semibold">Description</th>
            <th className="px-2 py-1.5 text-right font-semibold">Mins</th>
            <th className="px-2 py-1.5 text-right font-semibold">%</th>
            <th className="px-2 py-1.5 text-right font-semibold">Hrs/Day</th>
          </tr>
        </thead>
        <tbody>
          {rows.map((r, idx) => {
    const barW = r.minutes / maxMins * 100;
    return <tr key={`${r.description}-${idx}`} className="border-t border-slate-100">
                <td className="px-2 py-1.5 text-slate-400">{idx + 1}</td>
                <td className="px-2 py-1.5 text-slate-800">
                  <div className="font-medium leading-tight" title={r.description}>
                    {r.description}
                  </div>
                  <div className="mt-0.5 h-1 bg-slate-100 rounded-full overflow-hidden">
                    <div
      className="h-full bg-rose-400"
      style={{ width: `${barW}%` }}
    />
                  </div>
                </td>
                <td className="px-2 py-1.5 text-right tabular-nums">
                  {r.minutes.toLocaleString("en-IN")}
                </td>
                <td className="px-2 py-1.5 text-right tabular-nums text-slate-500">
                  {r.pct.toFixed(2)}%
                </td>
                <td className="px-2 py-1.5 text-right tabular-nums">
                  {r.perDayHrs.toFixed(2)}
                </td>
              </tr>;
  })}
        </tbody>
      </table>
    </div>;
}
function csvCell(v) {
  let s = String(v ?? "");
  if (/^[=+\-@]/.test(s)) s = "'" + s;
  if (/[",\n\r]/.test(s)) s = `"${s.replace(/"/g, '""')}"`;
  return s;
}
function csvLine(cols) {
  return cols.map(csvCell).join(",");
}
function downloadCsv(filename, lines) {
  const blob = new Blob(["\uFEFF" + lines.join("\r\n")], {
    type: "text/csv;charset=utf-8;"
  });
  const url = URL.createObjectURL(blob);
  const a = document.createElement("a");
  a.href = url;
  a.download = filename;
  document.body.appendChild(a);
  a.click();
  document.body.removeChild(a);
  setTimeout(() => URL.revokeObjectURL(url), 1e3);
}
const ACTIVITY_ORDER = ["Idle", "Maintenance", "Non Productive", "Runing", "Shutdown Maintenance", "Temporary stop"];
function sortActivities(rows) {
  return [...rows].sort((a, b) => {
    const ai = ACTIVITY_ORDER.indexOf(a.activity);
    const bi = ACTIVITY_ORDER.indexOf(b.activity);
    if (ai === -1 && bi === -1) return a.activity.localeCompare(b.activity);
    if (ai === -1) return 1;
    if (bi === -1) return -1;
    return ai - bi;
  });
}
function exportWeeklyCsv(data, days) {
  const lines = [];
  lines.push(csvLine(["MRP1 Productivity Dashboard \u2014 Weekly"]));
  lines.push(csvLine([`Window: ${fmtDateShort(data.from)} to ${fmtDateShort(data.to)}`, `Calendar Days: ${days}`, `Data Days: ${data.dataDays}`]));
  lines.push("");
  for (const bucket of data.byReportType) {
    lines.push(csvLine([bucket.reportType]));
    lines.push(csvLine(["Sl. No", "Activities", "Duration (mins)", "%", "Mins/Day", "Hrs/Day"]));
    const sorted = sortActivities(bucket.activities);
    sorted.forEach((row, idx) => {
      const pct = bucket.grandTotal > 0 ? row.minutes / bucket.grandTotal * 100 : 0;
      const minsPerDay = days > 0 ? row.minutes / days : 0;
      const hrsPerDay = days > 0 ? row.minutes / (60 * days) : 0;
      lines.push(csvLine([idx + 1, row.activity, row.minutes, pct.toFixed(2) + "%", Math.round(minsPerDay), hrsPerDay.toFixed(1)]));
    });
    lines.push(csvLine(["", "Grand Total", bucket.grandTotal, "100.00%", days > 0 ? Math.round(bucket.grandTotal / days) : "", days > 0 ? (bucket.grandTotal / (60 * days)).toFixed(1) : ""]));
    lines.push(csvLine(["", "Total Days", days]));
    lines.push("");
  }
  downloadCsv(`mis-weekly_${data.from}_to_${data.to}.csv`, lines);
}
function exportMonthlyCsv(data, days) {
  const lines = [];
  lines.push(csvLine(["MRP1 Productivity Report \u2014 Monthly Dashboard"]));
  lines.push(csvLine([`Window: ${fmtDateShort(data.from)} to ${fmtDateShort(data.to)}`, `Total Days: ${days}`]));
  lines.push("");
  lines.push(csvLine(["=== Productivity Dashboard ==="]));
  lines.push("");
  for (const bucket of data.byReportType) {
    lines.push(csvLine([bucket.reportType]));
    lines.push(csvLine(["Sl. No", "Activities", "Duration (mins)", "%", "Mins/Day", "Hrs/Day"]));
    const sorted = sortActivities(bucket.activities);
    sorted.forEach((row, idx) => {
      const pct = bucket.grandTotal > 0 ? row.minutes / bucket.grandTotal * 100 : 0;
      const minsPerDay = days > 0 ? row.minutes / days : 0;
      const hrsPerDay = days > 0 ? row.minutes / (60 * days) : 0;
      lines.push(csvLine([idx + 1, row.activity, row.minutes, pct.toFixed(2) + "%", Math.round(minsPerDay), hrsPerDay.toFixed(1)]));
    });
    lines.push(csvLine(["", "Grand Total", bucket.grandTotal, "100.00%", days > 0 ? Math.round(bucket.grandTotal / days) : "", days > 0 ? (bucket.grandTotal / (60 * days)).toFixed(1) : ""]));
    lines.push(csvLine(["", "Total Days", days]));
    lines.push("");
  }
  lines.push("");
  lines.push(csvLine([`=== Top ${data.topN} Downtime Reasons ===`]));
  lines.push("");
  for (const bucket of data.byReportType) {
    lines.push(csvLine([bucket.reportType, `Total downtime: ${bucket.reasonsTotal} mins`]));
    lines.push(csvLine(["Sl. No", "Description", "Mins", "%", "Per day avg hrs"]));
    bucket.topReasons.forEach((r, idx) => {
      lines.push(csvLine([idx + 1, r.description, r.minutes, r.pct.toFixed(2) + "%", r.perDayHrs.toFixed(2)]));
    });
    lines.push("");
  }
  downloadCsv(`mis-monthly_${data.from}_to_${data.to}.csv`, lines);
}
function activityAccent(activity) {
  switch (activity) {
    case "Runing":
      return "#16a34a";
    case "Idle":
      return "#d97706";
    case "Non Productive":
      return "#2563eb";
    case "Temporary stop":
      return "#dc2626";
    case "Maintenance":
      return "#9333ea";
    case "Shutdown Maintenance":
      return "#0891b2";
    default:
      return "#64748b";
  }
}
const HEMM_PRICE_KEY = "hemm:dieselPrice";
function defaultWeekRange() {
  const today = /* @__PURE__ */ new Date();
  const dow = today.getDay();
  const daysBackToFriday = (dow - 5 + 7) % 7 || 7;
  const friday = new Date(today);
  friday.setDate(friday.getDate() - daysBackToFriday);
  const saturday = new Date(friday);
  saturday.setDate(saturday.getDate() - 6);
  return { from: toIso(saturday), to: toIso(friday) };
}
function HemmDashboard() {
  const [rangeMode, setRangeMode] = useState("weekly");
  const initialWeek = useMemo(() => defaultWeekRange(), []);
  const [from, setFrom] = useState(initialWeek.from);
  const [to, setTo] = useState(initialWeek.to);
  const [price, setPrice] = useState(() => {
    if (typeof window === "undefined") return 90.07;
    const raw = window.localStorage.getItem(HEMM_PRICE_KEY);
    const n = raw ? Number(raw) : NaN;
    return Number.isFinite(n) && n > 0 ? n : 90.07;
  });
  useEffect(() => {
    if (typeof window !== "undefined") {
      window.localStorage.setItem(HEMM_PRICE_KEY, String(price));
    }
  }, [price]);
  const [data, setData] = useState(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState(null);
  const [edits, setEdits] = useState({});
  function loadRange(mode) {
    setRangeMode(mode);
    const r = mode === "weekly" ? defaultWeekRange() : lastCompleteMonthRange();
    setFrom(r.from);
    setTo(r.to);
  }
  function jumpRange(delta) {
    if (rangeMode === "weekly") {
      const next = shiftWeek(from, to, delta);
      setFrom(next.from);
      setTo(next.to);
    } else {
      const next = shiftMonth(from, to, delta);
      setFrom(next.from);
      setTo(next.to);
    }
  }
  useEffect(() => {
    let cancelled = false;
    setLoading(true);
    setError(null);
    setEdits({});
    const url = `/api/hemm-dashboard?from=${encodeURIComponent(from)}&to=${encodeURIComponent(to)}`;
    fetch(url).then((r) => r.json()).then((j) => {
      if (cancelled) return;
      if (!j?.ok) {
        setError(String(j?.error ?? "Failed to load"));
        setData(null);
      } else {
        setData(j);
      }
    }).catch((e) => {
      if (!cancelled) setError(String(e));
    }).finally(() => {
      if (!cancelled) setLoading(false);
    });
    return () => {
      cancelled = true;
    };
  }, [from, to]);
  function onAvgQtyChange(equipment, raw) {
    const n = Number(raw);
    if (!Number.isFinite(n) || n < 0) return;
    setEdits((p) => ({ ...p, [equipment]: n }));
  }
  function onAvgQtyBlur(equipment) {
    const v = edits[equipment];
    if (v === void 0) return;
    fetch("/api/equipment-capacity", {
      method: "PUT",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ equipment, avgQtyPerTrip: v })
    }).catch((e) => console.error("equipment-capacity PUT failed", e));
  }
  const computed = useMemo(() => {
    if (!data) return null;
    return data.rows.map((r) => {
      const avgQty = edits[r.equipment] ?? r.avgQtyPerTrip;
      const qty = avgQty * r.trips;
      const ltrPerHr = r.runningHours > 0 ? r.totalLitres / r.runningHours : null;
      const kmPerLtr = r.runningHours > 0 && r.runningKms > 0 ? r.runningKms / r.runningHours : null;
      const tripsPerHr = r.runningHours > 0 ? r.trips / r.runningHours : null;
      const mtPerHr = r.runningHours > 0 ? qty / r.runningHours : null;
      const ltrPerMt = qty > 0 ? r.runningHours / qty : null;
      const dieselCost = r.runningHours * price;
      const rsPerMt = ltrPerMt != null ? ltrPerMt * price : null;
      return { ...r, avgQty, qty, ltrPerHr, kmPerLtr, tripsPerHr, mtPerHr, ltrPerMt, dieselCost, rsPerMt };
    });
  }, [data, edits, price]);
  return <div className="space-y-4">
      {
    /* Title strip */
  }
      <div className="bg-white rounded-lg border border-slate-200 p-4">
        <div className="flex items-start justify-between gap-3 flex-wrap">
          <div>
            <div className="text-[11px] uppercase tracking-widest text-slate-500">
              Report
            </div>
            <h2 className="text-xl font-bold text-slate-900">
              HEMM D-P Dash Board
            </h2>
            <p className="text-sm text-slate-500 mt-0.5">
              {rangeMode === "weekly" ? "Per-equipment diesel \xD7 productivity for the selected week." : "Per-equipment diesel \xD7 productivity for the selected month."}
            </p>
          </div>
          <div className="flex items-center gap-2">
            <SectionPill
    label="Weekly"
    active={rangeMode === "weekly"}
    onClick={() => loadRange("weekly")}
    accent="emerald"
  />
            <SectionPill
    label="Monthly"
    active={rangeMode === "monthly"}
    onClick={() => loadRange("monthly")}
    accent="indigo"
  />
          </div>
        </div>
      </div>

      {
    /* Filter strip */
  }
      <div className="bg-white border border-slate-200 rounded-xl p-4 shadow-sm">
        <div className="flex flex-wrap items-end gap-3">
          <div>
            <label className="block text-xs font-semibold text-slate-600 mb-1">From</label>
            <input
    type="date"
    value={from}
    onChange={(e) => setFrom(e.target.value)}
    className="border border-slate-300 rounded-md px-2 py-1.5 text-sm"
  />
          </div>
          <div>
            <label className="block text-xs font-semibold text-slate-600 mb-1">To</label>
            <input
    type="date"
    value={to}
    onChange={(e) => setTo(e.target.value)}
    className="border border-slate-300 rounded-md px-2 py-1.5 text-sm"
  />
          </div>
          <div className="flex items-end gap-2">
            <button
    type="button"
    onClick={() => jumpRange(-1)}
    className="text-xs px-2.5 py-1.5 rounded-md border border-slate-300 hover:bg-slate-100"
  >
              ← Prev {rangeMode === "weekly" ? "week" : "month"}
            </button>
            <button
    type="button"
    onClick={() => loadRange(rangeMode)}
    className="text-xs px-2.5 py-1.5 rounded-md border border-slate-300 hover:bg-slate-100"
  >
              {rangeMode === "weekly" ? "Latest Sat-Fri" : "Last month"}
            </button>
            <button
    type="button"
    onClick={() => jumpRange(1)}
    className="text-xs px-2.5 py-1.5 rounded-md border border-slate-300 hover:bg-slate-100"
  >
              Next {rangeMode === "weekly" ? "week" : "month"} →
            </button>
          </div>
          <div>
            <label className="block text-xs font-semibold text-slate-600 mb-1">
              Diesel price (Rs/ltr)
            </label>
            <input
    type="number"
    step="0.01"
    min="0"
    value={price}
    onChange={(e) => {
      const n = Number(e.target.value);
      if (Number.isFinite(n) && n >= 0) setPrice(n);
    }}
    className="border border-slate-300 rounded-md px-2 py-1.5 text-sm w-28"
  />
          </div>
          <div className="ml-auto flex items-center gap-3">
            <div className="text-xs text-slate-500 text-right">
              Window: <strong>{fmtDateShort(from)}</strong> → <strong>{fmtDateShort(to)}</strong>
              {data && <span className="block text-[11px] text-slate-400">
                  {data.rows.length} equipment in window
                </span>}
            </div>
            <button
    type="button"
    disabled={!computed || loading}
    onClick={() => computed && exportHemmCsv(computed, from, to, price)}
    className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-semibold rounded-md bg-amber-600 text-white hover:bg-amber-700 disabled:bg-slate-300 disabled:cursor-not-allowed"
    title="Download as CSV (paste-able into Google Sheets)"
  >
              📥 Export CSV
            </button>
          </div>
        </div>
        <div className="mt-2 text-[11px] text-slate-400">
          Diesel from Diesel Tracker · Running Hours / KMs / Trips summed from Equipment Log (Production + Dispatch shifts) · Avg Qty/trip is editable inline.
        </div>
      </div>

      {
    /* Section header */
  }
      <div className="border rounded-xl px-4 py-3 bg-amber-50 border-amber-200 text-amber-800">
        <div className="text-sm font-bold tracking-wide uppercase">
          HEMM D-P Dash Board — {rangeMode === "weekly" ? "Weekly" : "Monthly"}
        </div>
      </div>

      {loading && !data && <div className="text-sm text-slate-500 py-6 text-center">Loading…</div>}
      {error && <div className="text-sm text-rose-600 py-3 px-4 bg-rose-50 border border-rose-200 rounded-md">
          Error: {error}
        </div>}

      {computed && computed.length === 0 && <div className="bg-white border border-dashed border-slate-300 rounded-xl p-10 text-center text-sm text-slate-500">
          No equipment activity in this window. Make sure equipment logs are imported for these dates.
        </div>}

      {computed && computed.length > 0 && <HemmTable rows={computed} price={price} onAvgQtyChange={onAvgQtyChange} onAvgQtyBlur={onAvgQtyBlur} />}
    </div>;
}
function HemmTable({
  rows,
  price,
  onAvgQtyChange,
  onAvgQtyBlur
}) {
  const num = (v, digits = 2) => {
    if (v == null || !Number.isFinite(v)) return "\u2014";
    return v.toLocaleString(void 0, { minimumFractionDigits: digits, maximumFractionDigits: digits });
  };
  const int = (v) => {
    if (v == null || !Number.isFinite(v)) return "\u2014";
    return Math.round(v).toLocaleString();
  };
  const money = (v) => {
    if (v == null || !Number.isFinite(v)) return "\u2014";
    return v.toLocaleString(void 0, { minimumFractionDigits: 2, maximumFractionDigits: 2 });
  };
  return <div className="bg-white border border-slate-200 rounded-xl shadow-sm overflow-hidden">
      <div className="overflow-x-auto">
        <table className="w-full text-xs border-collapse">
          <thead className="bg-amber-50 text-amber-900 sticky top-0">
            <tr>
              <Th>Sl. No</Th>
              <Th align="left">Equipment Name</Th>
              <Th>Total Diesel Issued</Th>
              <Th>Running Hours</Th>
              <Th>Running KMs</Th>
              <Th>Trips</Th>
              <Th>Avg Qty/trip</Th>
              <Th>Qty</Th>
              <Th>Ltr/Hr</Th>
              <Th>Km/ltr</Th>
              <Th>Trips/hr</Th>
              <Th>MT/Hr</Th>
              <Th>Ltr/MT</Th>
              <Th>Diesel price</Th>
              <Th>Diesel Cost (Rs)</Th>
              <Th>Rs/MT</Th>
            </tr>
          </thead>
          <tbody>
            {rows.map((r, i) => <tr key={r.equipment} className="border-t border-slate-100 hover:bg-amber-50/40">
                <Td>{i + 1}</Td>
                <Td align="left" className="font-medium text-slate-800 whitespace-nowrap">{r.equipment}</Td>
                <Td>{num(r.totalLitres)}</Td>
                <Td>{num(r.runningHours)}</Td>
                <Td>{num(r.runningKms)}</Td>
                <Td>{int(r.trips)}</Td>
                <Td>
                  <input
    type="number"
    step="0.01"
    min="0"
    value={r.avgQty}
    onChange={(e) => onAvgQtyChange(r.equipment, e.target.value)}
    onBlur={() => onAvgQtyBlur(r.equipment)}
    aria-label={`Avg Qty per trip for ${r.equipment}`}
    className="w-16 text-right border border-slate-200 rounded px-1 py-0.5 text-xs bg-white"
    title="Editable — saves on blur"
  />
                </Td>
                <Td>{int(r.qty)}</Td>
                <Td>{num(r.ltrPerHr)}</Td>
                <Td>{num(r.kmPerLtr)}</Td>
                <Td>{num(r.tripsPerHr)}</Td>
                <Td>{int(r.mtPerHr)}</Td>
                <Td>{num(r.ltrPerMt, 3)}</Td>
                <Td>{num(price)}</Td>
                <Td>{money(r.dieselCost)}</Td>
                <Td>{num(r.rsPerMt)}</Td>
              </tr>)}
          </tbody>
          <tfoot>
            {
    /* Only sum columns that are physically additive across mixed
       equipment (litres, trips, MT moved, cost). Hours / KMs /
       ratios are NOT summed because pooling an excavator's HMR
       with a truck's KM produces a meaningless number. */
  }
            <tr className="bg-slate-50 border-t-2 border-slate-300 font-semibold text-slate-800">
              <Td colSpan={2} align="left" className="pl-3">Total</Td>
              <Td>{num(rows.reduce((s, r) => s + r.totalLitres, 0))}</Td>
              <Td>—</Td>
              <Td>—</Td>
              <Td>{int(rows.reduce((s, r) => s + r.trips, 0))}</Td>
              <Td>—</Td>
              <Td>{int(rows.reduce((s, r) => s + r.qty, 0))}</Td>
              <Td colSpan={5}>—</Td>
              <Td>{num(rows.reduce((s, r) => s + (Number.isFinite(r.runningHours) ? r.runningHours : 0), 0) * price, 2)}</Td>
              <Td>—</Td>
            </tr>
          </tfoot>
        </table>
      </div>
    </div>;
}
function Th({ children, align = "right" }) {
  return <th
    className={`px-2 py-2 font-semibold border-b border-amber-200 text-${align}`}
    style={{ textAlign: align }}
  >
      {children}
    </th>;
}
function Td({
  children,
  align = "right",
  colSpan,
  className
}) {
  return <td
    colSpan={colSpan}
    className={`px-2 py-1.5 ${className ?? ""}`}
    style={{ textAlign: align }}
  >
      {children}
    </td>;
}
function exportHemmCsv(rows, from, to, price) {
  const headers = [
    "Sl. No",
    "Equipment Name",
    "Total Diesel Issued",
    "Running Hours",
    "Running KMs",
    "Trips",
    "Avg Qty/trip",
    "Qty",
    "Ltr/Hr",
    "Km/ltr",
    "Trips/hr",
    "MT/Hr",
    "Ltr/MT",
    "Diesel price",
    "Diesel Cost (Rs)",
    "Rs/MT"
  ];
  const fmt = (v, digits = 2) => {
    if (v == null || !Number.isFinite(v)) return "-";
    return v.toFixed(digits);
  };
  const lines = [];
  lines.push(csvLine([`HEMM D-P Dash Board`]));
  lines.push(csvLine([`Window: ${fmtDateShort(from)} to ${fmtDateShort(to)}`, `Diesel price: ${price}`]));
  lines.push("");
  lines.push(csvLine(headers));
  rows.forEach((r, i) => {
    lines.push(
      csvLine([
        i + 1,
        r.equipment,
        fmt(r.totalLitres),
        fmt(r.runningHours),
        fmt(r.runningKms),
        r.trips,
        fmt(r.avgQty),
        Math.round(r.qty),
        fmt(r.ltrPerHr),
        fmt(r.kmPerLtr),
        fmt(r.tripsPerHr),
        fmt(r.mtPerHr, 0),
        fmt(r.ltrPerMt, 3),
        fmt(price),
        fmt(r.dieselCost),
        fmt(r.rsPerMt)
      ])
    );
  });
  lines.push(
    csvLine([
      "",
      "Total",
      fmt(rows.reduce((s, r) => s + r.totalLitres, 0)),
      "-",
      "-",
      rows.reduce((s, r) => s + r.trips, 0),
      "",
      Math.round(rows.reduce((s, r) => s + r.qty, 0)),
      "",
      "",
      "",
      "",
      "",
      "",
      fmt(rows.reduce((s, r) => s + r.dieselCost, 0)),
      ""
    ])
  );
  downloadCsv(`hemm-dp-dashboard_${from}_to_${to}.csv`, lines);
}
function DriverDashboard() {
  const [rangeMode, setRangeMode] = useState("monthly");
  const [pivot, setPivot] = useState("by-operator");
  const initialMonth = useMemo(() => lastCompleteMonthRange(), []);
  const [from, setFrom] = useState(initialMonth.from);
  const [to, setTo] = useState(initialMonth.to);
  const [data, setData] = useState(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState(null);
  function switchRange(next) {
    setRangeMode(next);
    const r = next === "weekly" ? defaultSatFriRange() : lastCompleteMonthRange();
    setFrom(r.from);
    setTo(r.to);
  }
  function jumpWindow(delta) {
    const r = rangeMode === "weekly" ? shiftWeek(from, to, delta) : shiftMonth(from, to, delta);
    setFrom(r.from);
    setTo(r.to);
  }
  function resetWindow() {
    const r = rangeMode === "weekly" ? defaultSatFriRange() : lastCompleteMonthRange();
    setFrom(r.from);
    setTo(r.to);
  }
  useEffect(() => {
    let cancelled = false;
    setLoading(true);
    setError(null);
    const url = `/api/equipment-log/driver-dashboard?from=${encodeURIComponent(from)}&to=${encodeURIComponent(to)}`;
    fetch(url).then((r) => r.json()).then((j) => {
      if (cancelled) return;
      if (!j?.ok) {
        setError(String(j?.error ?? "Failed to load"));
        setData(null);
      } else {
        setData(j);
      }
    }).catch((e) => {
      if (!cancelled) setError(String(e));
    }).finally(() => {
      if (!cancelled) setLoading(false);
    });
    return () => {
      cancelled = true;
    };
  }, [from, to]);
  return <div className="space-y-4">
      {
    /* Title + range toggle */
  }
      <div className="bg-white rounded-lg border border-slate-200 p-4">
        <div className="flex items-start justify-between gap-3 flex-wrap">
          <div>
            <div className="text-[11px] uppercase tracking-widest text-slate-500">
              Report
            </div>
            <h2 className="text-xl font-bold text-slate-900">Driver Dashboard</h2>
            <p className="text-sm text-slate-500 mt-0.5">
              Days each operator ran each equipment — pivoted both ways. One
              shift per date counts as one day (matches the Sheet COUNTA pivot).
            </p>
          </div>
          <div className="flex items-center gap-2">
            <SectionPill
    label="Weekly"
    active={rangeMode === "weekly"}
    onClick={() => switchRange("weekly")}
    accent="emerald"
  />
            <SectionPill
    label="Monthly"
    active={rangeMode === "monthly"}
    onClick={() => switchRange("monthly")}
    accent="indigo"
  />
          </div>
        </div>
      </div>

      {
    /* Filter strip */
  }
      <div className="bg-white border border-slate-200 rounded-xl p-4 shadow-sm">
        <div className="flex flex-wrap items-end gap-3">
          <div>
            <label className="block text-xs font-semibold text-slate-600 mb-1">From</label>
            <input
    type="date"
    value={from}
    onChange={(e) => setFrom(e.target.value)}
    className="border border-slate-300 rounded-md px-2 py-1.5 text-sm"
  />
          </div>
          <div>
            <label className="block text-xs font-semibold text-slate-600 mb-1">To</label>
            <input
    type="date"
    value={to}
    onChange={(e) => setTo(e.target.value)}
    className="border border-slate-300 rounded-md px-2 py-1.5 text-sm"
  />
          </div>
          <div className="flex items-end gap-2">
            <button
    type="button"
    onClick={() => jumpWindow(-1)}
    className="text-xs px-2.5 py-1.5 rounded-md border border-slate-300 hover:bg-slate-100"
  >
              ← Prev {rangeMode === "weekly" ? "week" : "month"}
            </button>
            <button
    type="button"
    onClick={resetWindow}
    className="text-xs px-2.5 py-1.5 rounded-md border border-slate-300 hover:bg-slate-100"
  >
              {rangeMode === "weekly" ? "Latest Sat-Fri" : "Last full month"}
            </button>
            <button
    type="button"
    onClick={() => jumpWindow(1)}
    className="text-xs px-2.5 py-1.5 rounded-md border border-slate-300 hover:bg-slate-100"
  >
              Next {rangeMode === "weekly" ? "week" : "month"} →
            </button>
          </div>
          <div className="ml-auto flex items-center gap-3">
            <div className="text-xs text-slate-500 text-right">
              Window: <strong>{fmtDateShort(from)}</strong> → <strong>{fmtDateShort(to)}</strong>
              {data && <>
                  {" \xB7 Grand Total: "}
                  <strong>{data.grandTotal.toLocaleString("en-IN")}</strong>
                </>}
            </div>
            <button
    type="button"
    disabled={!data || loading}
    onClick={() => data && exportDriverCsv(data, pivot, from, to)}
    className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-semibold rounded-md bg-emerald-600 text-white hover:bg-emerald-700 disabled:bg-slate-300 disabled:cursor-not-allowed"
    title="Download active pivot as CSV"
  >
              📥 Export CSV
            </button>
          </div>
        </div>

        {
    /* Pivot toggle (Tabs) */
  }
        <div className="mt-3 flex items-center gap-2 border-t border-slate-100 pt-3">
          <span className="text-xs font-semibold text-slate-600">View:</span>
          <button
    type="button"
    onClick={() => setPivot("by-operator")}
    className={`px-3 py-1.5 text-xs font-semibold rounded-md border transition ${pivot === "by-operator" ? "bg-emerald-600 border-emerald-600 text-white" : "bg-white border-slate-200 text-slate-700 hover:bg-slate-50"}`}
  >
            By Operator
          </button>
          <button
    type="button"
    onClick={() => setPivot("by-equipment")}
    className={`px-3 py-1.5 text-xs font-semibold rounded-md border transition ${pivot === "by-equipment" ? "bg-emerald-600 border-emerald-600 text-white" : "bg-white border-slate-200 text-slate-700 hover:bg-slate-50"}`}
  >
            By Equipment
          </button>
        </div>
      </div>

      {
    /* Section header */
  }
      <div className="border rounded-xl px-4 py-3 bg-emerald-50 border-emerald-200 text-emerald-800">
        <div className="text-sm font-bold tracking-wide uppercase">
          Driver Dashboard — {pivot === "by-operator" ? "By Operator" : "By Equipment"}
        </div>
      </div>

      {loading && !data && <div className="text-sm text-slate-500 py-6 text-center">Loading…</div>}
      {error && <div className="text-sm text-rose-600 py-3 px-4 bg-rose-50 border border-rose-200 rounded-md">
          Error: {error}
        </div>}
      {data && data.byOperator.length === 0 && <div className="bg-white border border-dashed border-slate-300 rounded-xl p-10 text-center text-sm text-slate-500">
          No data in this window.
        </div>}

      {data && data.byOperator.length > 0 && <DriverPivotTable
    pivot={pivot}
    data={data}
  />}
    </div>;
}
function DriverPivotTable({
  pivot,
  data
}) {
  const outerLabel = pivot === "by-operator" ? "Operator Name" : "Equipment Name";
  const innerLabel = pivot === "by-operator" ? "Equipment Name" : "Operator Name";
  const countLabel = pivot === "by-operator" ? "COUNTA of Date" : "COUNTA of Operator Name";
  const groups = pivot === "by-operator" ? data.byOperator.map((b) => ({
    outer: b.operator,
    total: b.total,
    items: b.items.map((i) => ({ inner: i.equipment, days: i.days }))
  })) : data.byEquipment.map((b) => ({
    outer: b.equipment,
    total: b.total,
    items: b.items.map((i) => ({ inner: i.operator, days: i.days }))
  }));
  return <div className="bg-white border border-slate-200 rounded-xl shadow-sm overflow-hidden">
      <div className="overflow-x-auto">
        <table className="w-full text-sm">
          <thead>
            <tr className="bg-slate-100 text-slate-700">
              <th className="px-3 py-2 text-left font-semibold">{outerLabel}</th>
              <th className="px-3 py-2 text-left font-semibold">{innerLabel}</th>
              <th className="px-3 py-2 text-right font-semibold w-44">{countLabel}</th>
            </tr>
          </thead>
          <tbody>
            {groups.map((g) => <GroupRows key={g.outer} group={g} />)}
            <tr className="border-t-2 border-slate-300 bg-slate-50 font-bold">
              <td className="px-3 py-2 text-slate-800">Grand Total</td>
              <td className="px-3 py-2" />
              <td className="px-3 py-2 text-right tabular-nums">
                {data.grandTotal.toLocaleString("en-IN")}
              </td>
            </tr>
          </tbody>
        </table>
      </div>
    </div>;
}
function GroupRows({
  group
}) {
  return <>
      {group.items.map((row, idx) => <tr key={`${group.outer}__${row.inner}`} className="border-t border-slate-100 hover:bg-slate-50/60">
          <td className="px-3 py-1.5 font-medium text-slate-800">
            {idx === 0 ? group.outer : ""}
          </td>
          <td className="px-3 py-1.5 text-slate-700">{row.inner}</td>
          <td className="px-3 py-1.5 text-right tabular-nums">
            {row.days.toLocaleString("en-IN")}
          </td>
        </tr>)}
      <tr className="border-t border-slate-200 bg-emerald-50/60 font-semibold">
        <td className="px-3 py-1.5 text-emerald-900">{group.outer} Total</td>
        <td className="px-3 py-1.5" />
        <td className="px-3 py-1.5 text-right tabular-nums text-emerald-900">
          {group.total.toLocaleString("en-IN")}
        </td>
      </tr>
    </>;
}
function exportDriverCsv(data, pivot, from, to) {
  const outerLabel = pivot === "by-operator" ? "Operator Name" : "Equipment Name";
  const innerLabel = pivot === "by-operator" ? "Equipment Name" : "Operator Name";
  const countLabel = pivot === "by-operator" ? "COUNTA of Date" : "COUNTA of Operator Name";
  const groups = pivot === "by-operator" ? data.byOperator.map((b) => ({
    outer: b.operator,
    total: b.total,
    items: b.items.map((i) => ({ inner: i.equipment, days: i.days }))
  })) : data.byEquipment.map((b) => ({
    outer: b.equipment,
    total: b.total,
    items: b.items.map((i) => ({ inner: i.operator, days: i.days }))
  }));
  const lines = [];
  lines.push(csvLine([outerLabel, innerLabel, countLabel]));
  for (const g of groups) {
    g.items.forEach((row, idx) => {
      lines.push(csvLine([idx === 0 ? g.outer : "", row.inner, row.days]));
    });
    lines.push(csvLine([`${g.outer} Total`, "", g.total]));
  }
  lines.push(csvLine(["Grand Total", "", data.grandTotal]));
  downloadCsv(`driver-dashboard_${pivot}_${from}_to_${to}.csv`, lines);
}
export {
  MisReport as default
};
