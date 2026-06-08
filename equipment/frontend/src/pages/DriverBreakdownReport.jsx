import { useCallback, useEffect, useMemo, useState } from "react";
function todayIso() {
  const d = /* @__PURE__ */ new Date();
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`;
}
function startOfMonthIso() {
  const d = /* @__PURE__ */ new Date();
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-01`;
}
function daysAgoIso(n) {
  const d = /* @__PURE__ */ new Date();
  d.setDate(d.getDate() - n);
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`;
}
function startOfLastMonthIso() {
  const d = /* @__PURE__ */ new Date();
  d.setMonth(d.getMonth() - 1);
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-01`;
}
function endOfLastMonthIso() {
  const d = /* @__PURE__ */ new Date();
  d.setDate(0);
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`;
}
function fmtNum(n, dp = 2) {
  if (n === null || n === void 0 || !Number.isFinite(n)) return "\u2014";
  return n.toLocaleString(void 0, { minimumFractionDigits: dp, maximumFractionDigits: dp });
}
function fmtMins(m) {
  if (!m) return "0 min";
  const h = Math.floor(m / 60);
  const min = m % 60;
  return h > 0 ? `${h}h ${min}m` : `${min}m`;
}
function fmtDateShort(iso) {
  if (!iso) return "\u2014";
  const [y, m, d] = iso.split("-").map(Number);
  if (!y || !m || !d) return iso;
  const months = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"];
  return `${String(d).padStart(2, "0")} ${months[m - 1]} ${y}`;
}
function csvEscape(v) {
  if (v === null || v === void 0) return "";
  let s = String(v);
  if (s.length > 0 && /^[=+\-@\t\r]/.test(s)) s = `'${s}`;
  return /[",\n]/.test(s) ? `"${s.replace(/"/g, '""')}"` : s;
}
function contributionColor(score, maxScore) {
  if (maxScore <= 0 || score <= 0) return "text-slate-500";
  const pct = score / maxScore;
  if (pct >= 0.7) return "text-red-600";
  if (pct >= 0.4) return "text-amber-600";
  return "text-emerald-600";
}
function contributionBg(score, maxScore) {
  if (maxScore <= 0 || score <= 0) return "bg-slate-50";
  const pct = score / maxScore;
  if (pct >= 0.7) return "bg-red-50 border-red-200";
  if (pct >= 0.4) return "bg-amber-50 border-amber-200";
  return "bg-emerald-50 border-emerald-200";
}
export default function DriverBreakdownReport() {
  const [from, setFrom] = useState(startOfMonthIso());
  const [to, setTo] = useState(todayIso());
  const [shift, setShift] = useState("All");
  const [data, setData] = useState(null);
  const [loading, setLoading] = useState(false);
  const [err, setErr] = useState(null);
  useEffect(() => {
    let alive = true;
    const ctl = new AbortController();
    setLoading(true);
    setErr(null);
    const qs = new URLSearchParams({ from, to });
    if (shift && shift !== "All") qs.set("shift", shift);
    fetch(`/api/reports/driver-breakdown?${qs}`, { signal: ctl.signal }).then(async (r) => {
      const j = await r.json();
      if (!alive) return;
      if (!r.ok || !j?.ok) {
        setErr(j?.error || `HTTP ${r.status}`);
        setData(null);
      } else setData(j);
    }).catch((e) => {
      if (!alive || e.name === "AbortError") return;
      setErr(String(e));
      setData(null);
    }).finally(() => {
      if (alive) setLoading(false);
    });
    return () => {
      ctl.abort();
      alive = false;
    };
  }, [from, to, shift]);
  const bdMap = useMemo(() => {
    const m = /* @__PURE__ */ new Map();
    for (const r of data?.breakdownsByEquipment ?? []) {
      m.set(r.equipment, { count: r.count, minutes: r.minutes });
    }
    return m;
  }, [data]);
  const drivers = useMemo(() => {
    const grouped = /* @__PURE__ */ new Map();
    for (const row of data?.byOperatorEquipment ?? []) {
      if (!grouped.has(row.operator)) grouped.set(row.operator, []);
      grouped.get(row.operator).push(row);
    }
    const result = [];
    grouped.forEach((rows, operator) => {
      const vehicleDeltas = rows.map((r) => ({
        ...r,
        hmrDelta: r.hmrFirst != null && r.hmrLast != null && r.hmrLast > r.hmrFirst ? r.hmrLast - r.hmrFirst : null
      }));
      const driverTotalHrs = vehicleDeltas.reduce((s, v) => s + (v.hmrDelta ?? 0), 0);
      const driverTotalLitres = vehicleDeltas.reduce((s, v) => s + v.totalLitres, 0);
      const vehicles = vehicleDeltas.map((v) => {
        const runningPct = v.hmrDelta != null && driverTotalHrs > 0 ? v.hmrDelta / driverTotalHrs * 100 : null;
        const bdInfo = bdMap.get(v.equipment);
        const vehicleBreakdowns = bdInfo?.count ?? 0;
        const vehicleBreakdownMinutes = bdInfo?.minutes ?? 0;
        const contribution = runningPct != null ? vehicleBreakdowns * (runningPct / 100) : null;
        return {
          equipment: v.equipment,
          operatorHmrDelta: v.hmrDelta,
          runningPct,
          vehicleBreakdowns,
          vehicleBreakdownMinutes,
          contribution,
          issues: v.issues,
          lastSeen: v.lastSeen
        };
      });
      const driverScore = vehicles.reduce((s, v) => s + (v.contribution ?? 0), 0);
      const vehiclesWithBreakdowns = vehicles.filter((v) => v.vehicleBreakdowns > 0).length;
      result.push({ operator, vehicles, driverScore, driverTotalHrs, driverTotalLitres, vehiclesWithBreakdowns });
    });
    return result.sort((a, b) => b.driverScore - a.driverScore);
  }, [data, bdMap]);
  const maxScore = useMemo(() => Math.max(...drivers.map((d) => d.driverScore), 0), [drivers]);
  const totalBreakdowns = useMemo(() => (data?.breakdownsByEquipment ?? []).reduce((s, r) => s + r.count, 0), [data]);
  const totalBdMinutes = useMemo(() => (data?.breakdownsByEquipment ?? []).reduce((s, r) => s + r.minutes, 0), [data]);
  const distinctDrivers = drivers.length;
  const exportCSV = useCallback(() => {
    if (!drivers.length) return;
    const lines = [
      "Driver,Vehicle,Op HMR Hrs,Driver Total Hrs,Running %,Vehicle Breakdowns,Breakdown Downtime,Contribution Score"
    ];
    for (const d of drivers) {
      for (const v of d.vehicles) {
        lines.push([
          csvEscape(d.operator),
          csvEscape(v.equipment),
          v.operatorHmrDelta != null ? v.operatorHmrDelta.toFixed(1) : "",
          d.driverTotalHrs.toFixed(1),
          v.runningPct != null ? v.runningPct.toFixed(2) : "",
          v.vehicleBreakdowns,
          v.vehicleBreakdownMinutes,
          v.contribution != null ? v.contribution.toFixed(4) : ""
        ].join(","));
      }
      lines.push([
        csvEscape(d.operator),
        "** TOTAL **",
        d.driverTotalHrs.toFixed(1),
        "",
        "",
        "",
        "",
        d.driverScore.toFixed(4)
      ].join(","));
    }
    const csv = lines.join("\n");
    const blob = new Blob([csv], { type: "text/csv;charset=utf-8;" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = `driver-breakdown-report_${from}_to_${to}.csv`;
    a.click();
    URL.revokeObjectURL(url);
  }, [drivers, from, to]);
  return <div className="min-h-screen bg-slate-50 text-slate-900 p-6">
      <div className="mx-auto max-w-6xl space-y-5">

        {
    /* Header */
  }
        <div className="flex items-start justify-between gap-3 flex-wrap">
          <div>
            <div className="flex items-center gap-3 mb-1 flex-wrap">
              <a href="/equipment-log/reports" className="text-sm text-indigo-600 hover:underline">
                ← Reports
              </a>
            </div>
            <div className="text-xs uppercase tracking-widest text-slate-500">SIVPL-AMNS · Equipment Log</div>
            <h1 className="text-2xl font-bold">Driver Breakdown Contribution</h1>
            <p className="text-sm text-slate-500 mt-0.5">
              How many breakdowns each driver is proportionally responsible for, weighted by their running hours per vehicle.
            </p>
          </div>
          <button
    onClick={exportCSV}
    disabled={loading || !drivers.length}
    className="px-4 py-2 bg-rose-600 text-white rounded-md text-sm font-medium hover:bg-rose-700 disabled:opacity-50 disabled:cursor-not-allowed"
  >
            Export CSV
          </button>
        </div>

        {
    /* Filters */
  }
        <div className="bg-white rounded-lg border border-slate-200 p-3 flex flex-wrap items-end gap-3">
          <div>
            <label className="block text-xs font-medium text-slate-500 mb-1">From</label>
            <input
    type="date"
    value={from}
    onChange={(e) => setFrom(e.target.value)}
    className="px-2 py-1 border border-slate-300 rounded text-sm"
  />
          </div>
          <div>
            <label className="block text-xs font-medium text-slate-500 mb-1">To</label>
            <input
    type="date"
    value={to}
    onChange={(e) => setTo(e.target.value)}
    className="px-2 py-1 border border-slate-300 rounded text-sm"
  />
          </div>
          <div>
            <label className="block text-xs font-medium text-slate-500 mb-1">Shift (HMR data)</label>
            <select
    value={shift}
    onChange={(e) => setShift(e.target.value)}
    className="px-2 py-1.5 border border-slate-300 rounded text-sm"
  >
              <option>All</option>
              <option>Day / Shift A</option>
              <option>Night / Shift B</option>
            </select>
          </div>
          <div className="flex flex-wrap gap-1.5">
            {[
    { label: "Today", fn: () => {
      setFrom(todayIso());
      setTo(todayIso());
    } },
    { label: "Last 7d", fn: () => {
      setFrom(daysAgoIso(6));
      setTo(todayIso());
    } },
    { label: "Last 30d", fn: () => {
      setFrom(daysAgoIso(29));
      setTo(todayIso());
    } },
    { label: "This Month", fn: () => {
      setFrom(startOfMonthIso());
      setTo(todayIso());
    } },
    { label: "Last Month", fn: () => {
      setFrom(startOfLastMonthIso());
      setTo(endOfLastMonthIso());
    } }
  ].map(({ label, fn }) => <button
    key={label}
    onClick={fn}
    className="px-3 py-1 text-xs border border-slate-200 rounded-full bg-white hover:bg-slate-50"
  >
                {label}
              </button>)}
          </div>
        </div>

        {
    /* Formula explanation */
  }
        <div className="bg-indigo-50 border border-indigo-200 rounded-lg px-4 py-3 text-sm text-indigo-800">
          <span className="font-semibold">Formula: </span>
          Running % = Driver hrs on vehicle ÷ Driver total hrs × 100 &nbsp;·&nbsp;
          Contribution = Vehicle breakdowns × Running % &nbsp;·&nbsp;
          Driver Score = Σ(Contributions across all vehicles)
        </div>

        {
    /* KPI strip */
  }
        {data && <div className="bg-white rounded-lg border border-slate-200 grid grid-cols-2 sm:grid-cols-4 divide-x divide-slate-100">
            <KpiTile label="Drivers" value={String(distinctDrivers)} sub="with HMR records" tone="indigo" />
            <KpiTile label="Total Breakdowns" value={String(totalBreakdowns)} sub="Maintenance events in range" tone="rose" />
            <KpiTile label="Total Downtime" value={fmtMins(totalBdMinutes)} sub="breakdown duration" tone="amber" />
            <KpiTile
    label="Top Contributor"
    value={drivers[0]?.operator ?? "\u2014"}
    sub={drivers[0] ? `Score: ${fmtNum(drivers[0].driverScore, 2)}` : "no data"}
    tone="slate"
  />
          </div>}

        {
    /* Breakdown by vehicle panel */
  }
        {data && data.breakdownsByEquipment.length > 0 && <div className="bg-white rounded-lg border border-slate-200 p-4">
            <div className="text-xs font-semibold uppercase tracking-wider text-slate-500 mb-3">
              Vehicle Breakdown Totals (source: Trip Log · Maintenance entries)
            </div>
            <div className="flex flex-wrap gap-2">
              {data.breakdownsByEquipment.map((r) => <div
    key={r.equipment}
    className="flex items-center gap-2 px-3 py-1.5 bg-rose-50 border border-rose-200 rounded-full text-sm"
  >
                  <span className="font-medium text-rose-800">{r.equipment}</span>
                  <span className="text-rose-600 font-bold">{r.count} BD</span>
                  <span className="text-rose-400 text-xs">{fmtMins(r.minutes)}</span>
                </div>)}
            </div>
          </div>}

        {
    /* Error / loading */
  }
        {err && <div className="bg-rose-50 border border-rose-200 text-rose-700 text-sm rounded p-3">
            Error: {err}
          </div>}
        {loading && !data && <div className="text-sm text-slate-500 p-4">Loading…</div>}

        {!loading && drivers.length === 0 && !err && <div className="bg-white rounded-lg border border-dashed border-slate-300 p-10 text-center">
            <div className="text-sm text-slate-500">No driver HMR data in this range.</div>
            <div className="text-xs text-slate-400 mt-1">
              Push diesel issue data from the Diesel Tracker to populate this report.
            </div>
          </div>}

        {
    /* Driver cards */
  }
        {drivers.map((drv) => <DriverCard key={drv.operator} drv={drv} maxScore={maxScore} />)}
      </div>
    </div>;
}
function DriverCard({ drv, maxScore }) {
  const scoreColor = contributionColor(drv.driverScore, maxScore);
  const scoreBg = contributionBg(drv.driverScore, maxScore);
  const pct = maxScore > 0 ? drv.driverScore / maxScore * 100 : 0;
  return <div className={`rounded-lg border overflow-hidden ${scoreBg}`}>
      {
    /* Card header */
  }
      <div className="px-4 py-3 flex flex-wrap items-center justify-between gap-3 border-b border-current/10">
        <div>
          <span className="text-base font-bold text-slate-800">{drv.operator}</span>
          <span className="ml-3 text-xs text-slate-500">
            {drv.vehicles.length} vehicle(s) · {fmtNum(drv.driverTotalHrs, 1)} total HMR hrs
            {drv.vehiclesWithBreakdowns > 0 && ` \xB7 ${drv.vehiclesWithBreakdowns} with breakdowns`}
          </span>
        </div>
        <div className="flex items-center gap-5">
          {
    /* Score progress bar */
  }
          <div className="hidden sm:block w-32">
            <div className="h-2 bg-white/60 rounded-full overflow-hidden border border-slate-200">
              <div
    className={`h-full rounded-full ${pct >= 70 ? "bg-red-500" : pct >= 40 ? "bg-amber-500" : "bg-emerald-500"}`}
    style={{ width: `${Math.min(pct, 100)}%` }}
  />
            </div>
          </div>
          <div className="text-right">
            <div className="text-[10px] uppercase tracking-wider text-slate-500">Breakdown Score</div>
            <div className={`text-2xl font-bold tabular-nums ${scoreColor}`}>
              {fmtNum(drv.driverScore, 2)}
            </div>
            <div className="text-[10px] text-slate-400">weighted breakdowns</div>
          </div>
        </div>
      </div>

      {
    /* Per-vehicle table */
  }
      <div className="overflow-x-auto">
        <table className="w-full text-sm">
          <thead className="bg-white/50 text-xs text-slate-500 uppercase tracking-wider border-b border-slate-100">
            <tr>
              <th className="text-left px-4 py-2">Vehicle</th>
              <th className="text-right px-4 py-2">Driver HMR Hrs</th>
              <th className="text-right px-4 py-2">Running %</th>
              <th className="text-right px-4 py-2">Vehicle BDs</th>
              <th className="text-right px-4 py-2">BD Downtime</th>
              <th className="text-right px-4 py-2">Contribution</th>
              <th className="text-right px-4 py-2">Last Seen</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-slate-50/80">
            {drv.vehicles.map((v) => {
    const highContrib = v.contribution != null && maxScore > 0 && v.contribution / maxScore >= 0.3;
    return <tr key={v.equipment} className="hover:bg-white/40 transition-colors">
                  <td className="px-4 py-2 font-medium text-slate-800">{v.equipment}</td>
                  <td className="px-4 py-2 text-right tabular-nums font-semibold text-slate-700">
                    {v.operatorHmrDelta != null ? `${fmtNum(v.operatorHmrDelta, 1)} hr` : "\u2014"}
                  </td>
                  <td className="px-4 py-2 text-right tabular-nums">
                    {v.runningPct != null ? <span className="font-semibold text-indigo-700">{fmtNum(v.runningPct, 2)}%</span> : "\u2014"}
                  </td>
                  <td className="px-4 py-2 text-right tabular-nums">
                    {v.vehicleBreakdowns > 0 ? <span className="font-bold text-rose-700">{v.vehicleBreakdowns}</span> : <span className="text-slate-400">0</span>}
                  </td>
                  <td className="px-4 py-2 text-right text-xs text-slate-500">
                    {v.vehicleBreakdownMinutes > 0 ? fmtMins(v.vehicleBreakdownMinutes) : "\u2014"}
                  </td>
                  <td className="px-4 py-2 text-right tabular-nums">
                    {v.contribution != null ? <span className={`font-bold ${highContrib ? "text-red-600" : "text-amber-600"}`}>
                        {fmtNum(v.contribution, 3)}
                      </span> : <span className="text-slate-400">—</span>}
                  </td>
                  <td className="px-4 py-2 text-right text-xs text-slate-400">
                    {v.lastSeen ? v.lastSeen : "\u2014"}
                  </td>
                </tr>;
  })}
          </tbody>
          <tfoot className="border-t-2 border-slate-200 bg-white/60 font-bold">
            <tr>
              <td className="px-4 py-2 text-slate-700">{drv.operator} — Total</td>
              <td className="px-4 py-2 text-right tabular-nums text-slate-700">
                {fmtNum(drv.driverTotalHrs, 1)} hr
              </td>
              <td className="px-4 py-2 text-right text-slate-500">100%</td>
              <td className="px-4 py-2 text-right text-slate-500">
                {drv.vehicles.reduce((s, v) => s + v.vehicleBreakdowns, 0)} BDs
              </td>
              <td className="px-4 py-2" />
              <td className={`px-4 py-2 text-right tabular-nums text-lg ${scoreColor}`}>
                {fmtNum(drv.driverScore, 3)}
              </td>
              <td className="px-4 py-2" />
            </tr>
          </tfoot>
        </table>
      </div>
    </div>;
}
function KpiTile({ label, value, sub, tone }) {
  const accent = { indigo: "text-indigo-600", rose: "text-rose-600", amber: "text-amber-600", slate: "text-slate-700" }[tone];
  return <div className="p-4">
      <div className="text-[11px] font-semibold uppercase tracking-wider text-slate-500">{label}</div>
      <div className={`text-2xl font-bold tabular-nums mt-1 ${accent} truncate`}>{value}</div>
      <div className="text-xs text-slate-400 mt-0.5">{sub}</div>
    </div>;
}
