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
export default function OperatorDieselReport() {
  const [from, setFrom] = useState(startOfMonthIso());
  const [to, setTo] = useState(todayIso());
  const [shift, setShift] = useState("All");
  const [summary, setSummary] = useState(null);
  const [loading, setLoading] = useState(false);
  const [err, setErr] = useState(null);
  useEffect(() => {
    let alive = true;
    const ctl = new AbortController();
    setLoading(true);
    setErr(null);
    const qs = new URLSearchParams({ from, to });
    if (shift && shift !== "All") qs.set("shift", shift);
    fetch(`/api/diesel-issue/summary?${qs.toString()}`, { signal: ctl.signal }).then(async (r) => {
      const j = await r.json();
      if (!alive) return;
      if (!r.ok || !j?.ok) {
        setErr(j?.error || `HTTP ${r.status}`);
        setSummary(null);
      } else setSummary(j);
    }).catch((e) => {
      if (!alive || e.name === "AbortError") return;
      setErr(String(e));
      setSummary(null);
    }).finally(() => {
      if (alive) setLoading(false);
    });
    return () => {
      ctl.abort();
      alive = false;
    };
  }, [from, to, shift]);
  const equipMap = useMemo(() => {
    const map = /* @__PURE__ */ new Map();
    for (const eq of summary?.byEquipment ?? []) {
      const hmrDelta = eq.hmrFirst != null && eq.hmrLast != null && eq.hmrLast > eq.hmrFirst ? eq.hmrLast - eq.hmrFirst : null;
      const kmDelta = eq.kmFirst != null && eq.kmLast != null && eq.kmLast > eq.kmFirst ? eq.kmLast - eq.kmFirst : null;
      const kmpl = kmDelta != null && eq.totalLitres > 0 ? kmDelta / eq.totalLitres : null;
      const lphr = hmrDelta != null && hmrDelta > 0 && eq.totalLitres > 0 ? eq.totalLitres / hmrDelta : null;
      map.set(eq.equipment, { hmrDelta, kmDelta, kmpl, lphr, totalLitres: eq.totalLitres });
    }
    return map;
  }, [summary]);
  const operators = useMemo(() => {
    const grouped = /* @__PURE__ */ new Map();
    for (const row of summary?.byOperatorEquipment ?? []) {
      if (!grouped.has(row.operator)) grouped.set(row.operator, []);
      grouped.get(row.operator).push(row);
    }
    const result = [];
    grouped.forEach((rows, operator) => {
      const equipment = rows.map((r) => {
        const meta = equipMap.get(r.equipment);
        const operatorHmrDelta = r.hmrFirst != null && r.hmrLast != null && r.hmrLast > r.hmrFirst ? r.hmrLast - r.hmrFirst : null;
        const vehicleHmrDelta = meta?.hmrDelta ?? null;
        const runningPct = operatorHmrDelta != null && vehicleHmrDelta != null && vehicleHmrDelta > 0 ? operatorHmrDelta / vehicleHmrDelta * 100 : null;
        return {
          equipment: r.equipment,
          operatorHmrDelta,
          vehicleHmrDelta,
          runningPct,
          vehicleKmpl: meta?.kmpl ?? null,
          vehicleLphr: meta?.lphr ?? null,
          operatorLitres: r.totalLitres,
          issues: r.issues,
          lastSeen: r.lastSeen
        };
      });
      let sumKmplHrs = 0, sumHrs = 0;
      for (const e of equipment) {
        if (e.vehicleKmpl != null && e.operatorHmrDelta != null && e.operatorHmrDelta > 0) {
          sumKmplHrs += e.vehicleKmpl * e.operatorHmrDelta;
          sumHrs += e.operatorHmrDelta;
        }
      }
      const weightedKmpl = sumHrs > 0 ? sumKmplHrs / sumHrs : null;
      const totalOperatorHrs = equipment.reduce((s, e) => s + (e.operatorHmrDelta ?? 0), 0);
      const totalOperatorLitres = equipment.reduce((s, e) => s + e.operatorLitres, 0);
      result.push({ operator, equipment, weightedKmpl, totalOperatorHrs, totalOperatorLitres });
    });
    return result.sort((a, b) => b.totalOperatorLitres - a.totalOperatorLitres);
  }, [summary, equipMap]);
  const exportCSV = useCallback(() => {
    if (!operators.length) return;
    const lines = [
      "Operator,Equipment,Issues,Op Litres,Op HMR Hrs,Machine Total HMR Hrs,Running %,Vehicle KMPL,Vehicle L/hr,Last Seen"
    ];
    for (const op of operators) {
      for (const e of op.equipment) {
        lines.push([
          csvEscape(op.operator),
          csvEscape(e.equipment),
          e.issues,
          e.operatorLitres.toFixed(2),
          e.operatorHmrDelta != null ? e.operatorHmrDelta.toFixed(1) : "",
          e.vehicleHmrDelta != null ? e.vehicleHmrDelta.toFixed(1) : "",
          e.runningPct != null ? e.runningPct.toFixed(1) : "",
          e.vehicleKmpl != null ? e.vehicleKmpl.toFixed(3) : "",
          e.vehicleLphr != null ? e.vehicleLphr.toFixed(2) : "",
          csvEscape(e.lastSeen ?? "")
        ].join(","));
      }
      lines.push([
        csvEscape(op.operator),
        "** TOTAL **",
        "",
        op.totalOperatorLitres.toFixed(2),
        op.totalOperatorHrs.toFixed(1),
        "",
        "",
        op.weightedKmpl != null ? op.weightedKmpl.toFixed(3) : "",
        "",
        ""
      ].join(","));
    }
    const csv = lines.join("\n");
    const blob = new Blob([csv], { type: "text/csv;charset=utf-8;" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = `operator-diesel-report_${from}_to_${to}.csv`;
    a.click();
    URL.revokeObjectURL(url);
  }, [operators, from, to]);
  const totals = summary?.totals;
  return <div className="min-h-screen bg-slate-50 text-slate-900 p-6">
      <div className="mx-auto max-w-6xl space-y-5">

        {
    /* Header */
  }
        <div className="flex items-center justify-between gap-3 flex-wrap">
          <div>
            <div className="flex items-center gap-3 mb-1">
              <a
    href="/equipment-log/reports"
    className="text-sm text-indigo-600 hover:underline"
  >
                ← Reports
              </a>
            </div>
            <div className="text-xs uppercase tracking-widest text-slate-500">SIVPL-AMNS · Equipment Log</div>
            <h1 className="text-2xl font-bold">Operator-wise Diesel Report</h1>
            <p className="text-sm text-slate-500 mt-0.5">
              Per operator: hours run per machine, running %, and weighted avg KMPL across all equipment.
            </p>
          </div>
          <button
    onClick={exportCSV}
    disabled={loading || !operators.length}
    className="px-4 py-2 bg-indigo-600 text-white rounded-md text-sm font-medium hover:bg-indigo-700 disabled:opacity-50 disabled:cursor-not-allowed"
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
            <label className="block text-xs font-medium text-slate-500 mb-1">Shift</label>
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
    /* KPI snapshot */
  }
        {totals && <div className="bg-white rounded-lg border border-slate-200 grid grid-cols-2 sm:grid-cols-4 divide-x divide-slate-100">
            <KpiTile label="Operators" value={String(totals.distinctOperators)} sub="in this range" tone="indigo" />
            <KpiTile label="Equipment" value={String(totals.distinctEquipment)} sub="distinct machines" tone="emerald" />
            <KpiTile label="Total Litres" value={fmtNum(totals.totalLitres, 0)} sub="all issues combined" tone="amber" />
            <KpiTile label="Issue Entries" value={String(totals.totalIssues)} sub="refill records" tone="slate" />
          </div>}

        {
    /* Error / loading */
  }
        {err && <div className="bg-rose-50 border border-rose-200 text-rose-700 text-sm rounded p-3">
            Error: {err}
          </div>}
        {loading && !summary && <div className="text-sm text-slate-500 p-4">Loading…</div>}

        {
    /* Operator cards */
  }
        {!loading && operators.length === 0 && !err && <div className="bg-white rounded-lg border border-dashed border-slate-300 p-10 text-center">
            <div className="text-sm text-slate-500">No diesel issue data in this range.</div>
            <div className="text-xs text-slate-400 mt-1">Adjust the date range or push data from the Diesel Tracker.</div>
          </div>}

        {operators.map((op) => <OperatorCard key={op.operator} op={op} />)}
      </div>
    </div>;
}
function OperatorCard({ op }) {
  return <div className="bg-white rounded-lg border border-slate-200 overflow-hidden">
      {
    /* Card header */
  }
      <div className="px-4 py-3 bg-indigo-50 border-b border-indigo-100 flex flex-wrap items-center justify-between gap-3">
        <div>
          <span className="text-base font-bold text-indigo-800">{op.operator}</span>
          <span className="ml-3 text-xs text-indigo-600">
            {op.equipment.length} machine(s) · {fmtNum(op.totalOperatorLitres, 0)} L total
          </span>
        </div>
        <div className="flex items-center gap-6 text-sm">
          <div className="text-right">
            <div className="text-[10px] uppercase tracking-wider text-slate-500">Total HMR Hrs</div>
            <div className="font-bold text-slate-800 tabular-nums">
              {op.totalOperatorHrs > 0 ? fmtNum(op.totalOperatorHrs, 1) : "\u2014"}
            </div>
          </div>
          {op.weightedKmpl != null && <div className="text-right">
              <div className="text-[10px] uppercase tracking-wider text-slate-500">Weighted Avg KMPL</div>
              <div className="font-bold text-emerald-700 tabular-nums text-lg">
                {fmtNum(op.weightedKmpl, 3)}
              </div>
              <div className="text-[10px] text-slate-400">km/ltr (weighted by hrs)</div>
            </div>}
        </div>
      </div>

      {
    /* Per-equipment table */
  }
      <div className="overflow-x-auto">
        <table className="w-full text-sm">
          <thead className="bg-slate-50 text-xs text-slate-500 uppercase tracking-wider border-b border-slate-100">
            <tr>
              <th className="text-left px-4 py-2">Equipment</th>
              <th className="text-right px-4 py-2">Op. Litres</th>
              <th className="text-right px-4 py-2">Op. HMR Hrs</th>
              <th className="text-right px-4 py-2">Machine Total Hrs</th>
              <th className="text-right px-4 py-2">Running %</th>
              <th className="text-right px-4 py-2">Vehicle KMPL</th>
              <th className="text-right px-4 py-2">Machine L/hr</th>
              <th className="text-right px-4 py-2">Last Seen</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-slate-50">
            {op.equipment.map((e) => {
    const hasKmpl = e.vehicleKmpl != null;
    return <tr key={e.equipment} className="hover:bg-slate-50 transition-colors">
                  <td className="px-4 py-2 font-medium text-slate-800">
                    {e.equipment}
                    <span className={`ml-2 text-[10px] px-1.5 py-0.5 rounded-full font-semibold ${hasKmpl ? "bg-indigo-50 text-indigo-600" : "bg-rose-50 text-rose-600"}`}>
                      {hasKmpl ? "Vehicle" : "Machine"}
                    </span>
                  </td>
                  <td className="px-4 py-2 text-right tabular-nums">{fmtNum(e.operatorLitres, 1)} L</td>
                  <td className="px-4 py-2 text-right tabular-nums font-semibold text-slate-800">
                    {e.operatorHmrDelta != null ? `${fmtNum(e.operatorHmrDelta, 1)} hr` : "\u2014"}
                  </td>
                  <td className="px-4 py-2 text-right tabular-nums text-slate-500">
                    {e.vehicleHmrDelta != null ? `${fmtNum(e.vehicleHmrDelta, 1)} hr` : "\u2014"}
                  </td>
                  <td className="px-4 py-2 text-right">
                    {e.runningPct != null ? <span className={`font-bold tabular-nums ${e.runningPct >= 50 ? "text-emerald-700" : "text-amber-600"}`}>
                        {fmtNum(e.runningPct, 1)}%
                      </span> : "\u2014"}
                  </td>
                  <td className="px-4 py-2 text-right tabular-nums font-semibold text-indigo-700">
                    {e.vehicleKmpl != null ? fmtNum(e.vehicleKmpl, 3) : "\u2014"}
                  </td>
                  <td className="px-4 py-2 text-right tabular-nums text-slate-600">
                    {e.vehicleLphr != null ? `${fmtNum(e.vehicleLphr, 2)} L/hr` : "\u2014"}
                  </td>
                  <td className="px-4 py-2 text-right text-xs text-slate-400">
                    {fmtDateShort(e.lastSeen)}
                  </td>
                </tr>;
  })}
          </tbody>
          <tfoot className="border-t-2 border-slate-200 bg-slate-50">
            <tr>
              <td className="px-4 py-2 font-bold text-slate-700">
                {op.operator} — Total
              </td>
              <td className="px-4 py-2 text-right tabular-nums font-bold">
                {fmtNum(op.totalOperatorLitres, 1)} L
              </td>
              <td className="px-4 py-2 text-right tabular-nums font-bold">
                {op.totalOperatorHrs > 0 ? `${fmtNum(op.totalOperatorHrs, 1)} hr` : "\u2014"}
              </td>
              <td className="px-4 py-2" />
              <td className="px-4 py-2" />
              <td className="px-4 py-2 text-right tabular-nums font-bold text-emerald-700" colSpan={2}>
                {op.weightedKmpl != null ? `${fmtNum(op.weightedKmpl, 3)} KMPL (weighted)` : "\u2014"}
              </td>
              <td className="px-4 py-2" />
            </tr>
          </tfoot>
        </table>
      </div>
    </div>;
}
function KpiTile({ label, value, sub, tone }) {
  const accent = { indigo: "text-indigo-600", emerald: "text-emerald-600", amber: "text-amber-600", slate: "text-slate-700" }[tone];
  return <div className="p-4">
      <div className="text-[11px] font-semibold uppercase tracking-wider text-slate-500">{label}</div>
      <div className={`text-3xl font-bold tabular-nums mt-1 ${accent}`}>{value}</div>
      <div className="text-xs text-slate-400 mt-0.5">{sub}</div>
    </div>;
}
