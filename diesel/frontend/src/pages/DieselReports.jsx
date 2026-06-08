import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { Link } from "wouter";
import { Button } from "@/components/ui/button";
const DIESEL_KEY_PFX = "diesel-tracker:consumption-diesel:v1:";
function makeDieselKey(from, to) {
  return `${DIESEL_KEY_PFX}${from}:${to}`;
}
function loadDiesel(from, to) {
  if (typeof window === "undefined") return {};
  try {
    const raw = window.localStorage.getItem(makeDieselKey(from, to));
    if (!raw) return {};
    const parsed = JSON.parse(raw);
    return parsed && typeof parsed === "object" ? parsed : {};
  } catch {
    return {};
  }
}
function saveDiesel(from, to, m) {
  if (typeof window === "undefined") return;
  try {
    window.localStorage.setItem(makeDieselKey(from, to), JSON.stringify(m));
  } catch {
  }
}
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
function fmtDateShort(iso) {
  const [y, m, d] = iso.split("-").map((s) => parseInt(s, 10));
  if (!y || !m || !d) return iso;
  const months = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"];
  return `${String(d).padStart(2, "0")} ${months[m - 1]} ${y}`;
}
function fmtNum(n, dp = 0) {
  if (n === null || n === void 0 || !Number.isFinite(n)) return "\u2014";
  return n.toLocaleString(void 0, { minimumFractionDigits: dp, maximumFractionDigits: dp });
}
function csvEscape(v) {
  if (v === null || v === void 0) return "";
  let s = String(v);
  if (s.length > 0 && /^[=+\-@\t\r]/.test(s)) s = `'${s}`;
  return /[",\n]/.test(s) ? `"${s.replace(/"/g, '""')}"` : s;
}
function deriveMetrics(eq) {
  const kmDelta = eq.kmFirst != null && eq.kmLast != null && Number.isFinite(eq.kmFirst) && Number.isFinite(eq.kmLast) ? Math.max(0, eq.kmLast - eq.kmFirst) : null;
  const hmrDelta = eq.hmrFirst != null && eq.hmrLast != null && Number.isFinite(eq.hmrFirst) && Number.isFinite(eq.hmrLast) ? Math.max(0, eq.hmrLast - eq.hmrFirst) : null;
  const kmpl = kmDelta != null && kmDelta > 0 && eq.totalLitres > 0 ? kmDelta / eq.totalLitres : null;
  const lphr = hmrDelta != null && hmrDelta > 0 && eq.totalLitres > 0 ? eq.totalLitres / hmrDelta : null;
  const type = kmpl != null && lphr != null ? "vehicle+equipment" : kmpl != null ? "vehicle" : lphr != null ? "equipment" : "\u2014";
  return { kmDelta, hmrDelta, kmpl, lphr, type };
}
function Chip({ label, onClick }) {
  return <button
    type="button"
    onClick={onClick}
    className="px-3 py-1 text-xs font-medium border border-slate-200 rounded-full bg-white hover:bg-slate-50"
    data-testid={`chip-${label.replace(/\s+/g, "-").toLowerCase()}`}
  >
      {label}
    </button>;
}
function SnapshotTile({ label, primary, secondary, tone }) {
  const accent = {
    indigo: "text-indigo-600",
    emerald: "text-emerald-600",
    amber: "text-amber-600",
    rose: "text-rose-600",
    sky: "text-sky-600"
  }[tone];
  return <div className="flex-1 p-4">
      <div className="text-[11px] font-semibold tracking-wider text-slate-500 uppercase">{label}</div>
      <div className={`mt-1 text-3xl font-bold tabular-nums ${accent}`}>{primary}</div>
      {secondary && <div className="mt-1 text-xs text-slate-500">{secondary}</div>}
    </div>;
}
function SectionHeader({ title, subtitle, tone, noMargin, right }) {
  const bar = {
    indigo: "bg-indigo-500",
    emerald: "bg-emerald-500",
    amber: "bg-amber-500",
    rose: "bg-rose-500",
    sky: "bg-sky-500"
  }[tone];
  return <div className={`flex items-start justify-between ${noMargin ? "" : "mt-6 mb-3"}`}>
      <div className="flex items-stretch gap-3">
        <div className={`w-1 rounded ${bar}`} />
        <div>
          <h2 className="text-xl font-bold text-slate-900">{title}</h2>
          {subtitle && <p className="text-sm text-slate-500">{subtitle}</p>}
        </div>
      </div>
      {right}
    </div>;
}
function ShareBar({ value, total, tone }) {
  const pct = total > 0 ? Math.min(100, value / total * 100) : 0;
  const fill = { amber: "bg-amber-500" }[tone];
  return <div className="flex items-center gap-2">
      <div className="w-24 h-2 bg-slate-100 rounded-full overflow-hidden">
        <div className={`h-full ${fill}`} style={{ width: `${pct}%` }} />
      </div>
      <span className="text-xs text-slate-500 tabular-nums w-10 text-right">{pct.toFixed(1)}%</span>
    </div>;
}
const RANGES_KEY = "diesel-safe-ranges";
function loadRanges() {
  try {
    const raw = localStorage.getItem(RANGES_KEY);
    if (!raw) return {};
    const parsed = JSON.parse(raw);
    if (typeof parsed !== "object" || parsed === null || Array.isArray(parsed)) return {};
    return parsed;
  } catch {
    return {};
  }
}
function saveRanges(m) {
  try {
    localStorage.setItem(RANGES_KEY, JSON.stringify(m));
  } catch {
  }
}
function getFlag(actual, range) {
  if (actual === null || !range) return null;
  const { lo, hi } = range;
  if (lo === null && hi === null) return null;
  if (hi !== null && actual > hi) return "red";
  if (lo !== null && actual < lo) return "green";
  return "amber";
}
const DEFAULT_LPHR_RANGE = { lo: 14, hi: 16 };
function effectiveRange(equipment, ranges, isMachine) {
  const override = ranges[equipment];
  if (!isMachine) {
    if (override && (override.lo !== null || override.hi !== null)) return override;
    return void 0;
  }
  return {
    lo: override?.lo ?? DEFAULT_LPHR_RANGE.lo,
    hi: override?.hi ?? DEFAULT_LPHR_RANGE.hi
  };
}
const PRICE_KEY = "diesel-purchase-rate";
const PROD_KEY_PFX = "diesel-production";
function makeProdKey(from, to) {
  return `${PROD_KEY_PFX}__${from}__${to}`;
}
function loadProduction(from, to) {
  try {
    const raw = localStorage.getItem(makeProdKey(from, to));
    if (!raw) return {};
    const p = JSON.parse(raw);
    return typeof p === "object" && p !== null && !Array.isArray(p) ? p : {};
  } catch {
    return {};
  }
}
function saveProduction(from, to, m) {
  try {
    localStorage.setItem(makeProdKey(from, to), JSON.stringify(m));
  } catch {
  }
}
function loadPrice() {
  try {
    const v = localStorage.getItem(PRICE_KEY);
    if (!v) return null;
    const n = Number(v);
    return Number.isFinite(n) && n > 0 ? n : null;
  } catch {
    return null;
  }
}
function savePrice(v) {
  try {
    if (v === null) localStorage.removeItem(PRICE_KEY);
    else localStorage.setItem(PRICE_KEY, String(v));
  } catch {
  }
}
function ReportNav({ items, active, onPick }) {
  return <aside className="bg-white rounded-lg border border-slate-200 p-3 self-start sticky top-4">
      <div className="text-[11px] font-semibold tracking-wider text-slate-500 uppercase px-2 mb-2">Reports</div>
      <ul className="space-y-1">
        {items.map((it) => {
    const isActive = it.key === active;
    return <li key={it.key}>
              <button
      type="button"
      onClick={() => onPick(it.key)}
      className={`w-full text-left px-3 py-2 rounded-md transition flex items-start justify-between gap-2 ${isActive ? "bg-amber-50 text-amber-700" : "hover:bg-slate-50 text-slate-700"}`}
      data-testid={`nav-${it.key}`}
    >
                <div>
                  <div className="text-sm font-semibold">{it.label}</div>
                  <div className={`text-xs ${isActive ? "text-amber-600" : "text-slate-500"}`}>{it.sub}</div>
                </div>
                <span
      className={`text-xs px-2 py-0.5 rounded-full tabular-nums ${isActive ? "bg-amber-100 text-amber-700" : "bg-slate-100 text-slate-600"}`}
    >
                  {it.count}
                </span>
              </button>
            </li>;
  })}
      </ul>
    </aside>;
}
export default function DieselReports() {
  const [from, setFrom] = useState(startOfMonthIso());
  const [to, setTo] = useState(todayIso());
  const [shift, setShift] = useState("All");
  const [view, setView] = useState("equipment");
  const [summary, setSummary] = useState(null);
  const [loading, setLoading] = useState(false);
  const [err, setErr] = useState(null);
  const [ranges, setRanges] = useState(loadRanges);
  const handleRangeChange = useCallback((equipment, field, value) => {
    setRanges((prev) => {
      const next = { ...prev, [equipment]: { ...prev[equipment] ?? { lo: null, hi: null }, [field]: value } };
      saveRanges(next);
      return next;
    });
  }, []);
  const [production, setProduction] = useState(() => loadProduction(from, to));
  const [pricePerLitre, setPricePerLitre] = useState(loadPrice);
  useEffect(() => {
    setProduction(loadProduction(from, to));
  }, [from, to]);
  const handleProductionChange = useCallback((equipment, mt) => {
    setProduction((prev) => {
      const next = { ...prev, [equipment]: mt };
      saveProduction(from, to, next);
      return next;
    });
  }, [from, to]);
  const handlePriceChange = useCallback((v) => {
    setPricePerLitre(v);
    savePrice(v);
  }, []);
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
      } else {
        setSummary(j);
      }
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
  const totals = summary?.totals;
  const byEquipment = summary?.byEquipment ?? [];
  const totalLitres = totals?.totalLitres ?? 0;
  const enriched = useMemo(
    () => byEquipment.map((eq) => ({ row: eq, derived: deriveMetrics(eq) })),
    [byEquipment]
  );
  const flagCounts = useMemo(() => {
    let green = 0;
    let amber = 0;
    let red = 0;
    let custom = 0;
    for (const { row, derived } of enriched) {
      if (derived.lphr == null) continue;
      const rng = effectiveRange(row.equipment, ranges, true);
      const f = getFlag(derived.lphr, rng);
      if (f === "green") green++;
      else if (f === "amber") amber++;
      else if (f === "red") red++;
      const ov = ranges[row.equipment];
      if (ov && (ov.lo !== null || ov.hi !== null)) custom++;
    }
    return { green, amber, red, custom };
  }, [enriched, ranges]);
  const fleet = useMemo(() => {
    let kmTotal = 0;
    let kmLitres = 0;
    let hmrTotal = 0;
    let hmrLitres = 0;
    for (const { row, derived } of enriched) {
      if (derived.kmpl != null && derived.kmDelta != null) {
        kmTotal += derived.kmDelta;
        kmLitres += row.totalLitres;
      }
      if (derived.lphr != null && derived.hmrDelta != null) {
        hmrTotal += derived.hmrDelta;
        hmrLitres += row.totalLitres;
      }
    }
    return {
      kmpl: kmLitres > 0 ? kmTotal / kmLitres : null,
      lphr: hmrTotal > 0 ? hmrLitres / hmrTotal : null,
      vehicleCount: enriched.filter((e) => e.derived.kmpl != null).length,
      equipmentCount: enriched.filter((e) => e.derived.lphr != null).length
    };
  }, [enriched]);
  const [consumption, setConsumption] = useState(null);
  const [consumptionLoading, setConsumptionLoading] = useState(false);
  const [consumptionErr, setConsumptionErr] = useState(null);
  useEffect(() => {
    let alive = true;
    const ctl = new AbortController();
    setConsumptionLoading(true);
    setConsumptionErr(null);
    const qs = new URLSearchParams({ from, to });
    fetch(`/api/equipment-log/consumption-summary?${qs.toString()}`, { signal: ctl.signal }).then(async (r) => {
      const j = await r.json();
      if (!alive) return;
      if (!r.ok || !j?.ok) {
        setConsumptionErr(j?.error || `HTTP ${r.status}`);
        setConsumption(null);
      } else {
        setConsumption(j);
      }
    }).catch((e) => {
      if (!alive || e.name === "AbortError") return;
      setConsumptionErr(String(e));
      setConsumption(null);
    }).finally(() => {
      if (alive) setConsumptionLoading(false);
    });
    return () => {
      ctl.abort();
      alive = false;
    };
  }, [from, to]);
  const consumptionRows = consumption?.byEquipment ?? [];
  const [dieselMap, setDieselMap] = useState(() => loadDiesel(from, to));
  useEffect(() => {
    setDieselMap(loadDiesel(from, to));
  }, [from, to]);
  const handleDieselChange = useCallback(
    (equipment, v) => {
      setDieselMap((prev) => {
        const next = { ...prev, [equipment]: v };
        saveDiesel(from, to, next);
        return next;
      });
    },
    [from, to]
  );
  const navItems = [
    { key: "equipment", label: "Equipment-wise", sub: "consumption per equipment", count: byEquipment.length },
    { key: "costing", label: "Production Costing", sub: "L/MT \xB7 Rs/MT per equipment", count: byEquipment.length },
    { key: "consumption", label: "Consumption Report", sub: "Ltr/Hr \xB7 Km/lts (Equipment Log)", count: consumptionRows.length }
  ];
  function exportCSV() {
    if (loading) return;
    const stamp = (/* @__PURE__ */ new Date()).toISOString().replace(/[:.]/g, "-");
    let filename = "";
    let csv = "";
    if (view === "equipment") {
      filename = `diesel-equipment_${from}_to_${to}_${stamp}.csv`;
      const headers = [
        "Equipment",
        "Type",
        "Issues",
        "Total Litres",
        "Share %",
        "KM First",
        "KM Last",
        "KM \u0394",
        "KMPL",
        "HMR First",
        "HMR Last",
        "HMR \u0394",
        "L/hr",
        "Safe Min",
        "Safe Max",
        "Status",
        "Operators",
        "Last Seen"
      ];
      const lines = [headers.join(",")];
      for (const { row, derived } of enriched) {
        const share = totalLitres > 0 ? (row.totalLitres / totalLitres * 100).toFixed(1) : "0.0";
        const primary = derived.lphr ?? derived.kmpl ?? null;
        const rng = effectiveRange(row.equipment, ranges, derived.lphr != null);
        const flag = getFlag(primary, rng);
        const statusLabel = flag === "green" ? "Below Range (OK)" : flag === "amber" ? "Within Range" : flag === "red" ? "Above Range (!)" : "";
        lines.push(
          [
            csvEscape(row.equipment),
            csvEscape(derived.type),
            row.issues,
            row.totalLitres.toFixed(2),
            share,
            row.kmFirst ?? "",
            row.kmLast ?? "",
            derived.kmDelta ?? "",
            derived.kmpl != null ? derived.kmpl.toFixed(2) : "",
            row.hmrFirst ?? "",
            row.hmrLast ?? "",
            derived.hmrDelta ?? "",
            derived.lphr != null ? derived.lphr.toFixed(2) : "",
            rng?.lo ?? "",
            rng?.hi ?? "",
            csvEscape(statusLabel),
            row.distinctOperators,
            csvEscape(row.lastSeen ?? "")
          ].join(",")
        );
      }
      csv = lines.join("\n");
    }
    if (view === "consumption") {
      filename = `diesel-consumption_${from}_to_${to}_${stamp}.csv`;
      const headers = [
        "Sl. No",
        "Equipment Name",
        "Opening HMR",
        "Closing HMR",
        "Running Hours",
        "Opening KM",
        "Closing KM",
        "Running KMs",
        "Total Diesel (Ltr)",
        "Ltr/Hr",
        "Km/lts",
        "Entries",
        "Days",
        "Last Seen"
      ];
      const lines = [headers.join(",")];
      consumptionRows.forEach((r, i) => {
        const runningHrs = r.openingHmrFirst != null && r.closingHmrLast != null ? Math.max(0, r.closingHmrLast - r.openingHmrFirst) : null;
        const runningKm = r.openingKmFirst != null && r.closingKmLast != null ? Math.max(0, r.closingKmLast - r.openingKmFirst) : null;
        const totalDiesel = dieselMap[r.equipment] ?? null;
        const lphr = totalDiesel != null && totalDiesel > 0 && runningHrs != null && runningHrs > 0 ? totalDiesel / runningHrs : null;
        const kmpl = totalDiesel != null && totalDiesel > 0 && runningKm != null && runningKm > 0 ? runningKm / totalDiesel : null;
        lines.push(
          [
            i + 1,
            csvEscape(r.equipment),
            r.openingHmrFirst ?? "",
            r.closingHmrLast ?? "",
            runningHrs != null ? runningHrs.toFixed(2) : "",
            r.openingKmFirst ?? "",
            r.closingKmLast ?? "",
            runningKm != null ? runningKm.toFixed(2) : "",
            totalDiesel ?? "",
            lphr != null ? lphr.toFixed(2) : "",
            kmpl != null ? kmpl.toFixed(2) : "",
            r.entries,
            r.distinctDays,
            csvEscape(r.lastSeen ?? "")
          ].join(",")
        );
      });
      csv = lines.join("\n");
    }
    if (view === "costing") {
      filename = `diesel-costing_${from}_to_${to}_${stamp}.csv`;
      const headers = ["Equipment", "Type", "Issues", "Total Litres", "Production (MT)", "L/MT", "Rs/MT", "Total Rs"];
      const lines = [headers.join(",")];
      for (const { row, derived } of enriched) {
        const mt = production[row.equipment] ?? null;
        const lPerMT = mt && mt > 0 ? row.totalLitres / mt : null;
        const rsPerMT = lPerMT != null && pricePerLitre != null ? lPerMT * pricePerLitre : null;
        const totalRs = pricePerLitre != null ? row.totalLitres * pricePerLitre : null;
        lines.push([
          csvEscape(row.equipment),
          csvEscape(derived.type),
          row.issues,
          row.totalLitres.toFixed(2),
          mt ?? "",
          lPerMT != null ? lPerMT.toFixed(4) : "",
          rsPerMT != null ? rsPerMT.toFixed(2) : "",
          totalRs != null ? totalRs.toFixed(2) : ""
        ].join(","));
      }
      csv = lines.join("\n");
    }
    const blob = new Blob([csv], { type: "text/csv;charset=utf-8;" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = filename;
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
    URL.revokeObjectURL(url);
  }
  return <div className="min-h-screen bg-slate-50 text-slate-900 p-6">
      <div className="mx-auto max-w-7xl space-y-4">
        {
    /* Header */
  }
        <div className="flex items-center justify-between gap-3">
          <div>
            <div className="text-xs uppercase tracking-widest text-slate-500">SIVPL-AMNS · Diesel</div>
            <h1 className="text-2xl font-bold">Diesel Reports</h1>
            <p className="text-sm text-slate-500">
              Per-equipment consumption — KMPL for vehicles, L/hr for machines.
            </p>
          </div>
          <div className="flex items-center gap-2">
            <Link href="/">
              <Button variant="outline">← Diesel Tracker</Button>
            </Link>
            <Button onClick={exportCSV} disabled={loading} data-testid="export-csv">
              Export CSV
            </Button>
          </div>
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
    className="px-2 py-1 border border-slate-300 rounded-md text-sm"
    data-testid="input-from"
  />
          </div>
          <div>
            <label className="block text-xs font-medium text-slate-500 mb-1">To</label>
            <input
    type="date"
    value={to}
    onChange={(e) => setTo(e.target.value)}
    className="px-2 py-1 border border-slate-300 rounded-md text-sm"
    data-testid="input-to"
  />
          </div>
          <div>
            <label className="block text-xs font-medium text-slate-500 mb-1">Shift</label>
            <select
    value={shift}
    onChange={(e) => setShift(e.target.value)}
    className="px-2 py-1 border border-slate-300 rounded-md text-sm"
    data-testid="select-shift"
  >
              {
    /* Values must match what the DieselTracker parser writes
       (see SHIFT_OPTIONS in DieselTracker.tsx). The API does
       exact-equality, so "Day" alone would silently match no
       rows. */
  }
              <option value="All">All</option>
              <option value="Day / Shift A">Day / Shift A</option>
              <option value="Night / Shift B">Night / Shift B</option>
            </select>
          </div>
          <div className="flex flex-wrap gap-2 ml-auto">
            <Chip label="This Month" onClick={() => {
    setFrom(startOfMonthIso());
    setTo(todayIso());
  }} />
            <Chip label="Last 7 Days" onClick={() => {
    setFrom(daysAgoIso(6));
    setTo(todayIso());
  }} />
            <Chip label="Last 30 Days" onClick={() => {
    setFrom(daysAgoIso(29));
    setTo(todayIso());
  }} />
            <Chip label="Last Month" onClick={() => {
    setFrom(startOfLastMonthIso());
    setTo(endOfLastMonthIso());
  }} />
          </div>
        </div>

        {err && <div className="bg-rose-50 border border-rose-200 text-rose-700 px-3 py-2 rounded-md text-sm">{err}</div>}

        <div className="grid grid-cols-[260px_1fr] gap-4">
          <ReportNav items={navItems} active={view} onPick={setView} />

          <div>
            {
    /* Persistent Performance Snapshot */
  }
            <div className="bg-white rounded-lg border border-slate-200 overflow-hidden">
              <div className="flex items-center justify-between px-4 py-2 bg-slate-50 border-b border-slate-200">
                <div className="text-[11px] font-semibold tracking-wider text-slate-500 uppercase">
                  Performance Snapshot · {fmtDateShort(from)} → {fmtDateShort(to)}
                </div>
                <div className="text-xs text-slate-500">
                  {totals?.totalIssues ?? 0} issue(s) · {totals?.distinctDays ?? 0} days
                </div>
              </div>
              <div className="flex divide-x divide-slate-100">
                <SnapshotTile
    label="Total Litres"
    primary={fmtNum(totalLitres, 2)}
    secondary={`${totals?.totalIssues ?? 0} issue(s)`}
    tone="amber"
  />
                <SnapshotTile
    label="Fleet KMPL"
    primary={fleet.kmpl != null ? fmtNum(fleet.kmpl, 2) : "\u2014"}
    secondary={`${fleet.vehicleCount} vehicle(s) tracked`}
    tone="indigo"
  />
                <SnapshotTile
    label="Fleet L/hr"
    primary={fleet.lphr != null ? fmtNum(fleet.lphr, 2) : "\u2014"}
    secondary={`${fleet.equipmentCount} machine(s) tracked`}
    tone="rose"
  />
                <SnapshotTile
    label="Equipment Count"
    primary={String(totals?.distinctEquipment ?? 0)}
    secondary={`${totals?.distinctOperators ?? 0} operator(s)`}
    tone="emerald"
  />
                <SnapshotTile
    label="Green Flags"
    primary={String(flagCounts.green)}
    secondary={flagCounts.custom > 0 ? `default ${DEFAULT_LPHR_RANGE.lo}\u2013${DEFAULT_LPHR_RANGE.hi} L/hr \xB7 ${flagCounts.custom} on custom` : `L/hr \u2264 ${DEFAULT_LPHR_RANGE.lo} (efficient)`}
    tone="emerald"
  />
                <SnapshotTile
    label="Red Flags"
    primary={String(flagCounts.red)}
    secondary={flagCounts.custom > 0 ? `default ${DEFAULT_LPHR_RANGE.lo}\u2013${DEFAULT_LPHR_RANGE.hi} L/hr \xB7 ${flagCounts.custom} on custom` : `L/hr > ${DEFAULT_LPHR_RANGE.hi} (over-consuming)`}
    tone="rose"
  />
              </div>
            </div>

            {loading && summary === null ? <LoadingSkeleton /> : <>
                {view === "equipment" && <EquipmentView
    enriched={enriched}
    totalLitres={totalLitres}
    ranges={ranges}
    onRangeChange={handleRangeChange}
  />}
                {view === "costing" && <CostingView
    enriched={enriched}
    production={production}
    onProductionChange={handleProductionChange}
    pricePerLitre={pricePerLitre}
    onPriceChange={handlePriceChange}
  />}
                {view === "consumption" && <ConsumptionReportView
    rows={consumptionRows}
    dieselMap={dieselMap}
    onDieselChange={handleDieselChange}
    loading={consumptionLoading}
    err={consumptionErr}
    from={from}
    to={to}
  />}
              </>}

            {!loading && summary !== null && byEquipment.length === 0 && !err && <div className="mt-6 bg-white rounded-lg border border-dashed border-slate-300 p-10 text-center">
                <div className="text-sm text-slate-500">
                  No diesel issues in this date range. Push some rows from the Diesel Tracker
                  Issue mode (the parser dual-writes to this database on every push).
                </div>
              </div>}
          </div>
        </div>
      </div>
    </div>;
}
function RangeCell({ value, defaultValue, placeholder, onCommit, testId }) {
  const [editing, setEditing] = useState(false);
  const [draft, setDraft] = useState("");
  const inputRef = useRef(null);
  function startEdit() {
    setDraft(value !== null ? String(value) : "");
    setEditing(true);
  }
  useEffect(() => {
    if (editing && inputRef.current) {
      inputRef.current.focus();
      inputRef.current.select();
    }
  }, [editing]);
  function commit() {
    const trimmed = draft.trim();
    if (!trimmed) {
      onCommit(null);
    } else {
      const n = Number(trimmed);
      onCommit(Number.isFinite(n) ? n : value);
    }
    setEditing(false);
  }
  function cancel() {
    setEditing(false);
  }
  if (editing) {
    return <input
      ref={inputRef}
      value={draft}
      onChange={(e) => setDraft(e.target.value)}
      onBlur={commit}
      onKeyDown={(e) => {
        if (e.key === "Enter") {
          e.preventDefault();
          commit();
        }
        if (e.key === "Escape") {
          e.preventDefault();
          cancel();
        }
      }}
      className="w-14 px-1.5 py-0.5 text-xs border border-amber-400 rounded focus:outline-none focus:ring-1 focus:ring-amber-400 tabular-nums text-right"
      data-testid={testId}
    />;
  }
  return <button
    type="button"
    onClick={startEdit}
    title="Click to set threshold"
    className="min-w-[3rem] text-right px-1.5 py-0.5 text-xs rounded hover:bg-amber-50 hover:text-amber-700 tabular-nums text-slate-500 cursor-pointer"
    data-testid={testId}
  >
      {value !== null ? fmtNum(value, 2) : defaultValue != null ? <span
    className="text-slate-400 italic"
    title="Default threshold (no per-equipment override) — click to set your own"
  >
          {fmtNum(defaultValue, 2)}
        </span> : <span className="opacity-40">{placeholder}</span>}
    </button>;
}
function StatusFlag({ flag, actual, range, metricLabel }) {
  if (!flag) {
    return <span className="text-slate-300 text-xs">—</span>;
  }
  const config = {
    green: {
      dot: "bg-emerald-500",
      text: "text-emerald-700",
      label: "OK",
      title: `${metricLabel} ${fmtNum(actual, 2)} is below lower threshold ${fmtNum(range?.lo ?? null, 2)} \u2014 efficient`
    },
    amber: {
      dot: "bg-amber-400",
      text: "text-amber-700",
      label: "Normal",
      title: `${metricLabel} ${fmtNum(actual, 2)} is within ${fmtNum(range?.lo ?? null, 2)}\u2013${fmtNum(range?.hi ?? null, 2)}`
    },
    red: {
      dot: "bg-red-500",
      text: "text-red-700",
      label: "HIGH",
      title: `${metricLabel} ${fmtNum(actual, 2)} exceeds upper threshold ${fmtNum(range?.hi ?? null, 2)} \u2014 over-consuming`
    }
  }[flag];
  return <span className={`inline-flex items-center gap-1 text-xs font-semibold ${config.text}`} title={config.title}>
      <span className={`inline-block w-2 h-2 rounded-full ${config.dot} shrink-0`} />
      {config.label}
    </span>;
}
function EquipmentView({ enriched, totalLitres, ranges, onRangeChange }) {
  return <>
      <SectionHeader
    title="Equipment-wise Consumption"
    subtitle="KMPL = km driven ÷ litres issued (in window). L/hr = litres issued ÷ hours run. Click Safe Min / Safe Max to set thresholds — saved locally."
    tone="amber"
  />
      <div className="bg-white rounded-lg border border-slate-200 overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full text-sm">
            <thead className="bg-slate-50">
              <tr className="text-left">
                <th className="px-4 py-2 font-semibold text-slate-700">Equipment</th>
                <th className="px-4 py-2 font-semibold text-slate-700">Type</th>
                <th className="px-4 py-2 font-semibold text-slate-700 text-right">Issues</th>
                <th className="px-4 py-2 font-semibold text-slate-700 text-right">Litres</th>
                <th className="px-4 py-2 font-semibold text-slate-700">Share</th>
                <th className="px-4 py-2 font-semibold text-slate-700 text-right">KM Δ</th>
                <th className="px-4 py-2 font-semibold text-slate-700 text-right">KMPL</th>
                <th className="px-4 py-2 font-semibold text-slate-700 text-right">HMR Δ</th>
                <th className="px-4 py-2 font-semibold text-slate-700 text-right">L/hr</th>
                <th className="px-4 py-2 font-semibold text-slate-700 text-right" title="Safe consumption lower threshold — click cell to set">
                  Safe Min
                </th>
                <th className="px-4 py-2 font-semibold text-slate-700 text-right" title="Safe consumption upper threshold — click cell to set">
                  Safe Max
                </th>
                <th className="px-4 py-2 font-semibold text-slate-700">Status</th>
                <th className="px-4 py-2 font-semibold text-slate-700">Last Seen</th>
              </tr>
            </thead>
            <tbody>
              {enriched.map(({ row, derived }) => {
    const primary = derived.lphr ?? derived.kmpl ?? null;
    const metricLabel = derived.lphr != null ? "L/hr" : "KMPL";
    const rng = effectiveRange(row.equipment, ranges, derived.lphr != null);
    const flag = getFlag(primary, rng);
    const userOverride = ranges[row.equipment];
    const isMachine = derived.lphr != null;
    const rowBg = flag === "red" ? "bg-red-50/60" : flag === "green" ? "bg-emerald-50/60" : "";
    return <tr
      key={row.equipment}
      className={`border-t border-slate-100 ${rowBg}`}
      data-testid={`row-${row.equipment}`}
    >
                    <td className="px-4 py-2 font-medium text-slate-900">{row.equipment}</td>
                    <td className="px-4 py-2">
                      <TypeBadge type={derived.type} />
                    </td>
                    <td className="px-4 py-2 text-right tabular-nums">{row.issues}</td>
                    <td className="px-4 py-2 text-right tabular-nums">{fmtNum(row.totalLitres, 2)}</td>
                    <td className="px-4 py-2">
                      <ShareBar value={row.totalLitres} total={totalLitres} tone="amber" />
                    </td>
                    <td className="px-4 py-2 text-right tabular-nums text-slate-600">
                      {derived.kmDelta != null && derived.kmDelta > 0 ? fmtNum(derived.kmDelta, 0) : "\u2014"}
                    </td>
                    <td className="px-4 py-2 text-right tabular-nums font-semibold text-indigo-700">
                      {derived.kmpl != null ? fmtNum(derived.kmpl, 2) : "\u2014"}
                    </td>
                    <td className="px-4 py-2 text-right tabular-nums text-slate-600">
                      {derived.hmrDelta != null && derived.hmrDelta > 0 ? fmtNum(derived.hmrDelta, 1) : "\u2014"}
                    </td>
                    <td className="px-4 py-2 text-right tabular-nums font-semibold text-rose-700">
                      {derived.lphr != null ? fmtNum(derived.lphr, 2) : "\u2014"}
                    </td>
                    <td className="px-4 py-2 text-right">
                      <RangeCell
      value={userOverride?.lo ?? null}
      defaultValue={isMachine ? DEFAULT_LPHR_RANGE.lo : null}
      placeholder="lo"
      onCommit={(v) => onRangeChange(row.equipment, "lo", v)}
      testId={`range-lo-${row.equipment}`}
    />
                    </td>
                    <td className="px-4 py-2 text-right">
                      <RangeCell
      value={userOverride?.hi ?? null}
      defaultValue={isMachine ? DEFAULT_LPHR_RANGE.hi : null}
      placeholder="hi"
      onCommit={(v) => onRangeChange(row.equipment, "hi", v)}
      testId={`range-hi-${row.equipment}`}
    />
                    </td>
                    <td className="px-4 py-2">
                      <StatusFlag flag={flag} actual={primary} range={rng} metricLabel={metricLabel} />
                    </td>
                    <td className="px-4 py-2 text-slate-500">{row.lastSeen ? fmtDateShort(row.lastSeen) : "\u2014"}</td>
                  </tr>;
  })}
            </tbody>
          </table>
        </div>
        {enriched.length > 0 && <div className="px-4 py-2 border-t border-slate-100 bg-slate-50 text-xs text-slate-500">
            Safe Min / Safe Max: click any cell to set a threshold for that equipment. Flag applies to L/hr for machines, KMPL for vehicles.
            Green = below lower bound (efficient). Amber = within range. Red = above upper bound.
            Thresholds are saved in your browser.
          </div>}
      </div>
    </>;
}
function LoadingSkeleton() {
  return <div className="mt-6">
      <div className="h-7 w-64 bg-slate-200 rounded animate-pulse mb-2" />
      <div className="h-4 w-96 bg-slate-100 rounded animate-pulse mb-4" />
      <div className="bg-white rounded-lg border border-slate-200 overflow-hidden">
        <div className="grid grid-cols-10 gap-2 px-4 py-3 bg-slate-50">
          {Array.from({ length: 10 }).map((_, i) => <div key={i} className="h-3 bg-slate-200 rounded animate-pulse" />)}
        </div>
        {Array.from({ length: 4 }).map((_, r) => <div key={r} className="grid grid-cols-10 gap-2 px-4 py-3 border-t border-slate-100">
            {Array.from({ length: 10 }).map((_2, c) => <div key={c} className="h-3 bg-slate-100 rounded animate-pulse" />)}
          </div>)}
      </div>
    </div>;
}
function CostingView({ enriched, production, onProductionChange, pricePerLitre, onPriceChange }) {
  const [priceEditing, setPriceEditing] = useState(false);
  const [priceDraft, setPriceDraft] = useState("");
  const priceRef = useRef(null);
  useEffect(() => {
    if (priceEditing && priceRef.current) {
      priceRef.current.focus();
      priceRef.current.select();
    }
  }, [priceEditing]);
  function commitPrice() {
    const n = Number(priceDraft.trim());
    onPriceChange(Number.isFinite(n) && n > 0 ? n : pricePerLitre);
    setPriceEditing(false);
  }
  const totals = useMemo(() => {
    let totalL = 0, totalMT = 0, rowsWithData = 0;
    for (const { row } of enriched) {
      const mt = production[row.equipment] ?? null;
      totalL += row.totalLitres;
      if (mt && mt > 0) {
        totalMT += mt;
        rowsWithData++;
      }
    }
    const lPerMT = totalMT > 0 ? totalL / totalMT : null;
    const rsPerMT = lPerMT != null && pricePerLitre != null ? lPerMT * pricePerLitre : null;
    const totalRs = pricePerLitre != null ? totalL * pricePerLitre : null;
    return { totalL, totalMT, lPerMT, rsPerMT, totalRs, rowsWithData };
  }, [enriched, production, pricePerLitre]);
  return <>
      {
    /* Purchase rate strip */
  }
      <div className="bg-white rounded-lg border border-slate-200 p-4 flex flex-wrap items-center gap-6">
        <div>
          <div className="text-xs text-slate-500 font-medium mb-0.5">Average Purchase Rate</div>
          {priceEditing ? <div className="flex items-center gap-1">
              <span className="text-sm text-slate-500">₹</span>
              <input
    ref={priceRef}
    type="number"
    min={0}
    step={0.01}
    value={priceDraft}
    onChange={(e) => setPriceDraft(e.target.value)}
    onBlur={commitPrice}
    onKeyDown={(e) => {
      if (e.key === "Enter") commitPrice();
      if (e.key === "Escape") setPriceEditing(false);
    }}
    className="w-24 border border-indigo-400 rounded px-2 py-0.5 text-sm font-semibold focus:outline-none focus:ring-1 focus:ring-indigo-400"
  />
              <span className="text-xs text-slate-400">/L</span>
            </div> : <button
    onClick={() => {
      setPriceDraft(pricePerLitre != null ? String(pricePerLitre) : "");
      setPriceEditing(true);
    }}
    className="text-lg font-bold text-indigo-700 hover:underline cursor-pointer"
  >
              {pricePerLitre != null ? `\u20B9 ${fmtNum(pricePerLitre, 2)}/L` : <span className="text-slate-400 text-sm">Click to set price</span>}
            </button>}
        </div>
        {totals.rowsWithData > 0 && <>
            <div className="border-l border-slate-200 pl-6">
              <div className="text-xs text-slate-500 font-medium">Fleet L/MT</div>
              <div className="text-lg font-bold text-slate-800">{totals.lPerMT != null ? fmtNum(totals.lPerMT, 3) : "\u2014"}</div>
            </div>
            <div className="border-l border-slate-200 pl-6">
              <div className="text-xs text-slate-500 font-medium">Fleet Rs/MT</div>
              <div className="text-lg font-bold text-rose-700">{totals.rsPerMT != null ? `\u20B9 ${fmtNum(totals.rsPerMT, 2)}` : "\u2014"}</div>
            </div>
            <div className="border-l border-slate-200 pl-6">
              <div className="text-xs text-slate-500 font-medium">Total Diesel Spend</div>
              <div className="text-lg font-bold text-slate-700">{totals.totalRs != null ? `\u20B9 ${fmtNum(totals.totalRs, 0)}` : "\u2014"}</div>
            </div>
          </>}
      </div>

      {
    /* Per-equipment table */
  }
      <div className="bg-white rounded-lg border border-slate-200 overflow-hidden">
        <div className="px-4 py-3 border-b border-slate-100 flex items-center justify-between">
          <div>
            <div className="text-sm font-semibold text-slate-800">Production Costing — per Equipment</div>
            <div className="text-xs text-slate-500 mt-0.5">
              Enter Production (MT) per equipment. Formula: L/MT = Litres ÷ MT · Rs/MT = L/MT × Price.
            </div>
          </div>
        </div>
        <div className="overflow-x-auto">
          <table className="w-full text-sm">
            <thead>
              <tr className="bg-slate-50 border-b border-slate-100 text-xs font-semibold text-slate-500 uppercase tracking-wider">
                <th className="px-4 py-2 text-left">Equipment</th>
                <th className="px-4 py-2 text-right">Issues</th>
                <th className="px-4 py-2 text-right">Total Litres</th>
                <th className="px-4 py-2 text-right">Production MT <span className="font-normal normal-case text-[10px]">(click to edit)</span></th>
                <th className="px-4 py-2 text-right text-indigo-700">L / MT</th>
                <th className="px-4 py-2 text-right text-rose-700">Rs / MT</th>
                <th className="px-4 py-2 text-right text-slate-500">Total Rs</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-50">
              {enriched.map(({ row, derived }) => {
    const mt = production[row.equipment] ?? null;
    const lPerMT = mt && mt > 0 ? row.totalLitres / mt : null;
    const rsPerMT = lPerMT != null && pricePerLitre != null ? lPerMT * pricePerLitre : null;
    const totalRs = pricePerLitre != null ? row.totalLitres * pricePerLitre : null;
    return <CostingRow
      key={row.equipment}
      row={row}
      derived={derived}
      mt={mt}
      lPerMT={lPerMT}
      rsPerMT={rsPerMT}
      totalRs={totalRs}
      onMTChange={(v) => onProductionChange(row.equipment, v)}
    />;
  })}
            </tbody>
            {totals.rowsWithData > 0 && <tfoot className="border-t-2 border-slate-200 bg-slate-50">
                <tr>
                  <td className="px-4 py-2 font-bold text-slate-700" colSpan={2}>Fleet Total</td>
                  <td className="px-4 py-2 text-right font-bold tabular-nums">{fmtNum(totals.totalL, 2)} L</td>
                  <td className="px-4 py-2 text-right font-bold tabular-nums">{fmtNum(totals.totalMT, 0)} MT</td>
                  <td className="px-4 py-2 text-right font-bold tabular-nums text-indigo-700">
                    {totals.lPerMT != null ? fmtNum(totals.lPerMT, 3) : "\u2014"}
                  </td>
                  <td className="px-4 py-2 text-right font-bold tabular-nums text-rose-700">
                    {totals.rsPerMT != null ? `\u20B9 ${fmtNum(totals.rsPerMT, 2)}` : "\u2014"}
                  </td>
                  <td className="px-4 py-2 text-right font-bold tabular-nums text-slate-500">
                    {totals.totalRs != null ? `\u20B9 ${fmtNum(totals.totalRs, 0)}` : "\u2014"}
                  </td>
                </tr>
              </tfoot>}
          </table>
        </div>
      </div>
    </>;
}
function CostingRow({ row, derived, mt, lPerMT, rsPerMT, totalRs, onMTChange }) {
  const [editing, setEditing] = useState(false);
  const [draft, setDraft] = useState("");
  const inputRef = useRef(null);
  useEffect(() => {
    if (editing && inputRef.current) {
      inputRef.current.focus();
      inputRef.current.select();
    }
  }, [editing]);
  function commit() {
    const trimmed = draft.trim();
    if (!trimmed) onMTChange(null);
    else {
      const n = Number(trimmed);
      onMTChange(Number.isFinite(n) && n > 0 ? n : mt);
    }
    setEditing(false);
  }
  return <tr className="hover:bg-slate-50 transition-colors">
      <td className="px-4 py-2">
        <div className="font-medium text-slate-800">{row.equipment}</div>
        <TypeBadge type={derived.type} />
      </td>
      <td className="px-4 py-2 text-right tabular-nums text-slate-600">{row.issues}</td>
      <td className="px-4 py-2 text-right tabular-nums font-medium">{fmtNum(row.totalLitres, 2)} L</td>
      <td className="px-4 py-2 text-right">
        {editing ? <input
    ref={inputRef}
    type="number"
    min={0}
    step={1}
    value={draft}
    onChange={(e) => setDraft(e.target.value)}
    onBlur={commit}
    onKeyDown={(e) => {
      if (e.key === "Enter") commit();
      if (e.key === "Escape") setEditing(false);
    }}
    className="w-28 border border-indigo-400 rounded px-2 py-0.5 text-right text-sm focus:outline-none focus:ring-1 focus:ring-indigo-400"
  /> : <button
    onClick={() => {
      setDraft(mt != null ? String(mt) : "");
      setEditing(true);
    }}
    className={`tabular-nums hover:underline cursor-pointer ${mt != null ? "font-semibold text-slate-800" : "text-slate-400 text-xs italic"}`}
  >
            {mt != null ? `${fmtNum(mt, 0)} MT` : "\u2014 enter MT"}
          </button>}
      </td>
      <td className="px-4 py-2 text-right tabular-nums font-semibold text-indigo-700">
        {lPerMT != null ? fmtNum(lPerMT, 3) : "\u2014"}
      </td>
      <td className="px-4 py-2 text-right tabular-nums font-semibold text-rose-700">
        {rsPerMT != null ? `\u20B9 ${fmtNum(rsPerMT, 2)}` : "\u2014"}
      </td>
      <td className="px-4 py-2 text-right tabular-nums text-slate-500">
        {totalRs != null ? `\u20B9 ${fmtNum(totalRs, 0)}` : "\u2014"}
      </td>
    </tr>;
}
function TypeBadge({ type }) {
  const cls = {
    vehicle: "bg-indigo-50 text-indigo-700 border-indigo-200",
    equipment: "bg-rose-50 text-rose-700 border-rose-200",
    "vehicle+equipment": "bg-purple-50 text-purple-700 border-purple-200",
    "\u2014": "bg-slate-50 text-slate-500 border-slate-200"
  }[type];
  return <span className={`text-[11px] font-medium px-2 py-0.5 rounded-full border ${cls}`}>{type}</span>;
}
function ConsumptionReportView({
  rows,
  dieselMap,
  onDieselChange,
  loading,
  err,
  from,
  to
}) {
  const totals = useMemo(() => {
    let totalDiesel = 0;
    let totalHrs = 0;
    let totalKm = 0;
    let dieselFilled = 0;
    for (const r of rows) {
      const runningHrs = r.openingHmrFirst != null && r.closingHmrLast != null ? Math.max(0, r.closingHmrLast - r.openingHmrFirst) : null;
      const runningKm = r.openingKmFirst != null && r.closingKmLast != null ? Math.max(0, r.closingKmLast - r.openingKmFirst) : null;
      const td = dieselMap[r.equipment] ?? null;
      if (td != null && td > 0) {
        totalDiesel += td;
        dieselFilled += 1;
        if (runningHrs != null) totalHrs += runningHrs;
        if (runningKm != null) totalKm += runningKm;
      }
    }
    return {
      totalDiesel,
      totalHrs,
      totalKm,
      dieselFilled,
      fleetLphr: totalDiesel > 0 && totalHrs > 0 ? totalDiesel / totalHrs : null,
      fleetKmpl: totalDiesel > 0 && totalKm > 0 ? totalKm / totalDiesel : null
    };
  }, [rows, dieselMap]);
  return <>
      <SectionHeader
    title="Diesel Consumption Report"
    subtitle={`Running hours / km derived from Equipment Log (${fmtDateShort(from)} \u2192 ${fmtDateShort(to)}). Total Diesel is manual for now \u2014 click the cell to enter litres. Saved locally per date range.`}
    tone="amber"
  />

      {err && <div className="mb-3 bg-rose-50 border border-rose-200 text-rose-700 px-3 py-2 rounded-md text-sm">
          {err}
        </div>}

      {
    /* Totals strip — fleet roll-up using only equipments that have a
       Total Diesel value entered. Mirrors the headline KPI tiles but
       scoped to the consumption report's own data. */
  }
      <div className="mb-3 bg-white rounded-lg border border-slate-200 overflow-hidden">
        <div className="px-4 py-2 bg-slate-50 border-b border-slate-200 text-[11px] font-semibold tracking-wider text-slate-500 uppercase">
          Totals · {totals.dieselFilled} of {rows.length} equipment(s) with diesel filled in
        </div>
        <div className="flex divide-x divide-slate-100">
          <SnapshotTile label="Total Diesel" primary={fmtNum(totals.totalDiesel, 2)} secondary="Ltr (manual)" tone="amber" />
          <SnapshotTile label="Total Running Hrs" primary={fmtNum(totals.totalHrs, 2)} secondary="HMR Δ summed" tone="rose" />
          <SnapshotTile label="Total Running KMs" primary={fmtNum(totals.totalKm, 2)} secondary="KM Δ summed" tone="indigo" />
          <SnapshotTile label="Fleet Ltr/Hr" primary={totals.fleetLphr != null ? fmtNum(totals.fleetLphr, 2) : "\u2014"} tone="emerald" />
          <SnapshotTile label="Fleet Km/lts" primary={totals.fleetKmpl != null ? fmtNum(totals.fleetKmpl, 2) : "\u2014"} tone="sky" />
        </div>
      </div>

      <div className="bg-white rounded-lg border border-slate-200 overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full text-sm">
            <thead className="bg-slate-50">
              <tr className="text-left">
                <th className="px-3 py-2 font-semibold text-slate-700 text-right">Sl. No</th>
                <th className="px-3 py-2 font-semibold text-slate-700">Equipment Name</th>
                <th className="px-3 py-2 font-semibold text-slate-700 text-right">Opening HMR</th>
                <th className="px-3 py-2 font-semibold text-slate-700 text-right">Closing HMR</th>
                <th className="px-3 py-2 font-semibold text-slate-700 text-right">Running Hrs</th>
                <th className="px-3 py-2 font-semibold text-slate-700 text-right">Opening KM</th>
                <th className="px-3 py-2 font-semibold text-slate-700 text-right">Closing KM</th>
                <th className="px-3 py-2 font-semibold text-slate-700 text-right">Running KMs</th>
                <th className="px-3 py-2 font-semibold text-slate-700 text-right" title="Click cell to enter litres for this equipment in the date range">
                  Total Diesel
                </th>
                <th className="px-3 py-2 font-semibold text-slate-700 text-right">Ltr/Hr</th>
                <th className="px-3 py-2 font-semibold text-slate-700 text-right">Km/lts</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {loading && rows.length === 0 ? <tr>
                  <td className="px-3 py-6 text-center text-slate-400 text-xs" colSpan={11}>
                    Loading…
                  </td>
                </tr> : rows.length === 0 ? <tr>
                  <td className="px-3 py-6 text-center text-slate-500 text-xs" colSpan={11}>
                    No Equipment Log rows in this date range. Push from the Equipment Log
                    artifact (the "Push to Sheet" button now also dual-writes to this DB).
                  </td>
                </tr> : rows.map((r, i) => <ConsumptionRow
    key={r.equipment}
    index={i}
    row={r}
    dieselValue={dieselMap[r.equipment] ?? null}
    onDieselChange={onDieselChange}
  />)}
            </tbody>
          </table>
        </div>
      </div>
    </>;
}
function ConsumptionRow({ index, row, dieselValue, onDieselChange }) {
  const runningHrs = row.openingHmrFirst != null && row.closingHmrLast != null ? Math.max(0, row.closingHmrLast - row.openingHmrFirst) : null;
  const runningKm = row.openingKmFirst != null && row.closingKmLast != null ? Math.max(0, row.closingKmLast - row.openingKmFirst) : null;
  const lphr = dieselValue != null && dieselValue > 0 && runningHrs != null && runningHrs > 0 ? dieselValue / runningHrs : null;
  const kmpl = dieselValue != null && dieselValue > 0 && runningKm != null && runningKm > 0 ? runningKm / dieselValue : null;
  const hrsSumHint = runningHrs != null && row.sumRunningHours != null && Math.abs(row.sumRunningHours - runningHrs) > 0.5 ? `\u03A3 ${fmtNum(row.sumRunningHours, 2)}` : null;
  const kmSumHint = runningKm != null && row.sumRunningKm != null && Math.abs(row.sumRunningKm - runningKm) > 0.5 ? `\u03A3 ${fmtNum(row.sumRunningKm, 2)}` : null;
  const handleCommit = useCallback(
    (v) => onDieselChange(row.equipment, v),
    [row.equipment, onDieselChange]
  );
  return <tr className="hover:bg-slate-50">
      <td className="px-3 py-2 text-right tabular-nums text-slate-500">{index + 1}</td>
      <td className="px-3 py-2 font-medium text-slate-800">
        {row.equipment}
        <div className="text-[10px] text-slate-400 font-normal">
          {row.entries} entries · {row.distinctDays} day(s)
        </div>
      </td>
      <td className="px-3 py-2 text-right tabular-nums text-slate-600">{fmtNum(row.openingHmrFirst, 2)}</td>
      <td className="px-3 py-2 text-right tabular-nums text-slate-600">{fmtNum(row.closingHmrLast, 2)}</td>
      <td className="px-3 py-2 text-right tabular-nums font-semibold text-rose-700">
        {fmtNum(runningHrs, 2)}
        {hrsSumHint && <div className="text-[10px] text-slate-400 font-normal" title="Sum of per-row Running Hours disagrees with (Closing − Opening) — likely a data-entry typo on an opening reading.">
            {hrsSumHint}
          </div>}
      </td>
      <td className="px-3 py-2 text-right tabular-nums text-slate-600">{fmtNum(row.openingKmFirst, 2)}</td>
      <td className="px-3 py-2 text-right tabular-nums text-slate-600">{fmtNum(row.closingKmLast, 2)}</td>
      <td className="px-3 py-2 text-right tabular-nums font-semibold text-indigo-700">
        {fmtNum(runningKm, 2)}
        {kmSumHint && <div className="text-[10px] text-slate-400 font-normal" title="Sum of per-row Running KMs disagrees with (Closing − Opening) — likely a data-entry typo on an opening reading.">
            {kmSumHint}
          </div>}
      </td>
      <td className="px-3 py-2 text-right">
        <DieselCell value={dieselValue} onCommit={handleCommit} testId={`diesel-${row.equipment}`} />
      </td>
      <td className="px-3 py-2 text-right tabular-nums font-semibold text-emerald-700">
        {lphr != null ? fmtNum(lphr, 2) : <span className="text-slate-300">—</span>}
      </td>
      <td className="px-3 py-2 text-right tabular-nums font-semibold text-sky-700">
        {kmpl != null ? fmtNum(kmpl, 2) : <span className="text-slate-300">—</span>}
      </td>
    </tr>;
}
function DieselCell({ value, onCommit, testId }) {
  const [editing, setEditing] = useState(false);
  const [draft, setDraft] = useState("");
  const inputRef = useRef(null);
  function startEdit() {
    setDraft(value !== null ? String(value) : "");
    setEditing(true);
  }
  useEffect(() => {
    if (editing && inputRef.current) {
      inputRef.current.focus();
      inputRef.current.select();
    }
  }, [editing]);
  function commit() {
    const trimmed = draft.trim();
    if (!trimmed) {
      onCommit(null);
    } else {
      const n = Number(trimmed.replace(/,/g, ""));
      onCommit(Number.isFinite(n) ? n : value);
    }
    setEditing(false);
  }
  if (editing) {
    return <input
      ref={inputRef}
      value={draft}
      onChange={(e) => setDraft(e.target.value)}
      onBlur={commit}
      onKeyDown={(e) => {
        if (e.key === "Enter") {
          e.preventDefault();
          commit();
        }
        if (e.key === "Escape") {
          e.preventDefault();
          setEditing(false);
        }
      }}
      className="w-20 px-1.5 py-0.5 text-xs border border-amber-400 rounded focus:outline-none focus:ring-1 focus:ring-amber-400 tabular-nums text-right"
      data-testid={testId}
    />;
  }
  return <button
    type="button"
    onClick={startEdit}
    title="Click to enter total diesel litres for this equipment in the selected date range"
    className="min-w-[4rem] text-right px-1.5 py-0.5 text-xs rounded hover:bg-amber-50 hover:text-amber-700 tabular-nums font-semibold text-amber-700 cursor-pointer"
    data-testid={testId}
  >
      {value !== null ? fmtNum(value, 2) : <span className="opacity-40 font-normal text-slate-400">click to add</span>}
    </button>;
}
