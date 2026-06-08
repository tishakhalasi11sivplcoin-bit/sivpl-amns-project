import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { dispatchLogApi } from "../../api/client";
import { todayDateIso, isoToDdMmYyyy, sheetTabFromIso, minutesToHhmm, csvEscape, downloadCsv } from "./utils";
import { parseDispatchChat, recomputePerVehicle, toApiRow } from "./parser";
import {
  loadDrivers,
  saveDrivers,
  loadAliases,
  saveAliases,
  normalizeDriverName
} from "./drivers";
const GS_URL_KEY = "dispatchTracker.googleSheetUrl";
const DRAFT_KEY = "dispatchTracker.draftRows";
function DispatchParser() {
  const [inputText, setInputText] = useState("");
  const [dateIso, setDateIso] = useState(todayDateIso());
  const [rows, setRows] = useState([]);
  const [gsUrl, setGsUrl] = useState("");
  const [showSetup, setShowSetup] = useState(false);
  const [showDrivers, setShowDrivers] = useState(false);
  const [drivers, setDrivers] = useState([]);
  const [aliases, setAliases] = useState({});
  const [normFlags, setNormFlags] = useState({});
  const [pushing, setPushing] = useState(false);
  const [toast, setToast] = useState(null);
  const iframeRef = useRef(null);
  const formRef = useRef(null);
  const pushingRef = useRef(false);
  useEffect(() => {
    try {
      setGsUrl(localStorage.getItem(GS_URL_KEY) ?? "");
      setDrivers(loadDrivers());
      setAliases(loadAliases());
      const draft = localStorage.getItem(DRAFT_KEY);
      if (draft) {
        const { date, rows: r } = JSON.parse(draft);
        if (date) setDateIso(date);
        if (Array.isArray(r) && r.length) setRows(r);
      }
    } catch {
    }
  }, []);
  useEffect(() => {
    try {
      if (rows.length) localStorage.setItem(DRAFT_KEY, JSON.stringify({ date: dateIso, rows }));
      else localStorage.removeItem(DRAFT_KEY);
    } catch {
    }
  }, [rows, dateIso]);
  const flashToast = (text, kind = "ok") => {
    setToast({ text, kind });
    window.setTimeout(() => setToast(null), 3500);
  };
  const handleParse = useCallback(() => {
    const out = parseDispatchChat(inputText, dateIso);
    const flags = {};
    let normCount = 0;
    let warnCount = 0;
    out.forEach((r, i) => {
      const res = normalizeDriverName(r.driverName, drivers, aliases);
      if (res.canonical !== r.driverName) {
        r.driverName = res.canonical;
        normCount++;
      }
      flags[i] = res.confidence;
      if (res.confidence === "ambiguous" || res.confidence === "unknown") warnCount++;
    });
    setRows(out);
    setNormFlags(flags);
    const msg = `${out.length} trip${out.length === 1 ? "" : "s"} parsed` + (normCount ? ` \xB7 ${normCount} driver name${normCount === 1 ? "" : "s"} corrected` : "") + (warnCount ? ` \xB7 ${warnCount} need review \u26A0\uFE0F` : "");
    flashToast(msg, out.length ? "ok" : "err");
  }, [inputText, dateIso, drivers, aliases]);
  const updateRow = (i, patch) => {
    setRows((prev) => {
      const next = prev.map((r, k) => k === i ? { ...r, ...patch } : r);
      recomputePerVehicle(next);
      return next;
    });
  };
  const deleteRow = (i) => {
    setRows((prev) => {
      const next = prev.filter((_, k) => k !== i);
      recomputePerVehicle(next);
      return next;
    });
  };
  const addBlankRow = () => {
    setRows((prev) => [
      ...prev,
      {
        date: isoToDdMmYyyy(dateIso),
        shift: "DAY",
        time: "",
        tripNo: "",
        vehicleNo: "",
        materialSize: "",
        destination: "",
        remarks: "",
        nextTripTime: "",
        timeTakenMin: null,
        driverName: ""
      }
    ]);
  };
  const saveGsUrl = (v) => {
    setGsUrl(v);
    try {
      localStorage.setItem(GS_URL_KEY, v);
    } catch {
    }
  };
  const handlePush = useCallback(async () => {
    if (pushingRef.current) return;
    const url = gsUrl.trim();
    if (!url) {
      flashToast("No Google Sheet linked \u2014 open Setup first.", "err");
      setShowSetup(true);
      return;
    }
    if (!rows.length) {
      flashToast("Nothing to send \u2014 parse chat first.", "err");
      return;
    }
    const iframe = iframeRef.current;
    const form = formRef.current;
    if (!iframe || !form) return;
    const tabName = sheetTabFromIso(dateIso);
    const inp = form.querySelector('input[name="payload"]');
    if (inp) inp.value = JSON.stringify({ sheetTab: tabName, rows });
    form.action = url;
    pushingRef.current = true;
    setPushing(true);
    form.submit();
    const apiRows = rows.map((r) => toApiRow(r, dateIso));
    const dbWrite = dispatchLogApi.bulk(apiRows).then(() => "ok").catch((e) => `db-error: ${e?.response?.data?.error || e.message}`);
    const dbResult = await Promise.race([
      dbWrite,
      new Promise((res) => setTimeout(() => res("db-timeout"), 5e3))
    ]);
    pushingRef.current = false;
    setPushing(false);
    if (dbResult === "ok") {
      flashToast(`Pushed ${rows.length} rows to Sheet + DB`);
      try {
        localStorage.removeItem(DRAFT_KEY);
      } catch {
      }
    } else {
      flashToast(`Sheet OK, DB: ${dbResult}`, "err");
    }
  }, [gsUrl, rows, dateIso]);
  const handleExportCsv = () => {
    if (!rows.length) {
      flashToast("Nothing to export.", "err");
      return;
    }
    const headers = [
      "Date",
      "Shift",
      "Time",
      "Trip No",
      "Vehicle No",
      "Material Size",
      "Destination",
      "Remarks",
      "Next Trip Time",
      "Time Taken",
      "Driver's Name"
    ];
    const lines = [headers.map(csvEscape).join(",")];
    for (const r of rows) {
      lines.push([
        r.date,
        r.shift,
        r.time,
        r.tripNo,
        r.vehicleNo,
        r.materialSize,
        r.destination,
        r.remarks,
        r.nextTripTime,
        minutesToHhmm(r.timeTakenMin),
        r.driverName
      ].map(csvEscape).join(","));
    }
    downloadCsv(`dispatch_sheet_${dateIso}.csv`, lines);
  };
  const handleClear = () => {
    if (!confirm("Clear all parsed rows?")) return;
    setRows([]);
    setInputText("");
  };
  return <div>
      {
    /* Header — title row with icon + action buttons */
  }
      <header className="flex items-start justify-between mb-5 gap-4 flex-wrap">
        <div className="flex items-center gap-3">
          <div className="size-11 rounded-lg bg-orange-500 text-white grid place-items-center shrink-0">
            <svg className="size-6" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2"><path d="M14 18V6a2 2 0 0 0-2-2H4a2 2 0 0 0-2 2v11a1 1 0 0 0 1 1h2"/><path d="M15 18H9"/><path d="M19 18h2a1 1 0 0 0 1-1v-3.65a1 1 0 0 0-.22-.624l-3.48-4.35A1 1 0 0 0 17.52 8H14"/><circle cx="17" cy="18" r="2"/><circle cx="7" cy="18" r="2"/></svg>
          </div>
          <div>
            <h1 className="text-2xl font-bold text-slate-900 leading-tight">Dispatch Tracker</h1>
            <p className="text-sm text-slate-500 mt-0.5">Paste your dispatch WhatsApp chat → get a clean sheet.</p>
          </div>
        </div>
        <div className="flex gap-2 flex-wrap">
          <a
    href="/dispatch/reports"
    className="inline-flex items-center gap-1.5 rounded-md border border-indigo-300 bg-white text-indigo-700 px-3 py-1.5 text-sm hover:bg-indigo-50"
  >
            <svg className="size-4" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2"><path d="M3 3v18h18"/><path d="M7 16V9"/><path d="M11 16v-4"/><path d="M15 16V8"/></svg>
            Reports
          </a>
          <button
    onClick={() => setShowDrivers((s) => !s)}
    className="inline-flex items-center gap-1.5 rounded-md border border-slate-300 bg-white px-3 py-1.5 text-sm text-slate-700 hover:bg-slate-50"
  >
            <svg className="size-4" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2"><path d="M16 21v-2a4 4 0 0 0-4-4H6a4 4 0 0 0-4 4v2"/><circle cx="9" cy="7" r="4"/><path d="M22 21v-2a4 4 0 0 0-3-3.87"/><path d="M16 3.13a4 4 0 0 1 0 7.75"/></svg>
            Drivers ({drivers.length})
          </button>
          <button
    onClick={() => setShowSetup((s) => !s)}
    className="inline-flex items-center gap-1.5 rounded-md border border-slate-300 bg-white px-3 py-1.5 text-sm text-slate-700 hover:bg-slate-50"
  >
            <svg className="size-4" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2"><rect x="2" y="6" width="20" height="12" rx="2"/><path d="M6 12h.01M10 12h.01M14 12h.01M18 12h.01"/></svg>
            Connect Google Sheet
          </button>
        </div>
      </header>

      {
    /* Drivers master panel */
  }
      {showDrivers && <DriverPanel
    drivers={drivers}
    aliases={aliases}
    onChange={(d, a) => {
      setDrivers(d);
      saveDrivers(d);
      setAliases(a);
      saveAliases(a);
    }}
    onClose={() => setShowDrivers(false)}
  />}

      {
    /* Setup panel */
  }
      {showSetup && <div className="bg-white border border-slate-200 rounded-lg p-4 mb-4 shadow-sm">
          <label className="block text-sm font-medium text-slate-700 mb-1">
            Google Apps Script Web App URL
          </label>
          <input
    value={gsUrl}
    onChange={(e) => saveGsUrl(e.target.value)}
    placeholder="https://script.google.com/macros/s/.../exec"
    className="w-full border border-slate-300 rounded px-2 py-1.5 text-sm font-mono"
  />
          <p className="text-xs text-slate-500 mt-2">
            Deploy the included Apps Script as a Web App (Anyone access). The push will create
            a per-month tab like <code>Dispatch-{sheetTabFromIso(dateIso).replace("Dispatch-", "")}</code> automatically.
          </p>
        </div>}

      {
    /* Input panel */
  }
      <div className="bg-white border border-slate-200 rounded-xl p-5 mb-4 shadow-sm">
        <h2 className="text-base font-semibold text-slate-900 mb-4">Input</h2>
        <div className="mb-4">
          <label className="block text-xs font-medium text-slate-600 mb-1.5">Date</label>
          <div className="flex items-center gap-3 flex-wrap">
            <input
    type="date"
    value={dateIso}
    onChange={(e) => setDateIso(e.target.value)}
    className="border border-slate-300 rounded-md px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-orange-300"
  />
            <span className="text-xs text-slate-500">
              <span className="font-semibold text-slate-600">DAY</span> = 07:30 → 19:30 <span className="text-slate-300 mx-1">·</span>
              <span className="font-semibold text-slate-600">NIGHT</span> = 19:30 → 07:30 <span className="text-slate-300 mx-1">·</span>
              Date = 12 AM to 12 AM (midnight)
            </span>
          </div>
          <p className="text-[11px] text-slate-400 mt-1.5">→ Sheet tab: <code>{sheetTabFromIso(dateIso)}</code></p>
        </div>
        <textarea
    value={inputText}
    onChange={(e) => setInputText(e.target.value)}
    rows={9}
    placeholder={"Paste your dispatch WhatsApp chat here\u2026\n\nExample:\nTrip No:52\nDriver name: RUPESH JI\nVehicle No:GJ05CW0406\nMaterial: 10-20\nDestination: HED COLONY\n09:57 AM\n\nTrip No:53\n\u2026"}
    className="w-full border border-slate-300 rounded-md p-3 text-sm font-mono focus:outline-none focus:ring-2 focus:ring-orange-300"
  />
        <div className="flex gap-2 mt-4">
          <button
    onClick={handleParse}
    className="inline-flex items-center gap-2 rounded-md bg-orange-500 text-white px-4 py-2 text-sm font-medium hover:bg-orange-600 shadow-sm"
  >
            Parse &amp; Generate Sheet
          </button>
          <button
    onClick={handleClear}
    className="inline-flex items-center gap-1.5 rounded-md border border-slate-300 bg-white px-3 py-2 text-sm text-slate-700 hover:bg-slate-50"
  >
            <svg className="size-4" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2"><path d="M3 6h18"/><path d="M8 6V4a2 2 0 0 1 2-2h4a2 2 0 0 1 2 2v2"/><path d="M19 6l-1 14a2 2 0 0 1-2 2H8a2 2 0 0 1-2-2L5 6"/></svg>
            Clear
          </button>
          <button
    onClick={addBlankRow}
    className="inline-flex items-center rounded-md border border-slate-200 bg-white px-3 py-2 text-sm text-slate-600 hover:bg-slate-50 ml-auto"
  >
            + Add Row
          </button>
        </div>
      </div>

      {
    /* Rows grid */
  }
      {rows.length > 0 && <div className="bg-white border border-slate-200 rounded-lg shadow-sm overflow-hidden">
          <div className="flex items-center justify-between px-4 py-3 border-b border-slate-200 bg-slate-50">
            <h2 className="text-sm font-semibold text-slate-700">
              {rows.length} row{rows.length === 1 ? "" : "s"} parsed
            </h2>
            <div className="flex gap-2">
              <button
    onClick={handleExportCsv}
    className="rounded border border-slate-300 bg-white px-3 py-1.5 text-xs hover:bg-slate-100"
  >
                ⬇ CSV
              </button>
              <button
    onClick={handlePush}
    disabled={pushing}
    className="rounded bg-emerald-600 text-white px-4 py-1.5 text-sm font-medium hover:bg-emerald-700 disabled:opacity-60"
  >
                {pushing ? "Pushing\u2026" : "\u{1F4E4} Push to Sheet + DB"}
              </button>
            </div>
          </div>
          <div className="overflow-x-auto">
            <table className="w-full text-xs">
              <thead className="bg-slate-100 text-slate-600">
                <tr>
                  {["Shift", "Time", "Trip", "Vehicle", "Material", "Destination", "Driver", "Next", "TAT", "Remarks", ""].map((h) => <th key={h} className="text-left px-2 py-2 font-medium">{h}</th>)}
                </tr>
              </thead>
              <tbody>
                {rows.map((r, i) => <tr key={i} className="border-t border-slate-100 hover:bg-slate-50">
                    <td><Cell v={r.shift} onSave={(v) => updateRow(i, { shift: v === "NIGHT" ? "NIGHT" : "DAY" })} /></td>
                    <td><Cell v={r.time} onSave={(v) => updateRow(i, { time: v })} /></td>
                    <td><Cell v={r.tripNo} onSave={(v) => updateRow(i, { tripNo: v })} /></td>
                    <td><Cell v={r.vehicleNo} onSave={(v) => updateRow(i, { vehicleNo: v })} /></td>
                    <td><Cell v={r.materialSize} onSave={(v) => updateRow(i, { materialSize: v })} /></td>
                    <td><Cell v={r.destination} onSave={(v) => updateRow(i, { destination: v })} /></td>
                    <td>
                      <DriverCell
    v={r.driverName}
    flag={normFlags[i]}
    drivers={drivers}
    onSave={(v) => updateRow(i, { driverName: v })}
  />
                    </td>
                    <td className="px-2 py-1 text-slate-500">{r.nextTripTime || "\u2014"}</td>
                    <td className="px-2 py-1 tabular-nums text-slate-500">{minutesToHhmm(r.timeTakenMin) || "\u2014"}</td>
                    <td className="px-2 py-1 max-w-xs"><Cell v={r.remarks} onSave={(v) => updateRow(i, { remarks: v })} /></td>
                    <td className="px-2 py-1 text-right">
                      <button onClick={() => deleteRow(i)} className="text-rose-600 hover:underline text-xs">✕</button>
                    </td>
                  </tr>)}
              </tbody>
            </table>
          </div>
        </div>}

      {
    /* Hidden iframe + form for the Apps Script Sheet push */
  }
      <iframe ref={iframeRef} name="dispatchPushFrame" title="dispatch push" className="hidden" />
      <form ref={formRef} method="POST" target="dispatchPushFrame" className="hidden">
        <input type="hidden" name="payload" />
      </form>

      {
    /* Toast */
  }
      {toast && <div className={`fixed bottom-6 right-6 rounded-lg shadow-lg px-4 py-3 text-sm text-white ${toast.kind === "ok" ? "bg-emerald-600" : "bg-rose-600"}`}>
          {toast.text}
        </div>}
    </div>;
}
function Cell({ v, onSave }) {
  const [editing, setEditing] = useState(false);
  const [draft, setDraft] = useState(v);
  useEffect(() => setDraft(v), [v]);
  if (editing) {
    return <input
      autoFocus
      value={draft}
      onChange={(e) => setDraft(e.target.value)}
      onBlur={() => {
        onSave(draft);
        setEditing(false);
      }}
      onKeyDown={(e) => {
        if (e.key === "Enter") e.target.blur();
        if (e.key === "Escape") {
          setDraft(v);
          setEditing(false);
        }
      }}
      className="w-full border border-indigo-400 rounded px-1 py-0.5 text-xs"
    />;
  }
  return <div onClick={() => setEditing(true)} className="px-2 py-1 cursor-text min-h-[1.5rem] truncate" title={v}>
      {v || <span className="text-slate-300">—</span>}
    </div>;
}
function DriverPanel({
  drivers,
  aliases,
  onChange,
  onClose
}) {
  const [newName, setNewName] = useState("");
  const [aliasKey, setAliasKey] = useState("");
  const [aliasVal, setAliasVal] = useState("");
  const addDriver = () => {
    const v = newName.trim().toUpperCase();
    if (!v) return;
    if (drivers.includes(v)) return;
    onChange([...drivers, v].sort(), aliases);
    setNewName("");
  };
  const removeDriver = (name) => {
    if (!confirm(`Remove "${name}" from the active driver list?`)) return;
    onChange(drivers.filter((d) => d !== name), aliases);
  };
  const addAlias = () => {
    const k = aliasKey.trim().toLowerCase();
    const v = aliasVal.trim();
    if (!k || !v || !drivers.includes(v)) return;
    onChange(drivers, { ...aliases, [k]: v });
    setAliasKey("");
    setAliasVal("");
  };
  const removeAlias = (k) => {
    const next = { ...aliases };
    delete next[k];
    onChange(drivers, next);
  };
  const ambiguousFirsts = useMemo(() => {
    const map = {};
    for (const d of drivers) {
      const first = d.split(" ")[0];
      (map[first] ??= []).push(d);
    }
    return Object.entries(map).filter(([, list]) => list.length > 1);
  }, [drivers]);
  return <div className="bg-white border border-slate-200 rounded-lg p-4 mb-4 shadow-sm">
      <div className="flex items-center justify-between mb-3">
        <h2 className="font-semibold text-slate-800">👥 Driver Master List</h2>
        <button onClick={onClose} className="text-xs text-slate-500 hover:text-slate-800">close ✕</button>
      </div>

      {
    /* Add new */
  }
      <div className="flex gap-2 mb-3">
        <input
    value={newName}
    onChange={(e) => setNewName(e.target.value)}
    onKeyDown={(e) => {
      if (e.key === "Enter") addDriver();
    }}
    placeholder="Add driver name (will be UPPER-CASED)"
    className="flex-1 border border-slate-300 rounded px-2 py-1.5 text-sm"
  />
        <button
    onClick={addDriver}
    className="rounded bg-emerald-600 text-white px-3 py-1.5 text-sm hover:bg-emerald-700"
  >+ Add</button>
      </div>

      {
    /* Active list */
  }
      <div className="grid grid-cols-2 md:grid-cols-4 gap-1 mb-3 max-h-64 overflow-y-auto">
        {drivers.map((d) => <div key={d} className="flex items-center justify-between text-xs px-2 py-1 bg-slate-50 rounded">
            <span className="truncate" title={d}>{d}</span>
            <button onClick={() => removeDriver(d)} className="text-rose-600 hover:underline ml-2">✕</button>
          </div>)}
      </div>

      {
    /* Ambiguity hint */
  }
      {ambiguousFirsts.length > 0 && <div className="text-xs bg-amber-50 border border-amber-200 rounded p-2 mb-3">
          <strong>Ambiguous first names</strong> — chat se "{ambiguousFirsts[0][0]} ji" aaye to system kis ko pick kare?
          Niche alias set karo:
          <ul className="mt-1 list-disc list-inside text-slate-600">
            {ambiguousFirsts.map(([f, list]) => <li key={f}><code>{f}</code> → {list.join(" / ")}</li>)}
          </ul>
        </div>}

      {
    /* Alias editor */
  }
      <div className="border-t border-slate-200 pt-3">
        <p className="text-xs font-semibold text-slate-700 mb-2">First-name → Canonical alias</p>
        <div className="flex gap-2 mb-2">
          <input
    value={aliasKey}
    onChange={(e) => setAliasKey(e.target.value)}
    placeholder="dharmendra"
    className="w-32 border border-slate-300 rounded px-2 py-1 text-xs"
  />
          <span className="text-xs text-slate-400 self-center">→</span>
          <select
    value={aliasVal}
    onChange={(e) => setAliasVal(e.target.value)}
    className="flex-1 border border-slate-300 rounded px-2 py-1 text-xs"
  >
            <option value="">— pick canonical —</option>
            {drivers.map((d) => <option key={d} value={d}>{d}</option>)}
          </select>
          <button
    onClick={addAlias}
    className="rounded bg-indigo-600 text-white px-3 py-1 text-xs hover:bg-indigo-700"
  >Set</button>
        </div>
        <div className="space-y-1">
          {Object.entries(aliases).map(([k, v]) => <div key={k} className="flex items-center text-xs gap-2">
              <code className="bg-slate-100 px-1.5 py-0.5 rounded">{k}</code>
              <span className="text-slate-400">→</span>
              <span className="font-medium">{v}</span>
              <button onClick={() => removeAlias(k)} className="text-rose-600 hover:underline ml-auto">remove</button>
            </div>)}
          {Object.keys(aliases).length === 0 && <p className="text-xs text-slate-400">No aliases set.</p>}
        </div>
      </div>
    </div>;
}
function DriverCell({
  v,
  flag,
  drivers,
  onSave
}) {
  const [editing, setEditing] = useState(false);
  const [draft, setDraft] = useState(v);
  useEffect(() => setDraft(v), [v]);
  const badge = flag === "ambiguous" ? { icon: "\u26A0\uFE0F", title: "Multiple drivers share this first name \u2014 confirm manually." } : flag === "unknown" ? { icon: "\u2753", title: "Not in master list \u2014 add via \u{1F465} Drivers if this is a real driver." } : null;
  if (editing) {
    return <div className="flex items-center gap-1">
        <input
      autoFocus
      value={draft}
      list="driver-master-list"
      onChange={(e) => setDraft(e.target.value)}
      onBlur={() => {
        onSave(draft);
        setEditing(false);
      }}
      onKeyDown={(e) => {
        if (e.key === "Enter") e.target.blur();
        if (e.key === "Escape") {
          setDraft(v);
          setEditing(false);
        }
      }}
      className="w-full border border-indigo-400 rounded px-1 py-0.5 text-xs"
    />
        <datalist id="driver-master-list">
          {drivers.map((d) => <option key={d} value={d} />)}
        </datalist>
      </div>;
  }
  return <div onClick={() => setEditing(true)} className="px-2 py-1 cursor-text min-h-[1.5rem] truncate flex items-center gap-1" title={v}>
      <span className="truncate">{v || <span className="text-slate-300">—</span>}</span>
      {badge && <span title={badge.title}>{badge.icon}</span>}
    </div>;
}
export {
  DispatchParser as default
};
