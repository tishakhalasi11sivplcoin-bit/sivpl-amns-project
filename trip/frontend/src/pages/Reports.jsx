import { Fragment, useEffect, useMemo, useState } from "react";
import {
  BarChart,
  Bar,
  LineChart,
  Line,
  XAxis,
  YAxis,
  Tooltip,
  ResponsiveContainer,
  CartesianGrid,
  PieChart,
  Pie,
  Cell,
  Legend
} from "recharts";
const ACTIVITY_COLORS = {
  Runing: "#16a34a",
  EOD: "#d97706",
  "Non Productive": "#2563eb",
  "Temporary stop": "#dc2626",
  Maintenance: "#9333ea"
};
function colorFor(activity, idx) {
  if (ACTIVITY_COLORS[activity]) return ACTIVITY_COLORS[activity];
  const fallback = ["#0ea5e9", "#f97316", "#14b8a6", "#a855f7", "#eab308"];
  return fallback[idx % fallback.length];
}
function todayIso() {
  const d = /* @__PURE__ */ new Date();
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`;
}
function daysAgoIso(n) {
  const d = /* @__PURE__ */ new Date();
  d.setDate(d.getDate() - n);
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`;
}
function minutesToHhmm(m) {
  if (!Number.isFinite(m) || m <= 0) return "00:00";
  const h = Math.floor(m / 60);
  const mm = m % 60;
  return `${String(h).padStart(2, "0")}:${String(mm).padStart(2, "0")}`;
}
const QUICK_RANGES = [
  { label: "Today", from: () => todayIso(), to: () => todayIso() },
  { label: "Last 7d", from: () => daysAgoIso(6), to: () => todayIso() },
  { label: "Last 30d", from: () => daysAgoIso(29), to: () => todayIso() },
  { label: "This month", from: () => {
    const d = /* @__PURE__ */ new Date();
    return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-01`;
  }, to: () => todayIso() },
  { label: "Last month", from: () => {
    const d = /* @__PURE__ */ new Date();
    d.setDate(1);
    d.setMonth(d.getMonth() - 1);
    return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-01`;
  }, to: () => {
    const d = /* @__PURE__ */ new Date();
    d.setDate(0);
    return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`;
  } }
];
function startOfMonthIso() {
  const d = /* @__PURE__ */ new Date();
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-01`;
}
function fmtDateShort(iso) {
  const [y, m, d] = iso.split("-").map(Number);
  if (!y || !m || !d) return iso;
  const months = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"];
  return `${String(d).padStart(2, "0")} ${months[m - 1]} ${y}`;
}
function Reports() {
  const [view, setView] = useState("production");
  const [from, setFrom] = useState(() => startOfMonthIso());
  const [to, setTo] = useState(() => todayIso());
  const [reportType, setReportType] = useState("All");
  const [shift, setShift] = useState("All");
  const [summary, setSummary] = useState(null);
  const [loading, setLoading] = useState(false);
  const [err, setErr] = useState(null);
  const [bdEquipment, setBdEquipment] = useState("All");
  const [bdReasonQuery, setBdReasonQuery] = useState("");
  const [bnSubView, setBnSubView] = useState("overview");
  const queryStr = useMemo(() => {
    const p = new URLSearchParams();
    if (from) p.set("from", from);
    if (to) p.set("to", to);
    if (reportType !== "All") p.set("reportType", reportType);
    if (shift !== "All") p.set("shift", shift);
    return p.toString();
  }, [from, to, reportType, shift]);
  useEffect(() => {
    let cancelled = false;
    setLoading(true);
    setErr(null);
    (async () => {
      try {
        const sumRes = await fetch(`/api/trip-log/summary?${queryStr}`);
        const sumJson = await sumRes.json();
        if (cancelled) return;
        if (!sumRes.ok || !sumJson.ok) {
          setErr(sumJson.error ?? "Failed to load summary");
          setSummary(null);
        } else {
          setSummary(sumJson);
        }
      } catch (e) {
        if (!cancelled) setErr(String(e));
      } finally {
        if (!cancelled) setLoading(false);
      }
    })();
    return () => {
      cancelled = true;
    };
  }, [queryStr]);
  const exportCsv = () => {
    if (!summary || summary.byDate.length === 0) {
      alert("No data in this date range to export.");
      return;
    }
    const header = ["Date", "Time Given (min)", "Running (min)", "EOD (min)", "Productivity %"];
    const csv = [header.join(",")].concat(
      summary.byDate.map((r) => {
        const runing = r.runingMinutes ?? 0;
        const eod = r.eodMinutes ?? 0;
        const base = r.minutes - eod;
        const pct = base > 0 ? runing / base * 100 : 0;
        return [r.entryDate, String(base), String(runing), String(eod), pct.toFixed(1)].join(",");
      })
    ).join("\n");
    const blob = new Blob([csv], { type: "text/csv;charset=utf-8" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = `production-log_${from}_to_${to}.csv`;
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
    URL.revokeObjectURL(url);
  };
  const totals = summary?.totals ?? { totalRows: 0, totalMinutes: 0, distinctDays: 0 };
  const breakdowns = summary?.breakdowns;
  const perf = useMemo(() => {
    const buckets = summary?.byActivity ?? [];
    const get = (name) => buckets.find((b) => b.activity === name)?.minutes ?? 0;
    const runingMin = get("Runing");
    const maintMin = get("Maintenance");
    const tempStopMin = get("Temporary stop");
    const eodMin = get("EOD");
    const downMin = maintMin + tempStopMin;
    const baseMin = Math.max(0, (summary?.totals.totalMinutes ?? 0) - eodMin);
    const availableMin = Math.max(0, baseMin - downMin);
    return {
      runingMin,
      downMin,
      productivityPct: baseMin > 0 ? runingMin / baseMin * 100 : 0,
      availabilityPct: baseMin > 0 ? availableMin / baseMin * 100 : 0
    };
  }, [summary]);
  const equipmentOptions = useMemo(() => {
    const set = /* @__PURE__ */ new Set();
    for (const e of breakdowns?.byEquipment ?? []) set.add(e.equipment);
    return Array.from(set).sort();
  }, [breakdowns]);
  const isFiltered = bdEquipment !== "All" || bdReasonQuery.trim() !== "";
  const filteredBd = useMemo(() => {
    const all = breakdowns?.rows ?? [];
    const q = bdReasonQuery.trim().toLowerCase();
    const rows = all.filter((r) => {
      if (bdEquipment !== "All" && r.equipment !== bdEquipment) return false;
      if (q && !(r.remarks ?? "").toLowerCase().includes(q)) return false;
      return true;
    });
    let count = 0;
    let minutes = 0;
    const byEq = /* @__PURE__ */ new Map();
    const byReason = /* @__PURE__ */ new Map();
    const byDateMap = /* @__PURE__ */ new Map();
    const byShiftMap = /* @__PURE__ */ new Map();
    for (const r of rows) {
      count += 1;
      minutes += r.durationMinutes;
      const e = byEq.get(r.equipment) ?? { count: 0, minutes: 0 };
      e.count += 1;
      e.minutes += r.durationMinutes;
      byEq.set(r.equipment, e);
      const reason = (r.remarks || "(no reason)").trim() || "(no reason)";
      const x = byReason.get(reason) ?? { count: 0, minutes: 0 };
      x.count += 1;
      x.minutes += r.durationMinutes;
      byReason.set(reason, x);
      const d = byDateMap.get(r.entryDate) ?? { count: 0, minutes: 0 };
      d.count += 1;
      d.minutes += r.durationMinutes;
      byDateMap.set(r.entryDate, d);
      const s = byShiftMap.get(r.shift) ?? { count: 0, minutes: 0 };
      s.count += 1;
      s.minutes += r.durationMinutes;
      byShiftMap.set(r.shift, s);
    }
    return {
      rows,
      totals: { count, minutes },
      byEquipment: Array.from(byEq.entries()).map(([equipment, v]) => ({ equipment, ...v })).sort((a, b) => b.minutes - a.minutes),
      byReason: Array.from(byReason.entries()).map(([reason, v]) => ({ reason, ...v })).sort((a, b) => b.minutes - a.minutes),
      byDate: Array.from(byDateMap.entries()).map(([entryDate, v]) => ({ entryDate, ...v })).sort((a, b) => a.entryDate.localeCompare(b.entryDate)),
      byShift: Array.from(byShiftMap.entries()).map(([shift2, v]) => ({ shift: shift2, ...v }))
    };
  }, [breakdowns, bdEquipment, bdReasonQuery]);
  const displayBd = useMemo(() => {
    if (!isFiltered && breakdowns) {
      return {
        rows: filteredBd.rows,
        totals: breakdowns.totals,
        byEquipment: breakdowns.byEquipment,
        byReason: breakdowns.byReason,
        byDate: breakdowns.byDate ?? filteredBd.byDate,
        byShift: breakdowns.byShift ?? filteredBd.byShift
      };
    }
    return filteredBd;
  }, [isFiltered, breakdowns, filteredBd]);
  const idle = useMemo(() => {
    const buckets = summary?.byActivity ?? [];
    const get = (name) => buckets.find((b) => b.activity === name)?.minutes ?? 0;
    const known = /* @__PURE__ */ new Set([
      "Runing",
      "Maintenance",
      "Temporary stop",
      "EOD",
      "Non Productive"
    ]);
    const otherMin = buckets.filter((b) => !known.has(b.activity)).reduce((acc, b) => acc + b.minutes, 0);
    const runingMin = get("Runing");
    const maintMin = get("Maintenance");
    const tempStopMin = get("Temporary stop");
    const eodMin = get("EOD");
    const nonProdMin = get("Non Productive");
    const total = summary?.totals.totalMinutes ?? 0;
    const pct = (m) => total > 0 ? m / total * 100 : 0;
    return {
      total,
      runingMin,
      maintMin,
      tempStopMin,
      eodMin,
      nonProdMin,
      otherMin,
      runingPct: pct(runingMin),
      maintPct: pct(maintMin),
      tempStopPct: pct(tempStopMin),
      eodPct: pct(eodMin),
      nonProdPct: pct(nonProdMin),
      otherPct: pct(otherMin)
    };
  }, [summary]);
  const bottleneck = useMemo(() => {
    const base = Math.max(0, idle.total - idle.eodMin);
    const productive = perf.runingMin;
    const lost = Math.max(0, base - productive);
    const otherLostMin = Math.max(0, lost - idle.maintMin - idle.tempStopMin);
    const pct = (m) => base > 0 ? m / base * 100 : 0;
    const lostPctOf = (m) => lost > 0 ? m / lost * 100 : 0;
    const topEq = (breakdowns?.byEquipment ?? []).slice(0, 5);
    const topReason = (breakdowns?.byReason ?? []).slice(0, 5);
    const topEqMin = topEq[0]?.minutes ?? 0;
    const events = [];
    const CHAIN = ["Primary", "Jaw", "Secondary", "BPU"];
    const chainAlias = new Map(CHAIN.map((s) => [s.toLowerCase(), s]));
    const normaliseStation = (raw) => {
      const k = (raw || "").trim().toLowerCase();
      return chainAlias.get(k) ?? (raw?.trim() || "\u2014");
    };
    const pushAll = (rows, kind) => {
      for (const r of rows) {
        events.push({
          kind,
          entryDate: r.entryDate,
          startTime: r.startTime || "00:00",
          equipment: normaliseStation(r.equipment),
          shift: r.shift || "\u2014",
          remarks: r.remarks || "",
          durationMinutes: r.durationMinutes || 0
        });
      }
    };
    pushAll(summary?.breakdowns?.rows ?? [], "breakdown");
    pushAll(summary?.maintenance?.rows ?? [], "maintenance");
    pushAll(summary?.idle?.rows ?? [], "idle");
    const ROW_CAP = 500;
    const cappedBlocks = [];
    if ((summary?.breakdowns?.rows.length ?? 0) >= ROW_CAP) cappedBlocks.push("breakdowns");
    if ((summary?.maintenance?.rows.length ?? 0) >= ROW_CAP) cappedBlocks.push("maintenance");
    if ((summary?.idle?.rows.length ?? 0) >= ROW_CAP) cappedBlocks.push("idle");
    const stationStats = CHAIN.map((station) => {
      const own = events.filter((e) => e.equipment === station);
      const breakdownMin = own.filter((e) => e.kind === "breakdown").reduce((s, e) => s + e.durationMinutes, 0);
      const maintenanceMin = own.filter((e) => e.kind === "maintenance").reduce((s, e) => s + e.durationMinutes, 0);
      const idleMin = own.filter((e) => e.kind === "idle").reduce((s, e) => s + e.durationMinutes, 0);
      const lostMin = breakdownMin + maintenanceMin + idleMin;
      return {
        station,
        events: own.length,
        breakdownMin,
        maintenanceMin,
        idleMin,
        lostMin,
        lostPctOfBase: base > 0 ? lostMin / base * 100 : 0
      };
    });
    const worstStation = stationStats.reduce(
      (best, cur) => cur.lostMin > best.lostMin ? cur : best,
      stationStats[0] ?? { station: "\u2014", lostMin: 0, lostPctOfBase: 0, events: 0, breakdownMin: 0, maintenanceMin: 0, idleMin: 0 }
    );
    const hasConstraint = worstStation.lostMin > 0;
    const constraint = hasConstraint ? worstStation : { station: "\u2014", lostMin: 0, lostPctOfBase: 0, events: 0, breakdownMin: 0, maintenanceMin: 0, idleMin: 0 };
    const UPSTREAM_DOWNSTREAM = [
      ["Primary", ["Jaw", "Secondary", "BPU"]],
      ["Jaw", ["Secondary", "BPU"]],
      ["Secondary", ["BPU"]]
    ];
    const keyOf = (e) => `${e.entryDate}__${e.shift}`;
    const slotIdx = /* @__PURE__ */ new Map();
    for (const e of events) {
      const k = keyOf(e);
      if (!slotIdx.has(k)) slotIdx.set(k, /* @__PURE__ */ new Map());
      const sm = slotIdx.get(k);
      if (!sm.has(e.equipment)) sm.set(e.equipment, { hardDown: 0, idle: 0 });
      const s = sm.get(e.equipment);
      if (e.kind === "breakdown" || e.kind === "maintenance") s.hardDown += e.durationMinutes;
      else s.idle += e.durationMinutes;
    }
    const cascades = [];
    for (const [k, sm] of slotIdx.entries()) {
      const [date, shiftName] = k.split("__");
      for (const [up, downs] of UPSTREAM_DOWNSTREAM) {
        const upStats = sm.get(up);
        if (!upStats || upStats.hardDown < 60) continue;
        for (const down of downs) {
          const dnStats = sm.get(down);
          if (!dnStats || dnStats.idle < 30) continue;
          cascades.push({
            date,
            shift: shiftName,
            upstream: up,
            upstreamDownMin: upStats.hardDown,
            downstream: down,
            downstreamIdleMin: dnStats.idle
          });
        }
      }
    }
    cascades.sort((a, b) => b.upstreamDownMin + b.downstreamIdleMin - (a.upstreamDownMin + a.downstreamIdleMin));
    const hourByDow = Array.from({ length: 7 }, () => Array(24).fill(0));
    for (const e of events) {
      const hr = Number(e.startTime.slice(0, 2));
      if (Number.isNaN(hr) || hr < 0 || hr > 23) continue;
      const d = /* @__PURE__ */ new Date(`${e.entryDate}T12:00:00`);
      const dow = d.getDay();
      hourByDow[dow][hr] += e.durationMinutes;
    }
    const hourByDowMax = Math.max(1, ...hourByDow.flat());
    const dateSet = /* @__PURE__ */ new Set();
    for (const e of events) dateSet.add(e.entryDate);
    const datesSorted = Array.from(dateSet).sort();
    const dateSectionGrid = datesSorted.map((d) => {
      const cells = {};
      for (const st of CHAIN) cells[st] = 0;
      for (const e of events) {
        if (e.entryDate !== d) continue;
        const col = CHAIN.includes(e.equipment) ? e.equipment : null;
        if (col) cells[col] += e.durationMinutes;
      }
      return { date: d, cells };
    });
    const dateSectionMax = Math.max(
      1,
      ...dateSectionGrid.flatMap((r) => CHAIN.map((st) => r.cells[st]))
    );
    const shiftSet = /* @__PURE__ */ new Set();
    for (const e of events) if (e.shift) shiftSet.add(e.shift);
    const shiftsSorted = Array.from(shiftSet).sort();
    const shiftSectionGrid = shiftsSorted.map((sh) => {
      const cells = {};
      for (const st of CHAIN) cells[st] = 0;
      for (const e of events) {
        if (e.shift !== sh) continue;
        const col = CHAIN.includes(e.equipment) ? e.equipment : null;
        if (col) cells[col] += e.durationMinutes;
      }
      return { shift: sh, cells };
    });
    const shiftSectionMax = Math.max(
      1,
      ...shiftSectionGrid.flatMap((r) => CHAIN.map((st) => r.cells[st]))
    );
    const dailyLost = datesSorted.map((d) => {
      const minutes = events.filter((e) => e.entryDate === d).reduce((s, e) => s + e.durationMinutes, 0);
      return { date: d, minutes };
    });
    return {
      base,
      productive,
      lost,
      otherLostMin,
      productivePct: pct(productive),
      lostPct: pct(lost),
      maintShareOfLost: lostPctOf(idle.maintMin),
      idleShareOfLost: lostPctOf(idle.tempStopMin),
      otherShareOfLost: lostPctOf(otherLostMin),
      topEq,
      topReason,
      topEqMin,
      // New: chain + heatmaps + cascades + trend
      chain: { stations: stationStats, constraint, hasConstraint, order: CHAIN },
      cappedBlocks,
      cascades,
      heatmap: {
        hourByDow,
        hourByDowMax,
        dateSection: dateSectionGrid,
        dateSectionMax,
        chainCols: CHAIN,
        shiftSection: shiftSectionGrid,
        shiftSectionMax
      },
      dailyLost,
      totalEvents: events.length
    };
  }, [perf, idle, breakdowns, summary]);
  useEffect(() => {
    if (bdEquipment !== "All" && equipmentOptions.length > 0 && !equipmentOptions.includes(bdEquipment)) {
      setBdEquipment("All");
    }
  }, [bdEquipment, equipmentOptions]);
  return <div className="min-h-screen bg-gradient-to-br from-blue-50 via-indigo-50 to-purple-50">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 py-6">
        <div className="pt-2">
          <a
           href="#"
            onClick={(e) => window.__backToDashboard && window.__backToDashboard(e)}
  >
            ← Back to Dashboard
          </a>
        </div>

        <header className="mt-4 flex items-end justify-between gap-4 flex-wrap">
          <div>
            <h1 className="text-2xl sm:text-3xl font-bold tracking-tight text-slate-900">
              Production Log — Reports
            </h1>
            <p className="mt-1 text-sm text-slate-500">
              {view === "production" && "Live data from your DB. Push trips from the Parser tab to populate."}
              {view === "breakdown" && "Unplanned Temporary Stop events only \u2014 analyse which machines are breaking down, how often, and why."}
              {view === "idle" && "How shift time is split: Productive vs Maintenance vs Idle (Temp Stop) vs EOD."}
              {view === "bottleneck" && "Of the time we could have run, how much was lost \u2014 and what is the biggest bottleneck."}
            </p>
          </div>
          <SectionTabs active="reports" />
        </header>

        {
    /* Filters */
  }
        <div className="mt-4 bg-white border border-slate-200 rounded-xl p-4 shadow-sm">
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
            <div>
              <label className="block text-xs font-semibold text-slate-600 mb-1">Report Type</label>
              <select
    value={reportType}
    onChange={(e) => setReportType(e.target.value)}
    className="border border-slate-300 rounded-md px-2 py-1.5 text-sm"
  >
                <option>All</option>
                <option>Primary</option>
                <option>Secondary</option>
                <option>Jaw</option>
                <option>BPU</option>
              </select>
            </div>
            <div>
              <label className="block text-xs font-semibold text-slate-600 mb-1">Shift</label>
              <select
    value={shift}
    onChange={(e) => setShift(e.target.value)}
    className="border border-slate-300 rounded-md px-2 py-1.5 text-sm"
  >
                <option>All</option>
                <option>Day</option>
                <option>Night</option>
              </select>
            </div>
            <div className="flex items-end gap-2">
              {QUICK_RANGES.map((q) => <button
    key={q.label}
    type="button"
    onClick={() => {
      setFrom(q.from());
      setTo(q.to());
    }}
    className="text-xs px-2.5 py-1.5 rounded-md border border-slate-300 hover:bg-slate-100"
  >
                  {q.label}
                </button>)}
            </div>
            <div className="ml-auto flex items-end gap-2">
              <button
    type="button"
    onClick={exportCsv}
    className="text-sm font-semibold px-3 py-1.5 rounded-md bg-slate-900 text-white hover:bg-slate-800"
  >
                Export CSV
              </button>
            </div>
          </div>
        </div>

        {
    /* Status */
  }
        {err && <div className="mt-4 bg-red-50 border border-red-200 text-red-800 rounded-xl p-3 text-sm">
            {err}
          </div>}
        {loading && <div className="mt-4 text-sm text-slate-500">Loading…</div>}

        {
    /* Two-column shell: report nav (left) + selected report (right) */
  }
        <div className="mt-4 grid grid-cols-1 lg:grid-cols-[200px_1fr] gap-4 items-start">
          <ReportNav
    view={view}
    onChange={setView}
    counts={{
      production: summary?.totals.totalRows ?? 0,
      breakdown: breakdowns?.totals.count ?? 0,
      idle: idle.maintMin + idle.tempStopMin + idle.eodMin,
      bottleneck: bottleneck.lost
    }}
  />

          <div>
        {
    /* Headline performance snapshot — always visible across all 4 report
       views so the user has a consistent "how am I doing right now" read.
       Date range = whatever is set in the top filter bar (defaults to
       current month). Three KPIs the user explicitly asked for:
       Running %, Breakdown %, Idle (EOD) %. */
  }
        <PerformanceSnapshot
    fromDisplay={fmtDateShort(from)}
    toDisplay={fmtDateShort(to)}
    totalMin={idle.total}
    runingMin={idle.runingMin}
    maintMin={idle.maintMin}
    idleEodMin={idle.tempStopMin + idle.eodMin}
    runingPct={idle.runingPct}
    maintPct={idle.maintPct}
    idleEodPct={idle.tempStopPct + idle.eodPct}
  />

        {view === "production" && <>
        <SectionHeader
    accent="indigo"
    title="Production Overview"
    subtitle="Time given vs time produced — productivity, availability, and where the hours went."
  />
        {
    /* KPI cards — time/productivity focused, no row counts. */
  }
        <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
          <KpiCard
    label="Productivity"
    value={`${perf.productivityPct.toFixed(1)}%`}
    sub={`${minutesToHhmm(perf.runingMin)} running`}
    accent="emerald"
  />
          <KpiCard
    label="Availability"
    value={`${perf.availabilityPct.toFixed(1)}%`}
    sub={`${minutesToHhmm(perf.downMin)} down`}
    accent="sky"
  />
          <KpiCard
    label="Total Time Given"
    value={minutesToHhmm(totals.totalMinutes)}
    sub={`${totals.totalMinutes} min`}
  />
          <KpiCard label="Days With Data" value={String(totals.distinctDays)} />
        </div>

        {
    /* Charts: per-day running hours + per-day productivity %. */
  }
        <div className="mt-4 grid grid-cols-1 lg:grid-cols-2 gap-4">
          <Card title="Running hrs per day">
            {summary && summary.byDate.length > 0 ? <div className="h-64">
                <ResponsiveContainer width="100%" height="100%">
                  <BarChart
    data={summary.byDate.map((d) => ({
      entryDate: d.entryDate,
      runingHours: +((d.runingMinutes ?? 0) / 60).toFixed(2)
    }))}
  >
                    <CartesianGrid strokeDasharray="3 3" />
                    <XAxis dataKey="entryDate" tick={{ fontSize: 11 }} />
                    <YAxis tick={{ fontSize: 11 }} unit="h" />
                    <Tooltip formatter={(v) => [`${v} h`, "Running"]} />
                    <Bar dataKey="runingHours" fill="#16a34a" name="Running hrs" />
                  </BarChart>
                </ResponsiveContainer>
              </div> : <Empty />}
          </Card>

          <Card title="Productivity % per day">
            {summary && summary.byDate.length > 0 ? <div className="h-64">
                <ResponsiveContainer width="100%" height="100%">
                  <LineChart
    data={summary.byDate.map((d) => {
      const runing = d.runingMinutes ?? 0;
      const eod = d.eodMinutes ?? 0;
      const base = d.minutes - eod;
      return {
        entryDate: d.entryDate,
        productivityPct: base > 0 ? +(runing / base * 100).toFixed(1) : 0
      };
    })}
  >
                    <CartesianGrid strokeDasharray="3 3" />
                    <XAxis dataKey="entryDate" tick={{ fontSize: 11 }} />
                    <YAxis domain={[0, 100]} tick={{ fontSize: 11 }} unit="%" />
                    <Tooltip formatter={(v) => [`${v}%`, "Productivity"]} />
                    <Line
    type="monotone"
    dataKey="productivityPct"
    stroke="#4f46e5"
    strokeWidth={2}
    dot={{ r: 3 }}
  />
                  </LineChart>
                </ResponsiveContainer>
              </div> : <Empty />}
          </Card>
        </div>

        {
    /* Where the time went — pie of total minutes by activity. */
  }
        <Card className="mt-4" title="Where the time went (by activity)">
          {summary && summary.byActivity.length > 0 ? <div className="h-72">
              <ResponsiveContainer width="100%" height="100%">
                <PieChart>
                  <Pie
    data={summary.byActivity}
    dataKey="minutes"
    nameKey="activity"
    cx="50%"
    cy="50%"
    outerRadius={100}
    label={(e) => `${e.activity}: ${minutesToHhmm(e.minutes)}`}
  >
                    {summary.byActivity.map((s, i) => <Cell key={s.activity} fill={colorFor(s.activity, i)} />)}
                  </Pie>
                  <Legend />
                  <Tooltip
    formatter={(v) => [minutesToHhmm(v), "Time"]}
  />
                </PieChart>
              </ResponsiveContainer>
            </div> : <Empty />}
        </Card>

        {
    /* Breakdown tables — time only, no row counts. */
  }
        <div className="mt-4 grid grid-cols-1 lg:grid-cols-2 gap-4">
          <Card title="Time by Report Type">
            {summary && summary.byReportType.length > 0 ? <BreakdownTable
    head={["Report Type", "Time"]}
    rows={summary.byReportType.map((r) => [r.reportType, minutesToHhmm(r.minutes)])}
  /> : <Empty />}
          </Card>
          <Card title="Time by Shift">
            {summary && summary.byShift.length > 0 ? <BreakdownTable
    head={["Shift", "Time"]}
    rows={summary.byShift.map((r) => [r.shift, minutesToHhmm(r.minutes)])}
  /> : <Empty />}
          </Card>
        </div>
        </>}

        {view === "breakdown" && <>
        <div className="mb-3 flex items-start justify-between gap-3 flex-wrap">
          <SectionHeader
    accent="rose"
    title="Breakdown Reports"
    subtitle="Unplanned Temporary Stop events only. Equipment = report type (Primary / Secondary / Jaw / BPU). Maintenance is planned work and lives under Idle & Maintenance."
    noMargin
  />
          <button
    type="button"
    onClick={() => exportBreakdownCsv(filteredBd.rows, from, to)}
    disabled={filteredBd.rows.length === 0}
    className="text-sm font-semibold px-3 py-1.5 rounded-md bg-slate-900 text-white hover:bg-slate-800 disabled:bg-slate-300"
  >
            Export Breakdowns CSV
          </button>
        </div>

        {
    /* Breakdown-specific filters: equipment dropdown + reason search.
       Both are client-side and re-derive the KPIs / tables below. */
  }
        <div className="bg-white border border-slate-200 rounded-xl p-3 shadow-sm mb-4">
          <div className="flex flex-wrap items-end gap-3">
            <div>
              <label
    htmlFor="bd-equipment"
    className="block text-xs font-semibold text-slate-600 mb-1"
  >
                Equipment
              </label>
              <select
    id="bd-equipment"
    value={bdEquipment}
    onChange={(e) => setBdEquipment(e.target.value)}
    className="border border-slate-300 rounded-md px-2 py-1.5 text-sm min-w-[140px]"
  >
                <option>All</option>
                {equipmentOptions.map((eq) => <option key={eq} value={eq}>{eq}</option>)}
              </select>
            </div>
            <div className="flex-1 min-w-[200px]">
              <label
    htmlFor="bd-reason"
    className="block text-xs font-semibold text-slate-600 mb-1"
  >
                Reason contains
              </label>
              <input
    id="bd-reason"
    type="text"
    value={bdReasonQuery}
    onChange={(e) => setBdReasonQuery(e.target.value)}
    placeholder="e.g. belt, bearing, jam…"
    className="w-full border border-slate-300 rounded-md px-2 py-1.5 text-sm"
  />
            </div>
            {(bdEquipment !== "All" || bdReasonQuery.trim()) && <button
    type="button"
    onClick={() => {
      setBdEquipment("All");
      setBdReasonQuery("");
    }}
    className="text-xs px-2.5 py-1.5 rounded-md border border-slate-300 hover:bg-slate-100"
  >
                Clear filters
              </button>}
            <div className="ml-auto text-xs text-slate-500">
              Showing <span className="font-semibold text-slate-700">{filteredBd.rows.length}</span> of {breakdowns?.rows.length ?? 0} events
            </div>
          </div>
        </div>

        {
    /* Cap warning — only matters when a client filter is active and the
       server returned the max 500 rows (we may be missing matches). */
  }
        {isFiltered && (breakdowns?.rows.length ?? 0) >= 500 && <div className="mb-3 bg-amber-50 border border-amber-200 text-amber-800 rounded-md p-2 text-xs">
            Server returned the first 500 breakdown events for this date range.
            Filtered totals may be incomplete — narrow the date range to see all matches.
          </div>}

        {
    /* Breakdown KPI strip — uses server full-range aggregates when no
       client filter is active, otherwise the recomputed filtered set. */
  }
        <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
          <KpiCard
    label="Total Breakdowns"
    value={String(displayBd.totals.count)}
    sub="events in range"
    accent="rose"
  />
          <KpiCard
    label="Total Downtime"
    value={minutesToHhmm(displayBd.totals.minutes)}
    sub={`${displayBd.totals.minutes} min`}
    accent="rose"
  />
          <KpiCard
    label="Avg Duration"
    value={displayBd.totals.count > 0 ? minutesToHhmm(
      Math.round(
        displayBd.totals.minutes / displayBd.totals.count
      )
    ) : "00:00"}
    sub="per breakdown"
  />
          <KpiCard
    label="Worst Equipment"
    value={displayBd.byEquipment[0]?.equipment ?? "\u2014"}
    sub={displayBd.byEquipment[0] ? `${displayBd.byEquipment[0].count} events \xB7 ${minutesToHhmm(displayBd.byEquipment[0].minutes)}` : "no breakdowns"}
    accent="rose"
  />
        </div>

        {
    /* Trend + Top equipment charts side-by-side. */
  }
        <div className="mt-4 grid grid-cols-1 lg:grid-cols-2 gap-4">
          <Card title="Breakdowns per day (trend)">
            {displayBd.byDate.length > 0 ? <div className="h-64">
                <ResponsiveContainer width="100%" height="100%">
                  <BarChart data={displayBd.byDate}>
                    <CartesianGrid strokeDasharray="3 3" />
                    <XAxis dataKey="entryDate" tick={{ fontSize: 11 }} />
                    <YAxis tick={{ fontSize: 11 }} allowDecimals={false} />
                    <Tooltip
    formatter={(v, _n, p) => {
      const m = p?.payload?.minutes ?? 0;
      return [`${v} events \xB7 ${minutesToHhmm(m)}`, "Breakdowns"];
    }}
  />
                    <Bar dataKey="count" fill="#dc2626" name="Events" />
                  </BarChart>
                </ResponsiveContainer>
              </div> : <Empty />}
          </Card>

          <Card title="Top equipment by downtime">
            {displayBd.byEquipment.length > 0 ? <div className="h-64">
                <ResponsiveContainer width="100%" height="100%">
                  <BarChart
    data={displayBd.byEquipment.slice(0, 5).map((b) => ({
      equipment: b.equipment,
      hours: +(b.minutes / 60).toFixed(2),
      count: b.count
    }))}
    layout="vertical"
  >
                    <CartesianGrid strokeDasharray="3 3" />
                    <XAxis type="number" tick={{ fontSize: 11 }} unit="h" />
                    <YAxis type="category" dataKey="equipment" tick={{ fontSize: 11 }} width={80} />
                    <Tooltip
    formatter={(v, _n, p) => {
      const c = p?.payload?.count ?? 0;
      return [`${v} h \xB7 ${c} events`, "Downtime"];
    }}
  />
                    <Bar dataKey="hours" fill="#dc2626" name="Downtime hrs" />
                  </BarChart>
                </ResponsiveContainer>
              </div> : <Empty />}
          </Card>
        </div>

        {
    /* Detailed per-equipment + per-reason tables with share-of-total bars
       and avg duration so repeat-offender patterns jump out. */
  }
        <div className="mt-4 grid grid-cols-1 lg:grid-cols-2 gap-4">
          <Card title="By Equipment (frequency, downtime, avg)">
            {displayBd.byEquipment.length > 0 ? <div className="overflow-x-auto">
                <table className="w-full text-xs">
                  <thead className="bg-slate-50 text-slate-600 uppercase text-[10px]">
                    <tr>
                      <th className="text-left px-2 py-1.5">Equipment</th>
                      <th className="text-right px-2 py-1.5">Events</th>
                      <th className="text-right px-2 py-1.5">Downtime</th>
                      <th className="text-left px-2 py-1.5 w-32">Share</th>
                      <th className="text-right px-2 py-1.5">Avg</th>
                    </tr>
                  </thead>
                  <tbody>
                    {displayBd.byEquipment.map((b) => {
    const share = displayBd.totals.minutes > 0 ? b.minutes / displayBd.totals.minutes * 100 : 0;
    const avg = b.count > 0 ? Math.round(b.minutes / b.count) : 0;
    return <tr key={b.equipment} className="border-t border-slate-100">
                          <td className="px-2 py-1.5 font-medium">{b.equipment}</td>
                          <td className="px-2 py-1.5 text-right tabular-nums">{b.count}</td>
                          <td className="px-2 py-1.5 text-right tabular-nums">{minutesToHhmm(b.minutes)}</td>
                          <td className="px-2 py-1.5">
                            <div className="flex items-center gap-2">
                              <div className="flex-1 bg-slate-100 rounded h-1.5 overflow-hidden">
                                <div className="bg-rose-500 h-full" style={{ width: `${share}%` }} />
                              </div>
                              <span className="text-[10px] text-slate-500 tabular-nums w-10 text-right">{share.toFixed(1)}%</span>
                            </div>
                          </td>
                          <td className="px-2 py-1.5 text-right tabular-nums">{minutesToHhmm(avg)}</td>
                        </tr>;
  })}
                  </tbody>
                </table>
              </div> : <Empty />}
          </Card>

          <Card title="By Reason / Cause (top repeat issues)">
            {displayBd.byReason.length > 0 ? <div className="overflow-x-auto">
                <table className="w-full text-xs">
                  <thead className="bg-slate-50 text-slate-600 uppercase text-[10px]">
                    <tr>
                      <th className="text-left px-2 py-1.5">Reason</th>
                      <th className="text-right px-2 py-1.5">Events</th>
                      <th className="text-right px-2 py-1.5">Downtime</th>
                      <th className="text-left px-2 py-1.5 w-24">Share</th>
                    </tr>
                  </thead>
                  <tbody>
                    {displayBd.byReason.slice(0, 15).map((b) => {
    const share = displayBd.totals.minutes > 0 ? b.minutes / displayBd.totals.minutes * 100 : 0;
    const isRepeat = b.count >= 3;
    return <tr key={b.reason} className="border-t border-slate-100">
                          <td className="px-2 py-1.5">
                            {isRepeat && <span className="inline-block w-2 h-2 rounded-full bg-rose-500 mr-1.5" title="Repeat issue (3+ events)" />}
                            <span className={isRepeat ? "font-medium" : ""}>{b.reason}</span>
                          </td>
                          <td className="px-2 py-1.5 text-right tabular-nums">{b.count}</td>
                          <td className="px-2 py-1.5 text-right tabular-nums">{minutesToHhmm(b.minutes)}</td>
                          <td className="px-2 py-1.5">
                            <div className="flex items-center gap-2">
                              <div className="flex-1 bg-slate-100 rounded h-1.5 overflow-hidden">
                                <div className="bg-rose-400 h-full" style={{ width: `${share}%` }} />
                              </div>
                              <span className="text-[10px] text-slate-500 tabular-nums w-10 text-right">{share.toFixed(1)}%</span>
                            </div>
                          </td>
                        </tr>;
  })}
                  </tbody>
                </table>
                {displayBd.byReason.length > 15 && <div className="mt-2 text-[11px] text-slate-400">Showing top 15 of {displayBd.byReason.length} reasons.</div>}
              </div> : <Empty />}
          </Card>
        </div>

        {
    /* Breakdown details — full event list (filtered). */
  }
        <Card
    className="mt-4"
    title={`Breakdown Details (${filteredBd.rows.length})`}
  >
          {filteredBd.rows.length > 0 ? <div className="overflow-x-auto">
              <table className="w-full text-xs">
                <thead className="bg-slate-50 text-slate-600 uppercase text-[10px]">
                  <tr>
                    <th className="text-left px-2 py-1.5">Date</th>
                    <th className="text-left px-2 py-1.5">Start</th>
                    <th className="text-left px-2 py-1.5">Stop</th>
                    <th className="text-left px-2 py-1.5">Equipment</th>
                    <th className="text-left px-2 py-1.5">Shift</th>
                    <th className="text-left px-2 py-1.5">Reason / Remarks</th>
                    <th className="text-right px-2 py-1.5">Duration</th>
                  </tr>
                </thead>
                <tbody>
                  {filteredBd.rows.map((b) => <tr key={b.id} className="border-t border-slate-100">
                      <td className="px-2 py-1.5">{b.dateDisplay}</td>
                      <td className="px-2 py-1.5">{b.startTime}</td>
                      <td className="px-2 py-1.5">{b.stopTime}</td>
                      <td className="px-2 py-1.5 font-medium">{b.equipment}</td>
                      <td className="px-2 py-1.5">{b.shift}</td>
                      <td className="px-2 py-1.5">{b.remarks || <span className="text-slate-400">—</span>}</td>
                      <td className="px-2 py-1.5 text-right tabular-nums">
                        {minutesToHhmm(b.durationMinutes)}
                      </td>
                    </tr>)}
                </tbody>
              </table>
              {(breakdowns?.rows.length ?? 0) >= 500 && <div className="mt-2 text-[11px] text-slate-400">
                  Server returned the first 500 events. Narrow the date range to see all.
                </div>}
            </div> : <Empty />}
        </Card>

        {
    /* Smart Analysis — rule-based insights + recommendations. */
  }
        <SmartDowntimeAnalysis
    kind="breakdown"
    totals={displayBd.totals}
    byEquipment={displayBd.byEquipment}
    byReason={displayBd.byReason}
    byShift={displayBd.byShift}
    byDate={displayBd.byDate}
  />
        </>}

        {view === "idle" && <>
        <SectionHeader
    accent="amber"
    title="Idle & Maintenance Analysis"
    subtitle="Separated cleanly: Idle = Non-Productive entries (TBT, breaks, no-feed, waiting). Maintenance = planned PM / housekeeping work. Breakdowns live in their own tab. Equipment = report type (Primary / Secondary / Jaw / BPU)."
  />

        {
    /* Overview strip — quick 4-tile glance at how shift time is split
       so the user can see Idle vs Maintenance vs EOD relative weight
       BEFORE diving into the dedicated sections below. */
  }
        <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
          <KpiCard
    label="Time Given"
    value={minutesToHhmm(idle.total - idle.eodMin)}
    sub={`${minutesToHhmm(idle.total)} logged \xB7 ${minutesToHhmm(idle.eodMin)} EOD excluded`}
  />
          <KpiCard
    label="Idle (Non-Productive)"
    value={minutesToHhmm(idle.nonProdMin)}
    sub={`${idle.nonProdPct.toFixed(1)}% of total time`}
    accent="amber"
  />
          <KpiCard
    label="Maintenance"
    value={minutesToHhmm(idle.maintMin)}
    sub={`${idle.maintPct.toFixed(1)}% of total time`}
    accent="purple"
  />
          <KpiCard
    label="Productive (Running)"
    value={minutesToHhmm(idle.runingMin)}
    sub={`${idle.runingPct.toFixed(1)}% of total time`}
  />
        </div>

        {
    /* Compact category-mix bar so the relative weights are visible at a
       glance without re-reading the time-distribution pie. */
  }
        <Card className="mt-4" title="How shift time is split">
          {idle.total > 0 ? <div className="space-y-2.5">
              <RatioRow label="Productive (Runing)" minutes={idle.runingMin} pct={idle.runingPct} color="bg-emerald-500" />
              <RatioRow label="Maintenance (planned)" minutes={idle.maintMin} pct={idle.maintPct} color="bg-purple-500" />
              <RatioRow label="Idle (Non-Productive)" minutes={idle.nonProdMin} pct={idle.nonProdPct} color="bg-amber-500" />
              <RatioRow label="Breakdown (Temp Stop)" minutes={idle.tempStopMin} pct={idle.tempStopPct} color="bg-rose-500" />
              <RatioRow label="EOD" minutes={idle.eodMin} pct={idle.eodPct} color="bg-slate-400" />
              {idle.otherMin > 0 && <RatioRow label="Other" minutes={idle.otherMin} pct={idle.otherPct} color="bg-blue-400" />}
            </div> : <Empty />}
        </Card>

        {
    /* IDLE SECTION — only Non-Productive activity entries.
       Renders KPIs + trend chart + top-section chart + per-section/per-reason
       tables + rule-based recommendations. Same structure as Maintenance
       below so the report reads as two parallel mini-dashboards. */
  }
        <DowntimeSection
    kind="idle"
    title="Idle Report (Non-Productive Time)"
    subtitle="Machine was given but no productive work — TBT, breaks, no-feed, supervisor waits, etc. Reduce this to recover free production hours without buying new equipment."
    totalDenominatorMin={Math.max(1, idle.total)}
    block={summary?.idle}
  />

        {
    /* MAINTENANCE SECTION — only Maintenance activity entries. */
  }
        <DowntimeSection
    kind="maintenance"
    title="Maintenance Report"
    subtitle="Planned maintenance / housekeeping / lubrication work. Track which machines pull most of the PM budget and whether routine work is masking deeper issues."
    totalDenominatorMin={Math.max(1, idle.total)}
    block={summary?.maintenance}
  />
        </>}

        {view === "bottleneck" && <>
        <SectionHeader
    accent="purple"
    title="Bottleneck Intelligence"
    subtitle="Operational intelligence layer: where is the line losing the most time, when is it happening, which station is the real constraint, and what should we do next? Base time = total logged minus EOD markers."
  />

        {
    /* Always-visible headline strip — same 4 KPIs regardless of which
       sub-tab is open, so the user has constant context while drilling. */
  }
        <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
          <KpiCard
    label="Base Time"
    value={minutesToHhmm(bottleneck.base)}
    sub="total − EOD"
  />
          <KpiCard
    label="Productive"
    value={minutesToHhmm(bottleneck.productive)}
    sub={`${bottleneck.productivePct.toFixed(1)}% of base`}
    accent="emerald"
  />
          <KpiCard
    label="Lost Time"
    value={minutesToHhmm(bottleneck.lost)}
    sub={`${bottleneck.lostPct.toFixed(1)}% of base`}
    accent="rose"
  />
          <KpiCard
    label="Constraint Station"
    value={bottleneck.chain.constraint.station}
    sub={bottleneck.chain.constraint.lostMin > 0 ? `${minutesToHhmm(bottleneck.chain.constraint.lostMin)} \xB7 ${bottleneck.chain.constraint.lostPctOfBase.toFixed(1)}% of base` : "no downtime"}
    accent="purple"
  />
        </div>

        {
    /* Sub-tab nav. Sticky, pill-style. */
  }
        <div className="mt-4 flex flex-wrap gap-2 border-b border-slate-200 pb-2">
          {[
    { id: "overview", label: "Overview" },
    { id: "heatmap", label: "Heatmaps" },
    { id: "chain", label: "Process Chain" },
    { id: "actions", label: "Recommendations" }
  ].map((t) => {
    const active = bnSubView === t.id;
    return <button
      key={t.id}
      type="button"
      onClick={() => setBnSubView(t.id)}
      className={`px-3 py-1.5 text-sm rounded-full transition ${active ? "bg-purple-600 text-white shadow-sm" : "bg-white text-slate-600 border border-slate-200 hover:bg-slate-50"}`}
    >
                {t.label}
              </button>;
  })}
        </div>

        {
    /* Cap warning — if any activity row block hit the 500-row API cap,
       the chain / heatmap / cascade derivations may understate reality.
       Surface this honestly instead of presenting partial data as truth. */
  }
        {bottleneck.cappedBlocks.length > 0 && <div className="mt-3 bg-amber-50 border border-amber-200 text-amber-900 rounded-lg p-3 text-xs">
            <span className="font-semibold">Data truncated:</span>{" "}
            {bottleneck.cappedBlocks.join(", ")} row block(s) hit the 500-event cap for this date range.
            Headline KPIs (Base / Productive / Lost) are still accurate (computed from full aggregates),
            but the chain / heatmap / cascade analysis below may understate reality.
            Narrow the date range to get a fully complete picture.
          </div>}

        {
    /* ─── OVERVIEW ────────────────────────────────────────────────────── */
  }
        {bnSubView === "overview" && <div className="mt-4 space-y-4">
            <Card title="Lost time composition (% of all lost time)">
              {bottleneck.lost > 0 ? <div className="space-y-2.5">
                  <RatioRow
    label="Breakdown (Temp Stop)"
    minutes={idle.tempStopMin}
    pct={bottleneck.lost > 0 ? idle.tempStopMin / bottleneck.lost * 100 : 0}
    color="bg-rose-500"
  />
                  <RatioRow
    label="Maintenance (planned)"
    minutes={idle.maintMin}
    pct={bottleneck.lost > 0 ? idle.maintMin / bottleneck.lost * 100 : 0}
    color="bg-purple-500"
  />
                  <RatioRow
    label="Idle / Non-Productive (TBT, breaks, no-feed)"
    minutes={idle.nonProdMin}
    pct={bottleneck.lost > 0 ? idle.nonProdMin / bottleneck.lost * 100 : 0}
    color="bg-amber-500"
  />
                  {bottleneck.otherLostMin - idle.nonProdMin > 0 && <RatioRow
    label="Other (misc unaccounted)"
    minutes={Math.max(0, bottleneck.otherLostMin - idle.nonProdMin)}
    pct={bottleneck.lost > 0 ? Math.max(0, bottleneck.otherLostMin - idle.nonProdMin) / bottleneck.lost * 100 : 0}
    color="bg-slate-400"
  />}
                  <div className="text-[11px] text-slate-500 pt-1">
                    Productive vs Lost — overall:&nbsp;
                    <span className="font-semibold text-emerald-600">{bottleneck.productivePct.toFixed(1)}%</span>
                    {" / "}
                    <span className="font-semibold text-rose-600">{bottleneck.lostPct.toFixed(1)}%</span>
                  </div>
                </div> : <Empty />}
            </Card>

            <Card title="Daily lost-time trend (all categories combined)">
              {bottleneck.dailyLost.length > 0 ? <div className="h-64">
                  <ResponsiveContainer width="100%" height="100%">
                    <BarChart data={bottleneck.dailyLost.map((d) => ({ date: d.date, hours: +(d.minutes / 60).toFixed(2), minutes: d.minutes }))}>
                      <CartesianGrid strokeDasharray="3 3" />
                      <XAxis dataKey="date" tick={{ fontSize: 11 }} />
                      <YAxis tick={{ fontSize: 11 }} unit="h" />
                      <Tooltip formatter={(v, _n, p) => [`${v} h (${minutesToHhmm(p?.payload?.minutes ?? 0)})`, "Lost time"]} />
                      <Bar dataKey="hours" fill="#a855f7" name="Lost hours" />
                    </BarChart>
                  </ResponsiveContainer>
                </div> : <Empty />}
            </Card>

            <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
              <Card title="Top equipments by breakdown downtime">
                {bottleneck.topEq.length > 0 ? <BreakdownTable
    head={["Equipment", "Events", "Downtime"]}
    rows={bottleneck.topEq.map((b) => [b.equipment, String(b.count), minutesToHhmm(b.minutes)])}
  /> : <Empty />}
              </Card>
              <Card title="Top recurring causes (from breakdown remarks)">
                {bottleneck.topReason.length > 0 ? <BreakdownTable
    head={["Reason", "Events", "Downtime"]}
    rows={bottleneck.topReason.map((b) => [b.reason, String(b.count), minutesToHhmm(b.minutes)])}
  /> : <Empty />}
              </Card>
            </div>

            {bottleneck.topEq[0] && bottleneck.base > 0 && <div className="bg-amber-50 border border-amber-200 text-amber-900 rounded-xl p-3 text-sm">
                <span className="font-semibold">Quick win:</span>{" "}
                If you eliminate <span className="font-semibold">{bottleneck.topEq[0].equipment}</span> breakdown downtime,
                you save <span className="font-semibold">{minutesToHhmm(bottleneck.topEqMin)}</span>
                {" "}— that&apos;s {(bottleneck.topEqMin / bottleneck.base * 100).toFixed(1)}% of base time
                and {bottleneck.lost > 0 ? (bottleneck.topEqMin / bottleneck.lost * 100).toFixed(1) : "0.0"}% of all lost time.
              </div>}
          </div>}

        {
    /* ─── HEATMAPS ────────────────────────────────────────────────────── */
  }
        {bnSubView === "heatmap" && <div className="mt-4 space-y-4">
            <Card title="Hour-of-day × Day-of-week — when do bottlenecks cluster?">
              <p className="text-[11px] text-slate-500 mb-2">
                Each cell = total lost minutes that <em>started</em> in that hour on that weekday. Hot cells usually align with break timings, shift handovers, or routine maintenance windows.
              </p>
              {bottleneck.totalEvents > 0 ? <Heatmap
    rowLabels={["Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat"]}
    colLabels={Array.from({ length: 24 }, (_, h) => String(h).padStart(2, "0"))}
    data={bottleneck.heatmap.hourByDow}
    max={bottleneck.heatmap.hourByDowMax}
    color="rose"
    format={(v) => v >= 60 ? `${Math.round(v / 60)}h` : `${v}`}
    cellMinWidth={32}
  /> : <Empty />}
            </Card>

            <Card title="Date × Section — which day did each station get hit hardest?">
              <p className="text-[11px] text-slate-500 mb-2">
                Spot week-on-week timeline patterns: is one station consistently bad, or is the pain rotating?
              </p>
              {bottleneck.heatmap.dateSection.length > 0 ? <Heatmap
    rowLabels={bottleneck.heatmap.dateSection.map((r) => r.date)}
    colLabels={bottleneck.heatmap.chainCols}
    data={bottleneck.heatmap.dateSection.map((r) => bottleneck.heatmap.chainCols.map((c) => r.cells[c] ?? 0))}
    max={bottleneck.heatmap.dateSectionMax}
    color="purple"
    format={(v) => v >= 60 ? `${Math.round(v / 60)}h` : `${v}m`}
    cellMinWidth={64}
  /> : <Empty />}
            </Card>

            <Card title="Shift × Section — Day vs Night load by station">
              <p className="text-[11px] text-slate-500 mb-2">
                The simplest possible grid: which shift carries the bottleneck for each station. Useful for shift-handover and supervisor staffing decisions.
              </p>
              {bottleneck.heatmap.shiftSection.length > 0 ? <Heatmap
    rowLabels={bottleneck.heatmap.shiftSection.map((r) => r.shift)}
    colLabels={bottleneck.heatmap.chainCols}
    data={bottleneck.heatmap.shiftSection.map((r) => bottleneck.heatmap.chainCols.map((c) => r.cells[c] ?? 0))}
    max={bottleneck.heatmap.shiftSectionMax}
    color="amber"
    format={(v) => v >= 60 ? `${Math.round(v / 60)}h` : `${v}m`}
    cellMinWidth={80}
  /> : <Empty />}
            </Card>
          </div>}

        {
    /* ─── PROCESS CHAIN ───────────────────────────────────────────────── */
  }
        {bnSubView === "chain" && <div className="mt-4 space-y-4">
            <Card title="Plant flow — where is the constraint?">
              <p className="text-[11px] text-slate-500 mb-3">
                Canonical material flow. The station with the highest lost-time share is the bottleneck of the whole line —
                upstream production is wasted if it can't pass through the constraint, and downstream stations starve while the constraint recovers.
              </p>
              <div className="flex flex-wrap items-center gap-2">
                {bottleneck.chain.stations.map((s, i) => {
    const isConstraint = s.station === bottleneck.chain.constraint.station && s.lostMin > 0;
    const pct = s.lostPctOfBase;
    const tone = pct >= 25 ? "bg-rose-50 border-rose-300 text-rose-900" : pct >= 15 ? "bg-amber-50 border-amber-300 text-amber-900" : "bg-emerald-50 border-emerald-300 text-emerald-900";
    return <Fragment key={s.station}>
                      <div className={`relative rounded-xl border-2 px-4 py-3 min-w-[140px] ${tone} ${isConstraint ? "ring-2 ring-purple-500 ring-offset-2" : ""}`}>
                        {isConstraint && <div className="absolute -top-2 -right-2 bg-purple-600 text-white text-[10px] px-2 py-0.5 rounded-full font-semibold shadow">
                            CONSTRAINT
                          </div>}
                        <div className="text-xs uppercase tracking-wider opacity-70">{s.station}</div>
                        <div className="text-lg font-bold tabular-nums">{pct.toFixed(1)}%</div>
                        <div className="text-[10px] opacity-70">lost · {minutesToHhmm(s.lostMin)}</div>
                      </div>
                      {i < bottleneck.chain.stations.length - 1 && <div className="text-slate-400 text-xl">→</div>}
                    </Fragment>;
  })}
              </div>
              <div className="text-[11px] text-slate-500 mt-3">
                Green ≤ 15% · Amber 15–25% · Red ≥ 25% of base time lost.
                {bottleneck.chain.constraint.lostMin > 0 && <> Constraint = <span className="font-semibold text-purple-700">{bottleneck.chain.constraint.station}</span> ({minutesToHhmm(bottleneck.chain.constraint.lostMin)} / {bottleneck.chain.constraint.lostPctOfBase.toFixed(1)}% of base).</>}
              </div>
            </Card>

            <Card title="Per-station breakdown (Breakdown / Maintenance / Idle split)">
              <div className="overflow-x-auto">
                <table className="w-full text-xs">
                  <thead className="bg-slate-50 text-slate-600 uppercase text-[10px]">
                    <tr>
                      <th className="text-left px-2 py-1.5">Station</th>
                      <th className="text-right px-2 py-1.5">Events</th>
                      <th className="text-right px-2 py-1.5">Breakdown</th>
                      <th className="text-right px-2 py-1.5">Maintenance</th>
                      <th className="text-right px-2 py-1.5">Idle</th>
                      <th className="text-right px-2 py-1.5">Total Lost</th>
                      <th className="text-left px-2 py-1.5 w-32">% of Base</th>
                    </tr>
                  </thead>
                  <tbody>
                    {bottleneck.chain.stations.map((s) => <tr key={s.station} className="border-t border-slate-100">
                        <td className="px-2 py-1.5 font-semibold">{s.station}</td>
                        <td className="px-2 py-1.5 text-right tabular-nums">{s.events}</td>
                        <td className="px-2 py-1.5 text-right tabular-nums text-rose-700">{minutesToHhmm(s.breakdownMin)}</td>
                        <td className="px-2 py-1.5 text-right tabular-nums text-purple-700">{minutesToHhmm(s.maintenanceMin)}</td>
                        <td className="px-2 py-1.5 text-right tabular-nums text-amber-700">{minutesToHhmm(s.idleMin)}</td>
                        <td className="px-2 py-1.5 text-right tabular-nums font-semibold">{minutesToHhmm(s.lostMin)}</td>
                        <td className="px-2 py-1.5">
                          <div className="flex items-center gap-2">
                            <div className="flex-1 bg-slate-100 rounded h-2 overflow-hidden">
                              <div
    className={s.lostPctOfBase >= 25 ? "bg-rose-500 h-full" : s.lostPctOfBase >= 15 ? "bg-amber-500 h-full" : "bg-emerald-500 h-full"}
    style={{ width: `${Math.min(100, s.lostPctOfBase)}%` }}
  />
                            </div>
                            <span className="text-[10px] text-slate-500 tabular-nums w-12 text-right">{s.lostPctOfBase.toFixed(1)}%</span>
                          </div>
                        </td>
                      </tr>)}
                  </tbody>
                </table>
              </div>
            </Card>

            <Card title={`Possible cascade events (${bottleneck.cascades.length}) \u2014 upstream down \u2265 60min and downstream idle \u2265 30min in the same shift`}>
              <p className="text-[11px] text-slate-500 mb-2">
                Heuristic flag (no throughput data available): when an upstream station was hard-down for a long stretch and a downstream station logged idle time in the same shift,
                the downstream station was likely starving because of the upstream failure. Use this list to confirm with the shift supervisor.
              </p>
              {bottleneck.cascades.length > 0 ? <div className="overflow-x-auto">
                  <table className="w-full text-xs">
                    <thead className="bg-slate-50 text-slate-600 uppercase text-[10px]">
                      <tr>
                        <th className="text-left px-2 py-1.5">Date</th>
                        <th className="text-left px-2 py-1.5">Shift</th>
                        <th className="text-left px-2 py-1.5">Upstream (down)</th>
                        <th className="text-right px-2 py-1.5">Down time</th>
                        <th className="text-left px-2 py-1.5">Downstream (starved)</th>
                        <th className="text-right px-2 py-1.5">Idle time</th>
                      </tr>
                    </thead>
                    <tbody>
                      {bottleneck.cascades.slice(0, 30).map((c, i) => <tr key={i} className="border-t border-slate-100">
                          <td className="px-2 py-1.5">{c.date}</td>
                          <td className="px-2 py-1.5">{c.shift}</td>
                          <td className="px-2 py-1.5 font-medium text-rose-700">{c.upstream}</td>
                          <td className="px-2 py-1.5 text-right tabular-nums">{minutesToHhmm(c.upstreamDownMin)}</td>
                          <td className="px-2 py-1.5 font-medium text-amber-700">{c.downstream}</td>
                          <td className="px-2 py-1.5 text-right tabular-nums">{minutesToHhmm(c.downstreamIdleMin)}</td>
                        </tr>)}
                    </tbody>
                  </table>
                  {bottleneck.cascades.length > 30 && <div className="mt-2 text-[11px] text-slate-400">Showing top 30 by combined impact. Total flagged: {bottleneck.cascades.length}.</div>}
                </div> : <div className="text-xs text-slate-500 italic">No cascade patterns detected in this window. Either downtime stayed localised or downstream stations weren't logging Non-Productive time during upstream outages.</div>}
            </Card>
          </div>}

        {
    /* ─── RECOMMENDATIONS ─────────────────────────────────────────────── */
  }
        {bnSubView === "actions" && <div className="mt-4 space-y-4">
            {
    /* Headline: the single most important sentence in the whole report. */
  }
            <div className="bg-purple-50 border border-purple-200 rounded-xl p-4">
              <div className="text-[11px] uppercase tracking-wider text-purple-700 font-semibold">Headline Finding</div>
              {bottleneck.chain.constraint.lostMin > 0 ? <div className="mt-1 text-sm text-purple-900">
                  <span className="font-semibold">{bottleneck.chain.constraint.station}</span> is the constraint of the line this window —
                  it lost <span className="font-semibold">{minutesToHhmm(bottleneck.chain.constraint.lostMin)}</span> ({bottleneck.chain.constraint.lostPctOfBase.toFixed(1)}% of base time).
                  Every hour you recover here is an hour the whole plant produces more — improvements elsewhere can&apos;t exceed this station&apos;s throughput.
                </div> : <div className="mt-1 text-sm text-purple-900">No constraint station could be identified — either base time is zero or no downtime was logged in this window.</div>}
            </div>

            {
    /* Critical alerts auto-derived from the same signals. */
  }
            <Card title="Critical alerts">
              {(() => {
    const alerts = [];
    const c = bottleneck.chain.constraint;
    if (c.lostPctOfBase >= 25) {
      alerts.push({ level: "critical", title: `${c.station} losing ${c.lostPctOfBase.toFixed(1)}% of base time`, detail: `That's ${minutesToHhmm(c.lostMin)} in this window \u2014 a recurring constraint, not a one-off. Demands a focused improvement plan.` });
    } else if (c.lostPctOfBase >= 15) {
      alerts.push({ level: "warning", title: `${c.station} is the line constraint`, detail: `Lost ${c.lostPctOfBase.toFixed(1)}% of base time (${minutesToHhmm(c.lostMin)}). Worth a root-cause review.` });
    }
    if (bottleneck.cascades.length >= 5) {
      alerts.push({ level: "warning", title: `${bottleneck.cascades.length} possible cascade events`, detail: `Downstream stations idled while upstream was down on ${bottleneck.cascades.length} shift-level occasions. Consider a buffer/silo strategy between the constraint and the next station.` });
    }
    const flatHourly = bottleneck.heatmap.hourByDow.flatMap((row, dow) => row.map((v, hr) => ({ dow, hr, v })));
    flatHourly.sort((a, b) => b.v - a.v);
    if (flatHourly[0]?.v > 0 && bottleneck.lost > 0 && flatHourly[0].v / bottleneck.lost > 0.1) {
      const DOW = ["Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat"];
      const top = flatHourly[0];
      alerts.push({ level: "info", title: `Hot window: ${DOW[top.dow]} ~${String(top.hr).padStart(2, "0")}:00`, detail: `${minutesToHhmm(top.v)} of all downtime in this window started in this single hour-of-week cell \u2014 ${(top.v / bottleneck.lost * 100).toFixed(0)}% of total lost time. Check if it lines up with a shift change or break.` });
    }
    const repeats = (breakdowns?.byReason ?? []).filter((r) => r.count >= 3 && r.reason !== "(no reason)");
    for (const r of repeats.slice(0, 3)) {
      alerts.push({ level: "warning", title: `Repeat cause: "${r.reason}"`, detail: `Reported ${r.count} times (${minutesToHhmm(r.minutes)}). Treat as a standing root-cause assignment, not ad-hoc fix.` });
    }
    if (alerts.length === 0) {
      alerts.push({ level: "info", title: "No critical patterns detected", detail: "The line ran fairly evenly this window \u2014 keep current preventive schedules and continue logging discipline." });
    }
    const style = (lvl) => lvl === "critical" ? { box: "bg-rose-50 border-rose-200 text-rose-900", chip: "bg-rose-600 text-white" } : lvl === "warning" ? { box: "bg-amber-50 border-amber-200 text-amber-900", chip: "bg-amber-500 text-white" } : { box: "bg-sky-50 border-sky-200 text-sky-900", chip: "bg-sky-500 text-white" };
    return <ul className="space-y-2">
                    {alerts.map((a, i) => {
      const s = style(a.level);
      return <li key={i} className={`border rounded-lg p-3 ${s.box}`}>
                          <div className="flex items-center gap-2">
                            <span className={`text-[10px] font-bold uppercase px-2 py-0.5 rounded ${s.chip}`}>{a.level === "critical" ? "CRITICAL" : a.level === "warning" ? "WARNING" : "INFO"}</span>
                            <span className="font-semibold text-sm">{a.title}</span>
                          </div>
                          <div className="text-xs mt-1 opacity-90">{a.detail}</div>
                        </li>;
    })}
                  </ul>;
  })()}
            </Card>

            {
    /* Suggested actions — corrective + preventive + process + balancing. */
  }
            <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
              <Card title="Corrective actions (short-term)">
                <ul className="text-xs text-slate-700 space-y-2 list-disc pl-4">
                  {bottleneck.chain.constraint.lostMin > 0 && <li>Assign a daily 15-min stand-up specifically for <span className="font-semibold">{bottleneck.chain.constraint.station}</span> — review last 24h&apos;s downtime and decide today&apos;s fix.</li>}
                  {bottleneck.topEq[0] && <li>Pre-stage spare parts for <span className="font-semibold">{bottleneck.topEq[0].equipment}</span> on-site. {minutesToHhmm(bottleneck.topEqMin)} of breakdown time across {bottleneck.topEq[0].count} events suggests recurring component failures.</li>}
                  {bottleneck.cascades.length >= 3 && <li>Introduce a small buffer / surge bin between the constraint station and the one immediately downstream so a short upstream stop doesn&apos;t starve the next station.</li>}
                  {(breakdowns?.byReason ?? []).find((r) => r.reason === "(no reason)" && r.count >= 5) && <li>Enforce a mandatory remarks field on every Temporary Stop entry — too many breakdowns are logged without a cause, killing root-cause analysis.</li>}
                </ul>
              </Card>

              <Card title="Preventive measures (medium-term)">
                <ul className="text-xs text-slate-700 space-y-2 list-disc pl-4">
                  <li>Set PM intervals on the constraint station based on its real-world MTBF, not the OEM default — your data shows this is where failures concentrate.</li>
                  {idle.nonProdMin > idle.tempStopMin && <li>Idle time exceeds breakdown time — most of your loss is process/people-driven, not mechanical. Improvements should target shift discipline, break staggering, and feedstock readiness, not just machine repair.</li>}
                  <li>Track repeat causes weekly: anything appearing 3+ times in a week gets a permanent owner and a fix-by date, not a re-occurrence.</li>
                </ul>
              </Card>

              <Card title="Process optimisation">
                <ul className="text-xs text-slate-700 space-y-2 list-disc pl-4">
                  <li>Schedule planned maintenance during the shift with the LEAST historical productive output — minimises real production loss.</li>
                  <li>Stagger TBT and break timings across stations so the whole line doesn&apos;t go idle simultaneously.</li>
                  <li>Standardise downtime reason codes — free-text remarks make pattern detection harder (the "Houasekeeping" / "Housekeeping" split is an example).</li>
                </ul>
              </Card>

              <Card title="Resource balancing">
                <ul className="text-xs text-slate-700 space-y-2 list-disc pl-4">
                  {(() => {
    const total = bottleneck.heatmap.shiftSection.reduce((s, r) => s + bottleneck.heatmap.chainCols.reduce((ss, c) => ss + (r.cells[c] ?? 0), 0), 0);
    if (total === 0) return <li>Not enough data to recommend shift balancing.</li>;
    const shifts = bottleneck.heatmap.shiftSection.map((r) => ({ shift: r.shift, sum: bottleneck.heatmap.chainCols.reduce((ss, c) => ss + (r.cells[c] ?? 0), 0) }));
    shifts.sort((a, b) => b.sum - a.sum);
    const top = shifts[0];
    if (top && total > 0 && top.sum / total >= 0.6) {
      return <li><span className="font-semibold">{top.shift}</span> carries {(top.sum / total * 100).toFixed(0)}% of all downtime — review staffing, supervision, and operator training on this shift.</li>;
    }
    return <li>Downtime is reasonably balanced across shifts. Maintain current shift discipline.</li>;
  })()}
                  {bottleneck.chain.constraint.lostMin > 0 && <li>Move the most experienced operator(s) onto <span className="font-semibold">{bottleneck.chain.constraint.station}</span> — this is where their skill makes the biggest plant-wide difference.</li>}
                </ul>
              </Card>
            </div>
          </div>}
        </>}
          </div>
        </div>
      </div>
    </div>;
}
function RatioRow({
  label,
  minutes,
  pct,
  color
}) {
  const clamped = Math.max(0, Math.min(100, pct));
  return <div>
      <div className="flex items-center justify-between gap-3 text-xs text-slate-700">
        <span className="font-medium truncate">{label}</span>
        <span className="tabular-nums text-slate-500 shrink-0">
          {minutesToHhmm(minutes)} · {pct.toFixed(1)}%
        </span>
      </div>
      <div
    className="mt-1 h-2 bg-slate-100 rounded"
    role="progressbar"
    aria-label={label}
    aria-valuenow={Math.round(clamped)}
    aria-valuemin={0}
    aria-valuemax={100}
  >
        <div
    className={`h-2 rounded ${color}`}
    style={{ width: `${clamped}%` }}
  />
      </div>
    </div>;
}
function ReportNav({
  view,
  onChange,
  counts
}) {
  const items = [
    {
      id: "production",
      label: "Production",
      sub: "rows \xB7 time \xB7 activity",
      count: String(counts.production)
    },
    {
      id: "breakdown",
      label: "Breakdown",
      sub: "downtime \xB7 equipment \xB7 reason",
      count: String(counts.breakdown)
    },
    {
      id: "idle",
      label: "Idle & Maintenance",
      sub: "EOD \xB7 maintenance \xB7 temp stop",
      count: minutesToHhmm(counts.idle)
    },
    {
      id: "bottleneck",
      label: "Bottleneck",
      sub: "lost time \xB7 top causes",
      count: minutesToHhmm(counts.bottleneck)
    }
  ];
  return <nav className="bg-white border border-slate-200 rounded-xl p-2 shadow-sm lg:sticky lg:top-4">
      <div className="px-2 py-1 text-[10px] uppercase tracking-wider text-slate-400 font-semibold">
        Reports
      </div>
      <ul className="space-y-1">
        {items.map((it) => {
    const active = it.id === view;
    return <li key={it.id}>
              <button
      type="button"
      onClick={() => onChange(it.id)}
      aria-current={active ? "page" : void 0}
      aria-pressed={active}
      className={`w-full text-left px-3 py-2 rounded-lg transition ${active ? "bg-indigo-50 border border-indigo-200" : "hover:bg-slate-50 border border-transparent"}`}
    >
                <div className="flex items-center justify-between gap-2">
                  <span className={`text-sm font-semibold ${active ? "text-indigo-700" : "text-slate-800"}`}>
                    {it.label}
                  </span>
                  <span className="text-[10px] tabular-nums text-slate-500 bg-slate-100 rounded px-1.5 py-0.5">
                    {it.count}
                  </span>
                </div>
                <div className="text-[11px] text-slate-500 mt-0.5">{it.sub}</div>
              </button>
            </li>;
  })}
      </ul>
    </nav>;
}
function SectionTabs({ active }) {
  const base = "px-3.5 py-1.5 text-sm font-semibold rounded-md transition";
  const inactive = "text-slate-600 hover:text-slate-900";
  const activeCls = "bg-white text-indigo-700 shadow-sm";
  return <div className="inline-flex items-center gap-1 bg-slate-100 border border-slate-200 rounded-lg p-1">
      <a
    href="/"
    className={`${base} ${active === "parser" ? activeCls : inactive}`}
  >
        📋 Parser
      </a>
      <a
    href="/reports"
    className={`${base} ${active === "reports" ? activeCls : inactive}`}
  >
        📊 Reports
      </a>
    </div>;
}
function KpiCard({
  label,
  value,
  sub,
  accent
}) {
  const accentClasses = accent === "emerald" ? { value: "text-emerald-600", border: "border-emerald-200 bg-emerald-50/40" } : accent === "sky" ? { value: "text-sky-600", border: "border-sky-200 bg-sky-50/40" } : accent === "rose" ? { value: "text-rose-600", border: "border-rose-200 bg-rose-50/40" } : accent === "amber" ? { value: "text-amber-600", border: "border-amber-200 bg-amber-50/40" } : accent === "purple" ? { value: "text-purple-600", border: "border-purple-200 bg-purple-50/40" } : { value: "", border: "border-slate-200 bg-white" };
  return <div className={`border rounded-xl p-3 shadow-sm ${accentClasses.border}`}>
      <div className="text-[11px] uppercase tracking-wider text-slate-500">{label}</div>
      <div className={`mt-1 text-2xl font-bold tracking-tight ${accentClasses.value}`}>{value}</div>
      {sub && <div className="text-[11px] text-slate-400">{sub}</div>}
    </div>;
}
function Heatmap({
  rowLabels,
  colLabels,
  data,
  max,
  color = "rose",
  format,
  cellMinWidth = 40
}) {
  const palette = {
    rose: ["bg-slate-50", "bg-rose-100", "bg-rose-200", "bg-rose-300", "bg-rose-400", "bg-rose-500", "bg-rose-600"],
    amber: ["bg-slate-50", "bg-amber-100", "bg-amber-200", "bg-amber-300", "bg-amber-400", "bg-amber-500", "bg-amber-600"],
    purple: ["bg-slate-50", "bg-purple-100", "bg-purple-200", "bg-purple-300", "bg-purple-400", "bg-purple-500", "bg-purple-600"]
  };
  const steps = palette[color] ?? palette.rose;
  const cls = (v) => {
    if (v <= 0 || max <= 0) return steps[0];
    const ratio = v / max;
    const idx = Math.min(steps.length - 1, Math.max(1, Math.ceil(ratio * (steps.length - 1))));
    return steps[idx];
  };
  return <div className="overflow-x-auto">
      <table className="text-[10px] border-separate border-spacing-[2px]">
        <thead>
          <tr>
            <th className="px-1.5 py-1" />
            {colLabels.map((c) => <th key={c} className="px-1.5 py-1 text-slate-500 font-medium text-center" style={{ minWidth: cellMinWidth }}>{c}</th>)}
          </tr>
        </thead>
        <tbody>
          {rowLabels.map((rl, ri) => <tr key={rl}>
              <th className="px-1.5 py-1 text-slate-500 font-medium text-right whitespace-nowrap">{rl}</th>
              {colLabels.map((_cl, ci) => {
    const v = data[ri]?.[ci] ?? 0;
    const isHot = v >= max * 0.5 && v > 0;
    return <td
      key={ci}
      className={`${cls(v)} rounded text-center align-middle tabular-nums px-1 py-1.5 ${isHot ? "text-white font-semibold" : "text-slate-700"}`}
      title={`${rl} \xB7 ${colLabels[ci]}: ${format(v)}`}
      style={{ minWidth: cellMinWidth }}
    >
                    {v > 0 ? format(v) : ""}
                  </td>;
  })}
            </tr>)}
        </tbody>
      </table>
    </div>;
}
function Card({ title, children, className = "" }) {
  return <div className={`bg-white border border-slate-200 rounded-xl p-4 shadow-sm ${className}`}>
      <div className="text-sm font-semibold text-slate-700 mb-2">{title}</div>
      {children}
    </div>;
}
function Empty() {
  return <div className="text-sm text-slate-400 py-6 text-center">No data in this range.</div>;
}
const DOWNTIME_LABELS = {
  breakdown: {
    event: "breakdown",
    events: "breakdowns",
    accent: "rose",
    emptyMsg: "No breakdowns recorded in this window \u2014 either operations were clean, or events weren't logged. Confirm with the shift supervisor.",
    stableMsg: "No critical patterns detected. Keep current preventive-maintenance cadence.",
    inspect: "This machine needs an urgent inspection.",
    preventive: "Schedule a preventive check.",
    longEvent: "Investigate spare-part availability or repair process.",
    shiftFactor: "operator training, supervision, ambient conditions, or load pattern",
    shiftAction: "Run a shift-handover review for {SHIFT} \u2014 the data suggests this shift carries most of the breakdown risk.",
    spikeFactors: "overload, feedstock, weather, operator change",
    missingReasonAction: "breakdowns logged without a reason \u2014 ask operators to always fill the Remarks field so root-cause analysis is possible."
  },
  maintenance: {
    event: "maintenance event",
    events: "maintenance events",
    accent: "purple",
    emptyMsg: "No maintenance logged in this window. Either machines ran clean or maintenance wasn't captured \u2014 confirm with the supervisor.",
    stableMsg: "Maintenance load is balanced. Keep current PM schedule.",
    inspect: "Heavy maintenance burden \u2014 review whether the current PM schedule is over-servicing or covering up a deeper issue.",
    preventive: "Frequent service visits \u2014 re-evaluate PM intervals or spares stock.",
    longEvent: "Long service jobs \u2014 review SOPs, technician availability, and whether jobs are batched efficiently.",
    shiftFactor: "PM scheduling, technician availability, or planned-vs-reactive mix",
    shiftAction: "Most maintenance is being done on {SHIFT} \u2014 consider re-balancing PM windows across shifts to reduce production impact.",
    spikeFactors: "planned shutdown, batched PMs, or reactive cascade",
    missingReasonAction: "maintenance entries logged without a remark \u2014 ask the team to specify the PM type (lubrication, inspection, repair) for trend analysis."
  },
  idle: {
    event: "idle event",
    events: "idle events",
    accent: "amber",
    emptyMsg: "No idle time logged in this window \u2014 either the machine ran continuously or non-productive time wasn't captured.",
    stableMsg: "Idle pattern looks normal. Continue current shift discipline.",
    inspect: "High idle accumulation \u2014 investigate feedstock supply, manpower planning, and break scheduling.",
    preventive: "Frequent short idle events \u2014 likely small interruptions (TBT, breaks, tool change). Review whether they can be batched.",
    longEvent: "Long idle stretches \u2014 check upstream supply, plant balancing, or unplanned waits.",
    shiftFactor: "TBT timing, dinner/tea breaks, feedstock supply, or supervision",
    shiftAction: "{SHIFT} carries most of the idle burden \u2014 review break scheduling and supervision for that shift.",
    spikeFactors: "feedstock shortage, weather, planned breaks, or absenteeism",
    missingReasonAction: "idle entries logged without a reason \u2014 ask operators to capture why the machine was idle (TBT / break / no feed / waiting) so improvements can target the real cause."
  }
};
function SmartDowntimeAnalysis({
  kind,
  totals,
  byEquipment,
  byReason,
  byShift,
  byDate
}) {
  const HIGH_FREQ_EVENTS = 5;
  const HIGH_DOWNTIME_HOURS = 4;
  const REPEAT_THRESHOLD = 3;
  const SHIFT_SKEW_PCT = 65;
  const SPIKE_MULTIPLIER = 2;
  const L = DOWNTIME_LABELS[kind];
  const alerts = [];
  for (const eq of byEquipment) {
    const hrs = eq.minutes / 60;
    if (eq.count >= HIGH_FREQ_EVENTS && hrs >= HIGH_DOWNTIME_HOURS) {
      alerts.push({
        level: "critical",
        title: `${eq.equipment} \u2014 high frequency AND high time impact`,
        detail: `${eq.count} ${L.events} totalling ${hrs.toFixed(1)} hrs. ${L.inspect}`
      });
    } else if (eq.count >= HIGH_FREQ_EVENTS) {
      alerts.push({
        level: "warning",
        title: `${eq.equipment} \u2014 frequent ${L.events}`,
        detail: `${eq.count} ${L.events} in this window (threshold: ${HIGH_FREQ_EVENTS}). ${L.preventive}`
      });
    } else if (hrs >= HIGH_DOWNTIME_HOURS) {
      alerts.push({
        level: "warning",
        title: `${eq.equipment} \u2014 long time per ${L.event}`,
        detail: `Total ${hrs.toFixed(1)} hrs across ${eq.count} ${L.events} (avg ${Math.round(eq.minutes / Math.max(1, eq.count))} min). ${L.longEvent}`
      });
    }
  }
  const repeats = byReason.filter(
    (r) => r.count >= REPEAT_THRESHOLD && r.reason !== "(no reason)"
  );
  for (const r of repeats.slice(0, 5)) {
    alerts.push({
      level: "warning",
      title: `Repeat issue: "${r.reason}"`,
      detail: `Recurred ${r.count} times (${minutesToHhmm(r.minutes)} total). Likely a root-cause problem \u2014 not a one-off.`
    });
  }
  if (byShift.length > 0 && totals.count > 0) {
    const sorted = [...byShift].sort((a, b) => b.count - a.count);
    const top = sorted[0];
    const topPct = top.count / totals.count * 100;
    if (topPct >= SHIFT_SKEW_PCT) {
      alerts.push({
        level: "info",
        title: `Shift skew: ${top.shift} accounts for ${topPct.toFixed(0)}% of ${L.events}`,
        detail: `${top.count} of ${totals.count} events are on ${top.shift}. Check shift-specific factors: ${L.shiftFactor}.`
      });
    }
  }
  if (byDate.length > 1) {
    const avg = totals.count / byDate.length;
    const spikes = byDate.filter((d) => d.count >= avg * SPIKE_MULTIPLIER && d.count >= 5);
    for (const s of spikes.slice(0, 3)) {
      alerts.push({
        level: "info",
        title: `Spike on ${s.entryDate}: ${s.count} ${L.events}`,
        detail: `Daily average is ${avg.toFixed(1)}. This day was ${(s.count / avg).toFixed(1)}\xD7 normal \u2014 review what happened (${L.spikeFactors}).`
      });
    }
  }
  const recommendations = [];
  const topEq = byEquipment[0];
  if (topEq) {
    recommendations.push(
      `Focus this week on ${topEq.equipment} \u2014 it accounts for ${minutesToHhmm(topEq.minutes)} across ${topEq.count} ${L.events}. Even a 25% reduction recovers ${minutesToHhmm(Math.round(topEq.minutes * 0.25))}.`
    );
  }
  if (repeats.length > 0) {
    recommendations.push(
      `${repeats.length} recurring reason${repeats.length > 1 ? "s" : ""} appeared 3+ times \u2014 assign each one a root-cause owner instead of fixing them ad-hoc.`
    );
  }
  if (byShift.length > 0 && totals.count > 0) {
    const sorted = [...byShift].sort((a, b) => b.count - a.count);
    const top = sorted[0];
    if (top.count / totals.count * 100 >= SHIFT_SKEW_PCT) {
      recommendations.push(L.shiftAction.replace("{SHIFT}", top.shift));
    }
  }
  const noReason = byReason.find((r) => r.reason === "(no reason)");
  if (noReason && noReason.count > 0) {
    recommendations.push(`${noReason.count} ${L.missingReasonAction}`);
  }
  if (totals.count === 0) {
    recommendations.push(L.emptyMsg);
  } else if (alerts.length === 0) {
    recommendations.push(L.stableMsg);
  }
  const levelStyle = (lvl) => {
    if (lvl === "critical") return { box: "bg-rose-50 border-rose-200 text-rose-900", dot: "bg-rose-600", chip: "bg-rose-600 text-white" };
    if (lvl === "warning") return { box: "bg-amber-50 border-amber-200 text-amber-900", dot: "bg-amber-500", chip: "bg-amber-500 text-white" };
    return { box: "bg-sky-50 border-sky-200 text-sky-900", dot: "bg-sky-500", chip: "bg-sky-500 text-white" };
  };
  const labelOf = (lvl) => lvl === "critical" ? "CRITICAL" : lvl === "warning" ? "WARNING" : "INFO";
  return <div className="mt-4">
      <SectionHeader
    accent={L.accent}
    title="Smart Analysis & Recommendations"
    subtitle="Rule-based insights from the data above. Use these to focus the next improvement cycle."
  />

      <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
        <Card title={`Critical patterns (${alerts.length})`}>
          {alerts.length > 0 ? <ul className="space-y-2">
              {alerts.map((a, i) => {
    const s = levelStyle(a.level);
    return <li key={i} className={`border rounded-lg p-2.5 ${s.box}`}>
                    <div className="flex items-start gap-2">
                      <span className={`inline-flex items-center justify-center text-[10px] font-bold px-1.5 py-0.5 rounded ${s.chip} shrink-0 mt-0.5`}>
                        {labelOf(a.level)}
                      </span>
                      <div className="min-w-0">
                        <div className="text-xs font-semibold">{a.title}</div>
                        <div className="text-xs mt-0.5 opacity-90">{a.detail}</div>
                      </div>
                    </div>
                  </li>;
  })}
            </ul> : <div className="text-sm text-slate-500 py-4 text-center">
              No critical patterns in this range. Operations look stable.
            </div>}
        </Card>

        <Card title="Recommendations">
          {recommendations.length > 0 ? <ul className="space-y-2">
              {recommendations.map((r, i) => <li key={i} className="flex items-start gap-2 text-sm text-slate-700">
                  <span className="inline-block w-1.5 h-1.5 rounded-full bg-emerald-500 mt-1.5 shrink-0" />
                  <span>{r}</span>
                </li>)}
            </ul> : <Empty />}
          <div className="mt-3 pt-3 border-t border-slate-100 text-[11px] text-slate-400 leading-relaxed">
            Thresholds: equipment flagged at ≥{HIGH_FREQ_EVENTS} events or ≥{HIGH_DOWNTIME_HOURS}h downtime · reasons flagged at ≥{REPEAT_THRESHOLD} repeats · shift skew at ≥{SHIFT_SKEW_PCT}% · daily spike at ≥{SPIKE_MULTIPLIER}× the window average.
          </div>
        </Card>
      </div>
    </div>;
}
function DowntimeSection({
  kind,
  title,
  subtitle,
  totalDenominatorMin,
  block
}) {
  const L = DOWNTIME_LABELS[kind];
  const totals = block?.totals ?? { count: 0, minutes: 0 };
  const byEquipment = block?.byEquipment ?? [];
  const byReason = block?.byReason ?? [];
  const byDate = block?.byDate ?? [];
  const byShift = block?.byShift ?? [];
  const rows = block?.rows ?? [];
  const pctOfTotal = totalDenominatorMin > 0 ? totals.minutes / totalDenominatorMin * 100 : 0;
  const avgPerEvent = totals.count > 0 ? Math.round(totals.minutes / totals.count) : 0;
  const worst = byEquipment[0];
  const barFill = kind === "idle" ? "#f59e0b" : "#a855f7";
  const shareBar = kind === "idle" ? "bg-amber-500" : "bg-purple-500";
  const shareBarLight = kind === "idle" ? "bg-amber-400" : "bg-purple-400";
  const dotColor = kind === "idle" ? "bg-amber-500" : "bg-purple-500";
  return <div className="mt-6">
      <SectionHeader accent={L.accent} title={title} subtitle={subtitle} />

      {
    /* KPI strip — events / total time / avg / worst section. */
  }
      <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
        <KpiCard
    label={`Total ${L.events.charAt(0).toUpperCase() + L.events.slice(1)}`}
    value={String(totals.count)}
    sub="events in range"
    accent={L.accent}
  />
        <KpiCard
    label="Total Time"
    value={minutesToHhmm(totals.minutes)}
    sub={`${pctOfTotal.toFixed(1)}% of total logged`}
    accent={L.accent}
  />
        <KpiCard
    label={`Avg per ${L.event}`}
    value={minutesToHhmm(avgPerEvent)}
    sub="across all sections"
  />
        <KpiCard
    label="Worst Section"
    value={worst?.equipment ?? "\u2014"}
    sub={worst ? `${worst.count} events \xB7 ${minutesToHhmm(worst.minutes)}` : `no ${L.events}`}
    accent={L.accent}
  />
      </div>

      {
    /* Trend + Top equipment side-by-side. */
  }
      <div className="mt-4 grid grid-cols-1 lg:grid-cols-2 gap-4">
        <Card title={`${L.events.charAt(0).toUpperCase() + L.events.slice(1)} per day (trend)`}>
          {byDate.length > 0 ? <div className="h-64">
              <ResponsiveContainer width="100%" height="100%">
                <BarChart data={byDate}>
                  <CartesianGrid strokeDasharray="3 3" />
                  <XAxis dataKey="entryDate" tick={{ fontSize: 11 }} />
                  <YAxis tick={{ fontSize: 11 }} allowDecimals={false} />
                  <Tooltip
    formatter={(v, _n, p) => {
      const m = p?.payload?.minutes ?? 0;
      return [`${v} events \xB7 ${minutesToHhmm(m)}`, L.events];
    }}
  />
                  <Bar dataKey="count" fill={barFill} name="Events" />
                </BarChart>
              </ResponsiveContainer>
            </div> : <Empty />}
        </Card>

        <Card title={`Top sections by ${kind === "idle" ? "idle time" : "maintenance time"}`}>
          {byEquipment.length > 0 ? <div className="h-64">
              <ResponsiveContainer width="100%" height="100%">
                <BarChart
    data={byEquipment.slice(0, 5).map((b) => ({
      equipment: b.equipment,
      hours: +(b.minutes / 60).toFixed(2),
      count: b.count
    }))}
    layout="vertical"
  >
                  <CartesianGrid strokeDasharray="3 3" />
                  <XAxis type="number" tick={{ fontSize: 11 }} unit="h" />
                  <YAxis type="category" dataKey="equipment" tick={{ fontSize: 11 }} width={80} />
                  <Tooltip
    formatter={(v, _n, p) => {
      const c = p?.payload?.count ?? 0;
      return [`${v} h \xB7 ${c} events`, "Time"];
    }}
  />
                  <Bar dataKey="hours" fill={barFill} name="Hours" />
                </BarChart>
              </ResponsiveContainer>
            </div> : <Empty />}
        </Card>
      </div>

      {
    /* By Section + By Reason tables. */
  }
      <div className="mt-4 grid grid-cols-1 lg:grid-cols-2 gap-4">
        <Card title="By Section (frequency, total time, avg)">
          {byEquipment.length > 0 ? <div className="overflow-x-auto">
              <table className="w-full text-xs">
                <thead className="bg-slate-50 text-slate-600 uppercase text-[10px]">
                  <tr>
                    <th className="text-left px-2 py-1.5">Section / Equipment</th>
                    <th className="text-right px-2 py-1.5">Events</th>
                    <th className="text-right px-2 py-1.5">Total Time</th>
                    <th className="text-left px-2 py-1.5 w-32">Share</th>
                    <th className="text-right px-2 py-1.5">Avg</th>
                  </tr>
                </thead>
                <tbody>
                  {byEquipment.map((b) => {
    const share = totals.minutes > 0 ? b.minutes / totals.minutes * 100 : 0;
    const avg = b.count > 0 ? Math.round(b.minutes / b.count) : 0;
    return <tr key={b.equipment} className="border-t border-slate-100">
                        <td className="px-2 py-1.5 font-medium">{b.equipment}</td>
                        <td className="px-2 py-1.5 text-right tabular-nums">{b.count}</td>
                        <td className="px-2 py-1.5 text-right tabular-nums">{minutesToHhmm(b.minutes)}</td>
                        <td className="px-2 py-1.5">
                          <div className="flex items-center gap-2">
                            <div className="flex-1 bg-slate-100 rounded h-1.5 overflow-hidden">
                              <div className={`${shareBar} h-full`} style={{ width: `${share}%` }} />
                            </div>
                            <span className="text-[10px] text-slate-500 tabular-nums w-10 text-right">{share.toFixed(1)}%</span>
                          </div>
                        </td>
                        <td className="px-2 py-1.5 text-right tabular-nums">{minutesToHhmm(avg)}</td>
                      </tr>;
  })}
                </tbody>
              </table>
            </div> : <Empty />}
        </Card>

        <Card title={`By Reason (top ${kind === "idle" ? "idle causes" : "maintenance types"})`}>
          {byReason.length > 0 ? <div className="overflow-x-auto">
              <table className="w-full text-xs">
                <thead className="bg-slate-50 text-slate-600 uppercase text-[10px]">
                  <tr>
                    <th className="text-left px-2 py-1.5">Reason</th>
                    <th className="text-right px-2 py-1.5">Events</th>
                    <th className="text-right px-2 py-1.5">Total Time</th>
                    <th className="text-left px-2 py-1.5 w-24">Share</th>
                  </tr>
                </thead>
                <tbody>
                  {byReason.slice(0, 15).map((b) => {
    const share = totals.minutes > 0 ? b.minutes / totals.minutes * 100 : 0;
    const isRepeat = b.count >= 3;
    return <tr key={b.reason} className="border-t border-slate-100">
                        <td className="px-2 py-1.5">
                          {isRepeat && <span className={`inline-block w-2 h-2 rounded-full ${dotColor} mr-1.5`} title="Repeat issue (3+ events)" />}
                          <span className={isRepeat ? "font-medium" : ""}>{b.reason}</span>
                        </td>
                        <td className="px-2 py-1.5 text-right tabular-nums">{b.count}</td>
                        <td className="px-2 py-1.5 text-right tabular-nums">{minutesToHhmm(b.minutes)}</td>
                        <td className="px-2 py-1.5">
                          <div className="flex items-center gap-2">
                            <div className="flex-1 bg-slate-100 rounded h-1.5 overflow-hidden">
                              <div className={`${shareBarLight} h-full`} style={{ width: `${share}%` }} />
                            </div>
                            <span className="text-[10px] text-slate-500 tabular-nums w-10 text-right">{share.toFixed(1)}%</span>
                          </div>
                        </td>
                      </tr>;
  })}
                </tbody>
              </table>
              {byReason.length > 15 && <div className="mt-2 text-[11px] text-slate-400">Showing top 15 of {byReason.length} reasons.</div>}
            </div> : <Empty />}
        </Card>
      </div>

      {
    /* Recent events detail — first 50 rows so the user can sanity-check
       what's actually being aggregated (and spot dirty data). */
  }
      {rows.length > 0 && <Card className="mt-4" title={`Recent ${L.events} (${Math.min(50, rows.length)} of ${rows.length})`}>
          <div className="overflow-x-auto">
            <table className="w-full text-xs">
              <thead className="bg-slate-50 text-slate-600 uppercase text-[10px]">
                <tr>
                  <th className="text-left px-2 py-1.5">Date</th>
                  <th className="text-left px-2 py-1.5">Start</th>
                  <th className="text-left px-2 py-1.5">Stop</th>
                  <th className="text-left px-2 py-1.5">Section</th>
                  <th className="text-left px-2 py-1.5">Shift</th>
                  <th className="text-left px-2 py-1.5">Reason / Remarks</th>
                  <th className="text-right px-2 py-1.5">Duration</th>
                </tr>
              </thead>
              <tbody>
                {rows.slice(0, 50).map((b) => <tr key={b.id} className="border-t border-slate-100">
                    <td className="px-2 py-1.5">{b.dateDisplay}</td>
                    <td className="px-2 py-1.5">{b.startTime}</td>
                    <td className="px-2 py-1.5">{b.stopTime}</td>
                    <td className="px-2 py-1.5 font-medium">{b.equipment}</td>
                    <td className="px-2 py-1.5">{b.shift}</td>
                    <td className="px-2 py-1.5">{b.remarks || <span className="text-slate-400">—</span>}</td>
                    <td className="px-2 py-1.5 text-right tabular-nums">{minutesToHhmm(b.durationMinutes)}</td>
                  </tr>)}
              </tbody>
            </table>
            {rows.length > 50 && <div className="mt-2 text-[11px] text-slate-400">Showing 50 most-recent events. Full list returned by server: {rows.length}.</div>}
          </div>
        </Card>}

      {
    /* Rule-based smart analysis with kind-aware wording. */
  }
      <SmartDowntimeAnalysis
    kind={kind}
    totals={totals}
    byEquipment={byEquipment}
    byReason={byReason}
    byShift={byShift}
    byDate={byDate}
  />
    </div>;
}
function PerformanceSnapshot({
  fromDisplay,
  toDisplay,
  totalMin,
  runingMin,
  maintMin,
  idleEodMin,
  runingPct,
  maintPct,
  idleEodPct
}) {
  return <section
    aria-label="Performance snapshot"
    className="mb-5 rounded-xl border border-slate-200 bg-gradient-to-br from-white to-slate-50 shadow-sm overflow-hidden"
  >
      <header className="flex items-end justify-between gap-3 px-4 py-2.5 border-b border-slate-200 bg-white/60">
        <div>
          <div className="text-[10px] uppercase tracking-wider text-slate-400 font-semibold">
            Performance Snapshot
          </div>
          <div className="text-sm font-semibold text-slate-700">
            {fromDisplay} <span className="text-slate-400">→</span> {toDisplay}
          </div>
        </div>
        <div className="text-[11px] text-slate-500 tabular-nums text-right">
          {totalMin > 0 ? `${minutesToHhmm(totalMin)} logged` : "no data in range"}
        </div>
      </header>
      <div className="grid grid-cols-1 sm:grid-cols-3 divide-y sm:divide-y-0 sm:divide-x divide-slate-200">
        <SnapshotTile
    label="Running"
    pct={runingPct}
    minutes={runingMin}
    accent="emerald"
    totalMin={totalMin}
  />
        <SnapshotTile
    label="Breakdown"
    pct={maintPct}
    minutes={maintMin}
    accent="purple"
    totalMin={totalMin}
  />
        <SnapshotTile
    label="Idle (EOD)"
    pct={idleEodPct}
    minutes={idleEodMin}
    accent="amber"
    totalMin={totalMin}
  />
      </div>
    </section>;
}
function SnapshotTile({
  label,
  pct,
  minutes,
  accent,
  totalMin
}) {
  const accentMap = {
    emerald: { text: "text-emerald-600", bar: "bg-emerald-500" },
    purple: { text: "text-purple-600", bar: "bg-purple-500" },
    amber: { text: "text-amber-600", bar: "bg-amber-500" }
  };
  const a = accentMap[accent];
  const clamped = Math.max(0, Math.min(100, pct));
  return <div className="px-4 py-3.5">
      <div className="text-[11px] uppercase tracking-wider text-slate-500 font-semibold">
        {label}
      </div>
      <div className="mt-1 flex items-baseline gap-2">
        <div className={`text-3xl font-bold tabular-nums tracking-tight ${a.text}`}>
          {totalMin > 0 ? `${pct.toFixed(1)}%` : "\u2014"}
        </div>
        <div className="text-xs text-slate-500 tabular-nums">
          {minutesToHhmm(minutes)}
        </div>
      </div>
      <div
    className="mt-2 h-1.5 bg-slate-100 rounded"
    role="progressbar"
    aria-label={`${label} percent`}
    aria-valuenow={Math.round(clamped)}
    aria-valuemin={0}
    aria-valuemax={100}
  >
        <div
    className={`h-1.5 rounded ${a.bar}`}
    style={{ width: `${clamped}%` }}
  />
      </div>
    </div>;
}
function SectionHeader({
  accent,
  title,
  subtitle,
  noMargin
}) {
  const accentMap = {
    indigo: "bg-indigo-500",
    rose: "bg-rose-500",
    amber: "bg-amber-500",
    purple: "bg-purple-500"
  };
  return <div className={`flex items-stretch gap-3 ${noMargin ? "" : "mb-3"}`}>
      <div className={`w-1 rounded-full ${accentMap[accent]}`} aria-hidden="true" />
      <div>
        <h2 className="text-xl font-bold tracking-tight text-slate-900">{title}</h2>
        <p className="text-xs text-slate-500 mt-0.5 max-w-prose">{subtitle}</p>
      </div>
    </div>;
}
function exportBreakdownCsv(rows, from, to) {
  if (!rows.length) {
    alert("No breakdown rows in the selected range.");
    return;
  }
  const header = ["Date", "Start", "Stop", "Equipment", "Shift", "Reason", "Minutes"];
  const csv = [header.join(",")].concat(
    rows.map((r) => [
      r.dateDisplay,
      r.startTime,
      r.stopTime,
      r.equipment,
      r.shift,
      `"${(r.remarks || "").replace(/"/g, '""')}"`,
      String(r.durationMinutes)
    ].join(","))
  ).join("\n");
  const blob = new Blob([csv], { type: "text/csv;charset=utf-8" });
  const url = URL.createObjectURL(blob);
  const a = document.createElement("a");
  a.href = url;
  a.download = `breakdowns_${from}_to_${to}.csv`;
  document.body.appendChild(a);
  a.click();
  document.body.removeChild(a);
  URL.revokeObjectURL(url);
}
function BreakdownTable({ head, rows }) {
  return <table className="w-full text-sm">
      <thead className="text-[11px] uppercase text-slate-500">
        <tr>
          {head.map((h, i) => <th key={h} className={`py-1.5 ${i === 0 ? "text-left" : "text-right"}`}>{h}</th>)}
        </tr>
      </thead>
      <tbody>
        {rows.map((r) => <tr key={r[0]} className="border-t border-slate-100">
            {r.map((c, i) => <td key={i} className={`py-1.5 ${i === 0 ? "text-left" : "text-right"}`}>{c}</td>)}
          </tr>)}
      </tbody>
    </table>;
}
export {
  SectionTabs,
  Reports as default
};
