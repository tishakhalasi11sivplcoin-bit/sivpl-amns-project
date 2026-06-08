import { useEffect, useMemo, useState } from "react";
import { Link } from "react-router-dom";
import { dispatchLogApi } from "../../api/client";
import { todayDateIso, startOfMonthIso, minutesToHhmm, csvEscape, downloadCsv, efficiencyColor } from "./utils";
const VIEWS = [
  { key: "summary", label: "Summary", color: "bg-purple-600" },
  { key: "area", label: "Area-wise", color: "bg-indigo-600" },
  { key: "vehicle", label: "Vehicle-wise", color: "bg-emerald-600" },
  { key: "driver", label: "Driver-wise", color: "bg-rose-600" },
  { key: "destination-summary", label: "Destination Summary", color: "bg-indigo-600" },
  { key: "driver-rating", label: "Driver Rating", color: "bg-emerald-600" }
];
function DispatchReports() {
  const [from, setFrom] = useState(startOfMonthIso());
  const [to, setTo] = useState(todayDateIso());
  const [shift, setShift] = useState("");
  const [summary, setSummary] = useState(null);
  const [rows, setRows] = useState([]);
  const [loading, setLoading] = useState(false);
  const [view, setView] = useState("summary");
  const [err, setErr] = useState("");
  useEffect(() => {
    setLoading(true);
    setErr("");
    const params = { from, to, ...shift ? { shift } : {} };
    Promise.all([
      dispatchLogApi.summary(params),
      dispatchLogApi.list({ ...params, limit: 1e4 })
    ]).then(([s, r]) => {
      setSummary(s);
      setRows(r);
    }).catch((e) => setErr(e?.response?.data?.error || e.message)).finally(() => setLoading(false));
  }, [from, to, shift]);
  const kpis = useMemo(() => {
    const t = summary?.totals;
    return {
      totalTrips: t?.totalTrips ?? 0,
      avgTat: minutesToHhmm(t?.avgTatMin != null ? Math.round(Number(t.avgTatMin)) : null) || "\u2014",
      // Keep 1-decimal precision so the % matches the original artifact's
      // display (e.g. "33.3%" instead of being rounded to "33%").
      eodPct: t && t.totalTrips ? (Number(t.eodRows) / Number(t.totalTrips) * 100).toFixed(1) : "0.0",
      areasCovered: (summary?.byArea ?? []).filter((a) => a.destination).length
    };
  }, [summary]);
  return <div className="max-w-7xl mx-auto">
      <header className="flex items-center justify-between mb-4">
        <div>
          <h1 className="text-2xl font-bold text-slate-900">Dispatch Reports</h1>
          <p className="text-sm text-slate-500">All views drawn from MySQL · {rows.length} rows in range</p>
        </div>
        <Link to="/dispatch-tracker" className="text-sm text-indigo-600 hover:underline">← Back to Parser</Link>
      </header>

      {
    /* Filters */
  }
      <div className="bg-white border border-slate-200 rounded-lg p-3 mb-4 flex flex-wrap items-center gap-3 shadow-sm">
        <label className="text-sm">From <input
    type="date"
    value={from}
    onChange={(e) => setFrom(e.target.value)}
    className="ml-1 border border-slate-300 rounded px-2 py-1 text-sm"
  /></label>
        <label className="text-sm">To <input
    type="date"
    value={to}
    onChange={(e) => setTo(e.target.value)}
    className="ml-1 border border-slate-300 rounded px-2 py-1 text-sm"
  /></label>
        <label className="text-sm">Shift
          <select
    value={shift}
    onChange={(e) => setShift(e.target.value)}
    className="ml-1 border border-slate-300 rounded px-2 py-1 text-sm"
  >
            <option value="">All</option><option value="DAY">DAY</option><option value="NIGHT">NIGHT</option>
          </select>
        </label>
        {loading && <span className="text-xs text-slate-500">Loading…</span>}
        {err && <span className="text-xs text-rose-600">{err}</span>}
      </div>

      {
    /* Performance snapshot */
  }
      <div className="grid grid-cols-2 md:grid-cols-4 gap-3 mb-4">
        <Kpi label="Total Trips" value={kpis.totalTrips} tone="bg-purple-50 text-purple-700" />
        <Kpi label="Avg TAT" value={kpis.avgTat} tone="bg-indigo-50 text-indigo-700" />
        <Kpi label="Idle (EOD) %" value={`${kpis.eodPct}%`} tone="bg-rose-50 text-rose-700" />
        {
    /* "Areas Covered" counts distinct non-empty destinations in the window.
       Blanks are filtered so a stray empty-destination parse doesn't inflate. */
  }
        <Kpi label="Areas Covered" value={kpis.areasCovered} tone="bg-emerald-50 text-emerald-700" />
      </div>

      {
    /* Sidebar-style view tabs */
  }
      <div className="flex flex-wrap gap-1 mb-4 border-b border-slate-200">
        {VIEWS.map((v) => <button
    key={v.key}
    onClick={() => setView(v.key)}
    className={`px-3 py-2 text-sm font-medium border-b-2 -mb-px transition ${view === v.key ? "border-indigo-600 text-indigo-700" : "border-transparent text-slate-500 hover:text-slate-800"}`}
  >
            {v.label}
          </button>)}
      </div>

      {
    /* Active view */
  }
      {summary && <>
          {view === "summary" && <ViewSummary summary={summary} />}
          {view === "area" && <ViewArea summary={summary} />}
          {view === "vehicle" && <ViewVehicle summary={summary} />}
          {view === "driver" && <ViewDriver summary={summary} />}
          {view === "destination-summary" && <ViewDestinationDetail rows={rows} />}
          {view === "driver-rating" && <ViewDriverRating rows={rows} />}
        </>}
    </div>;
}
function Kpi({ label, value, tone }) {
  return <div className={`rounded-lg p-3 ${tone}`}>
      <p className="text-xs uppercase tracking-wide font-medium opacity-75">{label}</p>
      <p className="text-2xl font-bold mt-0.5">{value}</p>
    </div>;
}
function SectionHeader({ color, title, onExport }) {
  return <div className={`flex items-center justify-between rounded-t-lg px-4 py-2 text-white ${color}`}>
      <h2 className="font-semibold">{title}</h2>
      {onExport && <button onClick={onExport} className="text-xs bg-white/20 hover:bg-white/30 px-2 py-1 rounded">
          ⬇ CSV
        </button>}
    </div>;
}
function ViewSummary({ summary }) {
  const top = (arr, n) => arr.slice(0, n);
  return <div className="space-y-5">
      {
    /* Daily trend bars */
  }
      <div className="bg-white rounded-lg shadow-sm overflow-hidden">
        <SectionHeader color="bg-purple-600" title="Daily Trend" />
        <div className="p-4 space-y-1">
          {summary.byDate.length === 0 && <p className="text-sm text-slate-400">No data.</p>}
          {summary.byDate.map((d) => {
    const max = Math.max(...summary.byDate.map((x) => Number(x.trips)), 1);
    const pct = Number(d.trips) / max * 100;
    return <div key={d.entry_date} className="flex items-center gap-3 text-xs">
                <span className="w-24 text-slate-500">{d.entry_date}</span>
                <div className="flex-1 bg-slate-100 rounded h-5 relative">
                  <div className="bg-purple-500 h-5 rounded" style={{ width: `${pct}%` }} />
                  <span className="absolute inset-0 flex items-center px-2 text-white font-medium">{d.trips}</span>
                </div>
              </div>;
  })}
        </div>
      </div>

      {
    /* Shift breakdown */
  }
      <div className="bg-white rounded-lg shadow-sm overflow-hidden">
        <SectionHeader color="bg-indigo-600" title="Shift Breakdown" />
        <div className="grid grid-cols-2 divide-x divide-slate-100">
          {summary.byShift.map((s) => <div key={s.shift} className="p-4 text-center">
              <p className="text-sm font-semibold text-slate-700">{s.shift}</p>
              <p className="text-3xl font-bold tabular-nums mt-1">{s.trips}</p>
              <p className="text-xs text-slate-500 mt-1">Avg TAT {minutesToHhmm(s.avgTatMin != null ? Math.round(Number(s.avgTatMin)) : null) || "\u2014"}</p>
            </div>)}
        </div>
      </div>

      {
    /* Top 5 grids */
  }
      <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
        <Top5
    title="Top 5 Areas"
    color="bg-indigo-600"
    rows={top(summary.byArea, 5).map((a) => ({ name: a.destination || "(no destination)", val: a.trips }))}
  />
        <Top5
    title="Top 5 Vehicles"
    color="bg-emerald-600"
    rows={top(summary.byVehicle, 5).map((v) => ({ name: v.vehicle_no || "(no vehicle)", val: v.trips }))}
  />
        <Top5
    title="Top 5 Drivers"
    color="bg-rose-600"
    rows={top(summary.byDriver, 5).map((d) => ({ name: d.driver_name || "(no driver)", val: d.trips }))}
  />
      </div>
    </div>;
}
function Top5({ title, color, rows }) {
  return <div className="bg-white rounded-lg shadow-sm overflow-hidden">
      <SectionHeader color={color} title={title} />
      <div className="p-3">
        <table className="w-full text-xs">
          <tbody>
            {rows.length === 0 && <tr><td className="py-2 text-slate-400">No data.</td></tr>}
            {rows.map((r, i) => <tr key={i} className="border-t border-slate-100 first:border-t-0">
                <td className="py-1.5 text-slate-700 truncate" title={r.name}>{r.name}</td>
                <td className="py-1.5 text-right tabular-nums font-semibold">{r.val}</td>
              </tr>)}
          </tbody>
        </table>
      </div>
    </div>;
}
function ViewArea({ summary }) {
  const total = summary.totals.totalTrips || 1;
  const exportCsv = () => {
    const lines = ["Destination,Trips,Share %,Avg TAT"];
    for (const a of summary.byArea) {
      const share = Number(a.trips) / total * 100;
      lines.push([
        a.destination || "(no destination)",
        a.trips,
        share.toFixed(1) + "%",
        minutesToHhmm(a.avgTatMin != null ? Math.round(Number(a.avgTatMin)) : null)
      ].map(csvEscape).join(","));
    }
    downloadCsv(`dispatch_area_${(/* @__PURE__ */ new Date()).toISOString().slice(0, 10)}.csv`, lines);
  };
  return <div className="bg-white rounded-lg shadow-sm overflow-hidden">
      <SectionHeader color="bg-indigo-600" title="Area-wise Dispatch" onExport={exportCsv} />
      <table className="w-full text-sm">
        <thead className="bg-slate-100 text-slate-600 text-xs">
          <tr><th className="text-left px-3 py-2">Destination</th><th className="text-right px-3 py-2">Trips</th>
            <th className="text-left px-3 py-2 w-1/3">Share</th><th className="text-right px-3 py-2">Avg TAT</th></tr>
        </thead>
        <tbody>
          {summary.byArea.map((a) => {
    const share = Number(a.trips) / total * 100;
    return <tr key={a.destination} className="border-t border-slate-100">
                <td className="px-3 py-2">{a.destination || <span className="text-slate-400">(no destination)</span>}</td>
                <td className="px-3 py-2 text-right tabular-nums font-semibold">{a.trips}</td>
                <td className="px-3 py-2">
                  <div className="bg-slate-100 rounded h-4 relative">
                    <div className="bg-indigo-500 h-4 rounded" style={{ width: `${share}%` }} />
                    <span className="absolute inset-0 flex items-center px-2 text-[10px] text-white font-medium">{share.toFixed(1)}%</span>
                  </div>
                </td>
                <td className="px-3 py-2 text-right tabular-nums">{minutesToHhmm(a.avgTatMin != null ? Math.round(Number(a.avgTatMin)) : null) || "\u2014"}</td>
              </tr>;
  })}
        </tbody>
      </table>
    </div>;
}
function ViewVehicle({ summary }) {
  const total = summary.totals.totalTrips || 1;
  const exportCsv = () => {
    const lines = ["Vehicle,Trips,Share %,Avg TAT"];
    for (const v of summary.byVehicle) {
      const share = Number(v.trips) / total * 100;
      lines.push([
        v.vehicle_no || "(no vehicle)",
        v.trips,
        share.toFixed(1) + "%",
        minutesToHhmm(v.avgTatMin != null ? Math.round(Number(v.avgTatMin)) : null)
      ].map(csvEscape).join(","));
    }
    downloadCsv(`dispatch_vehicle_${(/* @__PURE__ */ new Date()).toISOString().slice(0, 10)}.csv`, lines);
  };
  return <div className="bg-white rounded-lg shadow-sm overflow-hidden">
      <SectionHeader color="bg-emerald-600" title="Vehicle-wise Dispatch" onExport={exportCsv} />
      <table className="w-full text-sm">
        <thead className="bg-slate-100 text-slate-600 text-xs">
          <tr><th className="text-left px-3 py-2">Vehicle</th><th className="text-right px-3 py-2">Trips</th>
            <th className="text-right px-3 py-2">Share</th><th className="text-right px-3 py-2">Avg TAT</th></tr>
        </thead>
        <tbody>
          {summary.byVehicle.map((v) => <tr key={v.vehicle_no} className="border-t border-slate-100">
              <td className="px-3 py-2 font-mono">{v.vehicle_no || <span className="text-slate-400">(no vehicle)</span>}</td>
              <td className="px-3 py-2 text-right tabular-nums font-semibold">{v.trips}</td>
              <td className="px-3 py-2 text-right tabular-nums">{(Number(v.trips) / total * 100).toFixed(1)}%</td>
              <td className="px-3 py-2 text-right tabular-nums">{minutesToHhmm(v.avgTatMin != null ? Math.round(Number(v.avgTatMin)) : null) || "\u2014"}</td>
            </tr>)}
        </tbody>
      </table>
    </div>;
}
function ViewDriver({ summary }) {
  const total = summary.totals.totalTrips || 1;
  const exportCsv = () => {
    const lines = ["Driver,Trips,Share %,Avg TAT"];
    for (const d of summary.byDriver) {
      const share = Number(d.trips) / total * 100;
      lines.push([
        d.driver_name || "(no driver)",
        d.trips,
        share.toFixed(1) + "%",
        minutesToHhmm(d.avgTatMin != null ? Math.round(Number(d.avgTatMin)) : null)
      ].map(csvEscape).join(","));
    }
    downloadCsv(`dispatch_driver_${(/* @__PURE__ */ new Date()).toISOString().slice(0, 10)}.csv`, lines);
  };
  return <div className="bg-white rounded-lg shadow-sm overflow-hidden">
      <SectionHeader color="bg-rose-600" title="Driver-wise Dispatch" onExport={exportCsv} />
      <table className="w-full text-sm">
        <thead className="bg-slate-100 text-slate-600 text-xs">
          <tr><th className="text-left px-3 py-2">Driver</th><th className="text-right px-3 py-2">Trips</th>
            <th className="text-right px-3 py-2">Share</th><th className="text-right px-3 py-2">Avg TAT</th></tr>
        </thead>
        <tbody>
          {summary.byDriver.map((d) => <tr key={d.driver_name} className="border-t border-slate-100">
              <td className="px-3 py-2">{d.driver_name || <span className="text-slate-400">(no driver)</span>}</td>
              <td className="px-3 py-2 text-right tabular-nums font-semibold">{d.trips}</td>
              <td className="px-3 py-2 text-right tabular-nums">{(Number(d.trips) / total * 100).toFixed(1)}%</td>
              <td className="px-3 py-2 text-right tabular-nums">{minutesToHhmm(d.avgTatMin != null ? Math.round(Number(d.avgTatMin)) : null) || "\u2014"}</td>
            </tr>)}
        </tbody>
      </table>
    </div>;
}
function ViewDestinationDetail({ rows }) {
  const stats = useMemo(() => {
    const byDest = {};
    for (const r of rows) {
      if (r.time_taken_min == null) continue;
      const k = r.destination || "(no destination)";
      (byDest[k] ??= []).push(Number(r.time_taken_min));
    }
    return Object.entries(byDest).map(([dest, tats]) => {
      tats.sort((a, b) => a - b);
      const avg = tats.reduce((s, x) => s + x, 0) / tats.length;
      const med = tats[Math.floor(tats.length / 2)];
      return { dest, trips: tats.length, avg, best: tats[0], worst: tats[tats.length - 1], med };
    }).sort((a, b) => b.avg - a.avg);
  }, [rows]);
  const exportCsv = () => {
    const lines = ["Destination,Trips,Avg TAT,Best,Worst,Median (Benchmark)"];
    for (const s of stats) lines.push([
      s.dest,
      s.trips,
      minutesToHhmm(Math.round(s.avg)),
      minutesToHhmm(s.best),
      minutesToHhmm(s.worst),
      minutesToHhmm(s.med)
    ].map(csvEscape).join(","));
    downloadCsv(`destination_summary_${(/* @__PURE__ */ new Date()).toISOString().slice(0, 10)}.csv`, lines);
  };
  return <div className="bg-white rounded-lg shadow-sm overflow-hidden">
      <SectionHeader color="bg-indigo-600" title="Destination Summary (TAT analysis, slowest first)" onExport={exportCsv} />
      <table className="w-full text-sm">
        <thead className="bg-slate-100 text-slate-600 text-xs">
          <tr><th className="text-left px-3 py-2">Destination</th><th className="text-right px-3 py-2">Trips</th>
            <th className="text-right px-3 py-2">Avg TAT</th><th className="text-right px-3 py-2">Best</th>
            <th className="text-right px-3 py-2">Worst</th><th className="text-right px-3 py-2">Median</th></tr>
        </thead>
        <tbody>
          {stats.map((s) => <tr key={s.dest} className="border-t border-slate-100">
              <td className="px-3 py-2">{s.dest}</td>
              <td className="px-3 py-2 text-right tabular-nums">{s.trips}</td>
              <td className="px-3 py-2 text-right tabular-nums font-semibold">{minutesToHhmm(Math.round(s.avg))}</td>
              <td className="px-3 py-2 text-right tabular-nums text-emerald-700">{minutesToHhmm(s.best)}</td>
              <td className="px-3 py-2 text-right tabular-nums text-rose-700">{minutesToHhmm(s.worst)}</td>
              <td className="px-3 py-2 text-right tabular-nums text-slate-500">{minutesToHhmm(s.med)}</td>
            </tr>)}
        </tbody>
      </table>
    </div>;
}
function ViewDriverRating({ rows }) {
  const stats = useMemo(() => {
    const fleetTats = rows.filter((r) => r.time_taken_min != null).map((r) => Number(r.time_taken_min));
    const fleetAvg = fleetTats.length ? fleetTats.reduce((s, x) => s + x, 0) / fleetTats.length : 0;
    const byDriver = {};
    for (const r of rows) {
      const k = r.driver_name || "(no driver)";
      byDriver[k] ??= { tats: [], dests: /* @__PURE__ */ new Set() };
      if (r.time_taken_min != null) byDriver[k].tats.push(Number(r.time_taken_min));
      if (r.destination) byDriver[k].dests.add(r.destination);
    }
    return Object.entries(byDriver).map(([driver, { tats, dests }]) => {
      const avg = tats.length ? tats.reduce((s, x) => s + x, 0) / tats.length : 0;
      const best = tats.length ? Math.min(...tats) : 0;
      const eff = avg > 0 && fleetAvg > 0 ? fleetAvg / avg : 0;
      return { driver, trips: tats.length, dests: dests.size, avg, best, eff };
    }).sort((a, b) => b.eff - a.eff);
  }, [rows]);
  const exportCsv = () => {
    const lines = ["Rank,Driver,Trips,Destinations,Avg TAT,Best TAT,Efficiency"];
    stats.forEach((s, i) => lines.push([
      i + 1,
      s.driver,
      s.trips,
      s.dests,
      minutesToHhmm(Math.round(s.avg)),
      minutesToHhmm(s.best),
      s.eff.toFixed(2)
    ].map(csvEscape).join(",")));
    downloadCsv(`driver_rating_${(/* @__PURE__ */ new Date()).toISOString().slice(0, 10)}.csv`, lines);
  };
  const medals = ["\u{1F947}", "\u{1F948}", "\u{1F949}"];
  return <div className="bg-white rounded-lg shadow-sm overflow-hidden">
      <SectionHeader color="bg-emerald-600" title="Driver Rating (Efficiency vs Fleet Avg)" onExport={exportCsv} />
      <table className="w-full text-sm">
        <thead className="bg-slate-100 text-slate-600 text-xs">
          <tr><th className="text-left px-3 py-2">Rank</th><th className="text-left px-3 py-2">Driver</th>
            <th className="text-right px-3 py-2">Trips</th><th className="text-right px-3 py-2">Dests</th>
            <th className="text-right px-3 py-2">Avg</th><th className="text-right px-3 py-2">Best</th>
            <th className="text-right px-3 py-2">Efficiency</th></tr>
        </thead>
        <tbody>
          {stats.map((s, i) => <tr key={s.driver} className="border-t border-slate-100">
              <td className="px-3 py-2 font-bold">{medals[i] ?? i + 1}</td>
              <td className="px-3 py-2">{s.driver}</td>
              <td className="px-3 py-2 text-right tabular-nums">{s.trips}</td>
              <td className="px-3 py-2 text-right tabular-nums">{s.dests}</td>
              <td className="px-3 py-2 text-right tabular-nums">{minutesToHhmm(Math.round(s.avg))}</td>
              <td className="px-3 py-2 text-right tabular-nums text-emerald-700">{minutesToHhmm(s.best)}</td>
              <td className="px-3 py-2 text-right">
                <span className={`inline-block px-2 py-0.5 rounded text-xs font-semibold ${efficiencyColor(s.eff)}`}>
                  {s.eff.toFixed(2)}x
                </span>
              </td>
            </tr>)}
        </tbody>
      </table>
    </div>;
}
export {
  DispatchReports as default
};
