import { useEffect, useMemo, useRef, useState } from "react";
const DEPARTMENTS = ["Production Equipment", "Dispatch Equipment"];
const DEPT_META = {
  "Production Equipment": {
    bannerClass: "bg-indigo-600 text-white",
    cardClass: "bg-indigo-600 text-white shadow",
    tripLabel: "Trip No"
  },
  "Dispatch Equipment": {
    bannerClass: "bg-emerald-600 text-white",
    cardClass: "bg-emerald-600 text-white shadow",
    tripLabel: "No of Trips"
  }
};
const DEPT_TO_HASH = {
  "Production Equipment": "production-equipment",
  "Dispatch Equipment": "dispatch-equipment"
};
const HASH_TO_DEPT = {
  "production-equipment": "Production Equipment",
  "dispatch-equipment": "Dispatch Equipment",
  // Legacy aliases from the very first version of the app
  "production": "Production Equipment",
  "dispatch": "Dispatch Equipment"
};
function readDeptFromHash() {
  if (typeof window === "undefined") return null;
  const raw = window.location.hash.replace(/^#/, "").toLowerCase().trim();
  return HASH_TO_DEPT[raw] ?? null;
}
const EQUIPMENT_MASTER = [
  // Excavators
  "Excavator 230(1)",
  "Excavator 230(2)",
  "Excavator 230(3)",
  "Excavator 390(1)",
  "Excavator 480(1)",
  // Volvos
  "Volvo 75",
  "Volvo 77",
  "Volvo 84",
  "Volvo 85",
  // Other heavy
  "BB 0959",
  "JCB 1883",
  // Trucks (GJ05CW / GJ05CU)
  "GJ05CW 0029",
  "GJ05CW 0176",
  "GJ05CW 0254",
  "GJ05CW 0406",
  "GJ05CW 6119",
  "GJ05CW 6131",
  "GJ05CW 6151",
  "GJ05CW 6338",
  "GJ05CW 6380",
  "GJ05CU 8634",
  "GJ05CU 8835",
  // Loaders
  "LOADER 1584",
  "LOADER 1809"
];
const SHIFT_OPTIONS = ["Day / Shift A", "Night / Shift B"];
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
const STORAGE_KEY = "equipmentLog.state.v3";
const LEGACY_STORAGE_KEYS = ["equipmentLog.state", "equipmentLog.state.v2"];
const BUILD_STAMP = "v5.0-prod-dispatch-split";
const LEGACY_HASH_REDIRECTS = {
  "production-log": "/"
};
const SHEET_URL_KEY = "equipmentLog.googleSheetUrl";
function blankRow() {
  return {
    id: crypto.randomUUID(),
    equipment: "",
    operator: "",
    openingHmr: "",
    closingHmr: "",
    openingKm: "",
    closingKm: "",
    description: "",
    noOfTrips: "",
    remarks: ""
  };
}
function todayIso() {
  const d = /* @__PURE__ */ new Date();
  const y = d.getFullYear();
  const m = String(d.getMonth() + 1).padStart(2, "0");
  const day = String(d.getDate()).padStart(2, "0");
  return `${y}-${m}-${day}`;
}
function formatDateDmy(iso) {
  if (!iso) return "";
  const [y, m, d] = iso.split("-");
  return `${d}-${m}-${y}`;
}
function monthFromIso(iso) {
  if (!iso) return "";
  const m = parseInt(iso.split("-")[1] ?? "0", 10);
  return m >= 1 && m <= 12 ? MONTH_NAMES[m - 1] : "";
}
function sheetTabFromIso(iso, dept) {
  const monthName = monthFromIso(iso);
  const yy = (iso || "").split("-")[0]?.slice(-2) ?? "";
  if (!monthName || !yy) return dept;
  return `${dept}-${monthName}.${yy}`;
}
function diff1(a, b) {
  const o = parseFloat(a);
  const c = parseFloat(b);
  if (Number.isNaN(o) || Number.isNaN(c)) return null;
  return Math.round((c - o) * 10) / 10;
}
export default function EquipmentLog() {
  const [date, setDate] = useState(todayIso());
  const [department, setDepartmentState] = useState(
    () => readDeptFromHash() ?? "Production Equipment"
  );
  useEffect(() => {
    if (typeof window === "undefined") return;
    const raw = window.location.hash.replace(/^#/, "").toLowerCase().trim();
    const target = LEGACY_HASH_REDIRECTS[raw];
    if (target) window.location.replace(target);
  }, []);
  function setDepartment(next) {
    setDepartmentState(next);
    if (typeof window !== "undefined") {
      const newHash = "#" + DEPT_TO_HASH[next];
      if (window.location.hash !== newHash) {
        window.location.hash = newHash;
      }
    }
  }
  useEffect(() => {
    if (typeof window === "undefined") return;
    function onHashChange() {
      const next = readDeptFromHash();
      if (next && next !== department) setDepartmentState(next);
    }
    window.addEventListener("hashchange", onHashChange);
    return () => window.removeEventListener("hashchange", onHashChange);
  }, [department]);
  useEffect(() => {
    if (typeof window === "undefined") return;
    const expected = "#" + DEPT_TO_HASH[department];
    if (window.location.hash !== expected) {
      window.history.replaceState(null, "", expected);
    }
  }, []);
  const [byDept, setByDept] = useState({
    "Production Equipment": {
      shift: "",
      filledBy: "",
      rows: [blankRow(), blankRow(), blankRow()]
    },
    "Dispatch Equipment": {
      shift: "",
      filledBy: "",
      rows: [blankRow(), blankRow(), blankRow()]
    }
  });
  const [showSummary, setShowSummary] = useState(false);
  const [sheetUrl, setSheetUrl] = useState("");
  const [pushStatus, setPushStatus] = useState({ state: "idle", message: "" });
  const [showErrors, setShowErrors] = useState(false);
  const current = byDept[department];
  const shift = current.shift;
  const filledBy = current.filledBy;
  const rows = current.rows;
  function patchDept(dept, patch) {
    setByDept((prev) => ({ ...prev, [dept]: { ...prev[dept], ...patch } }));
  }
  const setShift = (v) => patchDept(department, { shift: v });
  const setFilledBy = (v) => patchDept(department, { filledBy: v });
  const setRows = (next) => {
    setByDept((prev) => {
      const cur = prev[department];
      const newRows = typeof next === "function" ? next(cur.rows) : next;
      return { ...prev, [department]: { ...cur, rows: newRows } };
    });
  };
  useEffect(() => {
    try {
      let raw = localStorage.getItem(STORAGE_KEY);
      if (!raw) {
        for (const k of LEGACY_STORAGE_KEYS) {
          const legacy = localStorage.getItem(k);
          if (legacy) {
            raw = legacy;
            break;
          }
        }
      }
      for (const k of LEGACY_STORAGE_KEYS) {
        try {
          localStorage.removeItem(k);
        } catch {
        }
      }
      if (raw) {
        const s = JSON.parse(raw);
        if (s.date) setDate(s.date);
        const normalize = (d) => ({
          shift: d?.shift ?? "",
          filledBy: d?.filledBy ?? "",
          rows: Array.isArray(d?.rows) && d.rows.length ? d.rows.map((r) => ({
            ...blankRow(),
            ...r,
            id: r.id ?? crypto.randomUUID()
          })) : [blankRow(), blankRow(), blankRow()]
        });
        if (s.byDept) {
          setByDept({
            "Production Equipment": normalize(
              s.byDept["Production Equipment"] ?? s.byDept["Equipment Log"]
            ),
            "Dispatch Equipment": normalize(
              s.byDept["Dispatch Equipment"]
            )
          });
        } else if (Array.isArray(s.rows) && s.rows.length) {
          const migratedRows = s.rows.map((r) => ({
            ...blankRow(),
            ...r,
            id: r.id ?? crypto.randomUUID()
          }));
          const targetDept = s.department === "Dispatch Equipment" ? "Dispatch Equipment" : "Production Equipment";
          setByDept((prev) => ({
            ...prev,
            [targetDept]: {
              shift: s.shift ?? "",
              filledBy: s.filledBy ?? "",
              rows: migratedRows
            }
          }));
        }
      }
      const url = localStorage.getItem(SHEET_URL_KEY);
      if (url) setSheetUrl(url);
    } catch {
    }
  }, []);
  useEffect(() => {
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify({ date, byDept }));
    } catch {
    }
  }, [date, byDept]);
  useEffect(() => {
    try {
      localStorage.setItem(SHEET_URL_KEY, sheetUrl);
    } catch {
    }
  }, [sheetUrl]);
  function updateRow(id, patch) {
    setRows((prev) => prev.map((r) => r.id === id ? { ...r, ...patch } : r));
  }
  function addRow() {
    setRows((prev) => [...prev, blankRow()]);
  }
  function deleteRow(id) {
    setRows((prev) => prev.length === 1 ? [blankRow()] : prev.filter((r) => r.id !== id));
  }
  const equipmentOptions = EQUIPMENT_MASTER;
  const showKm = department === "Dispatch Equipment";
  const tripLabel = DEPT_META[department].tripLabel;
  const filledRows = useMemo(
    () => rows.filter((r) => r.equipment.trim() !== "" || r.operator.trim() !== ""),
    [rows]
  );
  const totalEquipment = filledRows.length;
  const totalRunningHours = useMemo(() => {
    let t = 0;
    for (const r of filledRows) {
      const h = diff1(r.openingHmr, r.closingHmr);
      if (h !== null) t += h;
    }
    return Math.round(t * 10) / 10;
  }, [filledRows]);
  const totalRunningKm = useMemo(() => {
    let t = 0;
    for (const r of filledRows) {
      const k = diff1(r.openingKm, r.closingKm);
      if (k !== null) t += k;
    }
    return Math.round(t * 10) / 10;
  }, [filledRows]);
  const totalTrips = useMemo(() => {
    let t = 0;
    for (const r of filledRows) {
      const n = parseInt(r.noOfTrips, 10);
      if (!Number.isNaN(n)) t += n;
    }
    return t;
  }, [filledRows]);
  const month = monthFromIso(date);
  const startedRows = useMemo(
    () => rows.filter(
      (r) => r.equipment.trim() !== "" || r.operator.trim() !== "" || r.openingHmr.trim() !== "" || r.closingHmr.trim() !== "" || r.openingKm.trim() !== "" || r.closingKm.trim() !== "" || r.description.trim() !== "" || r.noOfTrips.trim() !== "" || r.remarks.trim() !== ""
    ),
    [rows]
  );
  const headerMissing = useMemo(() => {
    const m = /* @__PURE__ */ new Set();
    if (!date) m.add("date");
    if (!shift.trim()) m.add("shift");
    if (!filledBy.trim()) m.add("filledBy");
    return m;
  }, [date, shift, filledBy]);
  const rowMissing = useMemo(() => {
    const m = /* @__PURE__ */ new Map();
    for (const r of startedRows) {
      const miss = /* @__PURE__ */ new Set();
      if (!r.equipment.trim()) miss.add("equipment");
      if (!r.operator.trim()) miss.add("operator");
      if (miss.size) m.set(r.id, miss);
    }
    return m;
  }, [startedRows]);
  function validate() {
    const errs = [];
    if (headerMissing.has("date")) errs.push("Date is required");
    if (headerMissing.has("shift")) errs.push("Shift is required");
    if (headerMissing.has("filledBy")) errs.push("Filled By is required");
    if (startedRows.length === 0) {
      errs.push("Add at least one row with Equipment + Operator");
    } else if (rowMissing.size) {
      const idxs = startedRows.map((r, i) => rowMissing.has(r.id) ? i + 1 : null).filter((x) => x !== null);
      errs.push(`Equipment & Operator missing in row ${idxs.join(", ")}`);
    }
    return errs;
  }
  function buildPayload() {
    return {
      sheetTab: sheetTabFromIso(date, department),
      date: formatDateDmy(date),
      month,
      shift,
      department,
      filledBy,
      totals: {
        equipment: totalEquipment,
        runningHours: totalRunningHours,
        runningKm: totalRunningKm,
        trips: totalTrips
      },
      rows: filledRows.map((r, i) => ({
        slNo: i + 1,
        date: formatDateDmy(date),
        month,
        shift,
        department,
        filledBy,
        equipment: r.equipment,
        operator: r.operator,
        openingHmr: r.openingHmr,
        closingHmr: r.closingHmr,
        runningHours: diff1(r.openingHmr, r.closingHmr),
        openingKm: showKm ? r.openingKm : "",
        closingKm: showKm ? r.closingKm : "",
        runningKm: showKm ? diff1(r.openingKm, r.closingKm) : "",
        description: r.description,
        noOfTrips: r.noOfTrips,
        remarks: r.remarks
      }))
    };
  }
  const iframeRef = useRef(null);
  const formRef = useRef(null);
  function pushToSheet() {
    const errs = validate();
    if (errs.length) {
      setShowErrors(true);
      setPushStatus({ state: "err", message: errs.join(" \xB7 ") });
      return;
    }
    const url = sheetUrl.trim();
    if (!url) {
      setShowErrors(true);
      setPushStatus({ state: "err", message: "Paste your Apps Script Web App URL first." });
      return;
    }
    setShowErrors(false);
    setPushStatus({ state: "sending", message: "Sending to Google Sheet\u2026" });
    const iframe = iframeRef.current;
    const form = formRef.current;
    if (!iframe || !form) return;
    const payload = buildPayload();
    form.action = url;
    const inp = form.querySelector('input[name="payload"]');
    if (inp) inp.value = JSON.stringify(payload);
    form.submit();
    const DB_TIMEOUT_MS = 5e3;
    const dbRows = payload.rows.map((r) => ({
      date: r.date,
      month: r.month,
      shift: r.shift,
      department: r.department,
      filledBy: r.filledBy,
      equipment: r.equipment,
      operator: r.operator,
      openingHmr: r.openingHmr || null,
      closingHmr: r.closingHmr || null,
      runningHours: r.runningHours,
      openingKm: r.openingKm || null,
      closingKm: r.closingKm || null,
      runningKm: r.runningKm || null,
      description: r.description,
      noOfTrips: r.noOfTrips || null,
      remarks: r.remarks
    }));
    const dbFetch = fetch("/api/equipment-log/bulk", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ rows: dbRows })
    }).then(async (r) => {
      const j = await r.json().catch(() => ({}));
      if (r.ok && j?.ok) {
        console.log("[EquipmentLog] DB push ok", j);
        return ` Reports DB: ${j.inserted} row(s) saved.`;
      }
      console.warn("[EquipmentLog] DB push failed", j);
      return ` (Reports DB save failed \u2014 sheet is fine.)`;
    }).catch((err) => {
      console.warn("[EquipmentLog] DB push error", err);
      return ` (Reports DB unreachable \u2014 sheet is fine.)`;
    });
    const dbTimeout = new Promise(
      (resolve) => window.setTimeout(
        () => resolve(` (Reports DB still saving \u2014 sheet is fine.)`),
        DB_TIMEOUT_MS
      )
    );
    const dbDetailPromise = Promise.race([dbFetch, dbTimeout]);
    const tabName = sheetTabFromIso(date, department);
    window.setTimeout(async () => {
      const dbDetail = await dbDetailPromise;
      setPushStatus({
        state: "ok",
        message: `Sent to tab "${tabName}". Open your Google Sheet to verify.${dbDetail}`
      });
    }, 4e3);
  }
  function exportCSV() {
    const errs = validate();
    if (errs.length) {
      setShowErrors(true);
      setPushStatus({ state: "err", message: errs.join(" \xB7 ") });
      return;
    }
    setShowErrors(false);
    const header = [
      "Sl. No",
      "Date",
      "Month",
      "Shift",
      "Department",
      "Filled By",
      "Equipment Name",
      "Operator Name",
      "Opening HMR",
      "Closing HMR",
      "Running Hours",
      "Opening KM",
      "Closing KM",
      "Running KM",
      "Description of Work",
      "No of Trips",
      "Remarks"
    ];
    const lines = [header.join(",")];
    filledRows.forEach((r, i) => {
      const cells = [
        i + 1,
        formatDateDmy(date),
        month,
        shift,
        department,
        filledBy,
        r.equipment,
        r.operator,
        r.openingHmr,
        r.closingHmr,
        diff1(r.openingHmr, r.closingHmr) ?? "",
        showKm ? r.openingKm : "",
        showKm ? r.closingKm : "",
        showKm ? diff1(r.openingKm, r.closingKm) ?? "" : "",
        r.description,
        r.noOfTrips,
        r.remarks
      ].map((v) => {
        const s = String(v ?? "");
        return /[",\n]/.test(s) ? `"${s.replace(/"/g, '""')}"` : s;
      });
      lines.push(cells.join(","));
    });
    const blob = new Blob([lines.join("\n")], { type: "text/csv;charset=utf-8;" });
    const a = document.createElement("a");
    a.href = URL.createObjectURL(blob);
    a.download = `equipment-log-${date}-${department.toLowerCase()}.csv`;
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
  }
  function clearAll() {
    if (!window.confirm("Clear all rows and header fields?")) return;
    setShift("");
    setFilledBy("");
    setRows([blankRow(), blankRow(), blankRow()]);
  }
  return <div className="min-h-screen bg-background text-foreground p-3 sm:p-6">
      <div className="mx-auto max-w-6xl space-y-4">
        {
    /* Color-coded banner so the active section is unmistakable */
  }
        <div
    className={"rounded-xl px-4 py-3 flex items-center gap-3 shadow-sm " + DEPT_META[department].bannerClass}
  >
          <a
    href="#"
      onClick={(e) => window.__backToDashboard && window.__backToDashboard(e)}
  >
            ← Dashboard
          </a>
          <div className="flex-1 text-center">
            <div className="text-[11px] uppercase tracking-widest opacity-80">
              You are filling
            </div>
            <div className="text-lg sm:text-xl font-bold leading-tight">
              {department}
            </div>
            <div className="text-[11px] opacity-80">
              Auto-calc Hours{showKm ? " + KM" : ""} · One-tap push to Google Sheet
              {" \xB7 "}#{DEPT_TO_HASH[department]} · {BUILD_STAMP}
            </div>
          </div>
          <a
    href={`${import.meta.env.BASE_URL.replace(/\/$/, "")}/reports`}
    className="text-sm px-3 py-1.5 rounded-md bg-white/15 hover:bg-white/25 backdrop-blur whitespace-nowrap"
    title="Open Equipment Reports"
    data-testid="link-reports"
  >
            Reports →
          </a>
        </div>

        {
    /* Department toggle — Production Equipment vs Dispatch Equipment.
       Each tab keeps its own form data (header + rows) so the user can
       flip between them without losing in-progress entries. */
  }
        <div className="rounded-xl border border-card-border bg-card p-1.5 flex gap-1.5">
          {DEPARTMENTS.map((d) => {
    const active = d === department;
    return <button
      key={d}
      type="button"
      onClick={() => setDepartment(d)}
      className={"flex-1 rounded-lg px-3 py-2.5 text-sm font-semibold transition " + (active ? DEPT_META[d].cardClass : "bg-muted/40 hover:bg-muted text-foreground")}
      aria-pressed={active}
    >
                <div className="leading-tight">{d}</div>
                <div
      className={"text-[11px] font-normal mt-0.5 " + (active ? "opacity-90" : "text-muted-foreground")}
    >
                  {d === "Dispatch Equipment" ? "HMR + KM + No of Trips" : "HMR + Trip No"}
                </div>
              </button>;
  })}
        </div>

        {
    /* Header card */
  }
        <div className="rounded-xl border border-card-border bg-card p-4 grid grid-cols-2 sm:grid-cols-4 gap-3">
          <Field label="Date" required>
            <input
    type="date"
    value={date}
    onChange={(e) => setDate(e.target.value)}
    className={"w-full bg-background border rounded-md px-2 py-2 text-sm " + (showErrors && headerMissing.has("date") ? "border-red-500" : "border-input")}
  />
          </Field>
          <Field label="Month">
            <input
    type="text"
    value={month}
    readOnly
    className="w-full bg-muted/40 border border-input rounded-md px-2 py-2 text-sm text-muted-foreground"
  />
          </Field>
          <Field label="Shift" required>
            <select
    value={shift}
    onChange={(e) => setShift(e.target.value)}
    className={"w-full bg-background border rounded-md px-2 py-2 text-sm " + (showErrors && headerMissing.has("shift") ? "border-red-500" : "border-input")}
  >
              <option value="">Select</option>
              {SHIFT_OPTIONS.map((s) => <option key={s} value={s}>
                  {s}
                </option>)}
            </select>
          </Field>
          <Field label="Filled By" required>
            <input
    type="text"
    placeholder="Name"
    value={filledBy}
    onChange={(e) => setFilledBy(e.target.value)}
    className={"w-full bg-background border rounded-md px-2 py-2 text-sm " + (showErrors && headerMissing.has("filledBy") ? "border-red-500" : "border-input")}
  />
          </Field>
        </div>

        {
    /* Rows table */
  }
        <div className="rounded-xl border border-card-border bg-card overflow-hidden">
          <div className="overflow-x-auto">
            <table className="w-full text-sm">
              <thead className="bg-muted/40 text-left">
                <tr>
                  <Th className="w-10">#</Th>
                  <Th>Equipment</Th>
                  <Th>Operator</Th>
                  <Th>Opening HMR</Th>
                  <Th>Closing HMR</Th>
                  <Th>
                    Run Hrs
                    <div className="text-[10px] font-normal text-muted-foreground/70">
                      Close − Open
                    </div>
                  </Th>
                  {showKm && <>
                      <Th>Opening KM</Th>
                      <Th>Closing KM</Th>
                      <Th>
                        Run KM
                        <div className="text-[10px] font-normal text-muted-foreground/70">
                          Close − Open
                        </div>
                      </Th>
                    </>}
                  <Th>Description of Work</Th>
                  <Th>{tripLabel}</Th>
                  <Th>Remarks</Th>
                  <Th className="w-10" />
                </tr>
              </thead>
              <tbody>
                {rows.map((r, i) => {
    const hrs = diff1(r.openingHmr, r.closingHmr);
    const km = diff1(r.openingKm, r.closingKm);
    const miss = rowMissing.get(r.id);
    const showEqErr = showErrors && miss?.has("equipment");
    const showOpErr = showErrors && miss?.has("operator");
    return <tr key={r.id} className="border-t border-card-border">
                      <Td>
                        <div className="text-xs text-muted-foreground text-center">{i + 1}</div>
                      </Td>
                      <Td>
                        <ComboInput
      value={r.equipment}
      options={equipmentOptions}
      placeholder="Equipment *"
      onChange={(v) => updateRow(r.id, { equipment: v })}
      invalid={!!showEqErr}
    />
                      </Td>
                      <Td>
                        <input
      type="text"
      placeholder="Name *"
      value={r.operator}
      onChange={(e) => updateRow(r.id, { operator: e.target.value })}
      className={"w-full bg-background border rounded-md px-2 py-1.5 " + (showOpErr ? "border-red-500" : "border-input")}
    />
                      </Td>
                      <Td>
                        <NumInput
      value={r.openingHmr}
      onChange={(v) => updateRow(r.id, { openingHmr: v })}
    />
                      </Td>
                      <Td>
                        <NumInput
      value={r.closingHmr}
      onChange={(v) => updateRow(r.id, { closingHmr: v })}
    />
                      </Td>
                      <Td>
                        <DiffCell value={hrs} />
                      </Td>
                      {showKm && <>
                          <Td>
                            <NumInput
      value={r.openingKm}
      onChange={(v) => updateRow(r.id, { openingKm: v })}
    />
                          </Td>
                          <Td>
                            <NumInput
      value={r.closingKm}
      onChange={(v) => updateRow(r.id, { closingKm: v })}
    />
                          </Td>
                          <Td>
                            <DiffCell value={km} />
                          </Td>
                        </>}
                      <Td>
                        <DescriptionField
      value={r.description}
      onChange={(v) => updateRow(r.id, { description: v })}
    />
                      </Td>
                      <Td>
                        <input
      type="text"
      value={r.noOfTrips}
      onChange={(e) => updateRow(r.id, { noOfTrips: e.target.value })}
      className="w-16 bg-background border border-input rounded-md px-2 py-1.5"
    />
                      </Td>
                      <Td>
                        <input
      type="text"
      value={r.remarks}
      onChange={(e) => updateRow(r.id, { remarks: e.target.value })}
      className="w-full bg-background border border-input rounded-md px-2 py-1.5"
    />
                      </Td>
                      <Td>
                        <button
      type="button"
      onClick={() => deleteRow(r.id)}
      className="w-8 h-8 rounded-md hover:bg-destructive/10 text-destructive flex items-center justify-center"
      title="Remove row"
    >
                          ×
                        </button>
                      </Td>
                    </tr>;
  })}
              </tbody>
            </table>
          </div>
          <button
    type="button"
    onClick={addRow}
    className="w-full py-3 text-sm font-medium border-t border-card-border hover:bg-muted/40"
  >
            + Add Row
          </button>
        </div>

        {
    /* Stats */
  }
        <div className={`grid gap-3 ${showKm ? "grid-cols-2 sm:grid-cols-4" : "grid-cols-2 sm:grid-cols-3"}`}>
          <Stat label="Total Equipment" value={totalEquipment.toString()} />
          <Stat label="Total Run Hours" value={totalRunningHours.toFixed(1)} />
          {showKm && <Stat label="Total Run KM" value={totalRunningKm.toFixed(1)} />}
          <Stat label="Total Trips" value={totalTrips.toString()} />
        </div>

        {
    /* Summary */
  }
        <button
    type="button"
    onClick={() => setShowSummary((s) => !s)}
    className="w-full rounded-xl border border-card-border bg-card py-3 font-medium hover:bg-muted/40"
  >
          {showSummary ? "Hide Summary \u25B4" : "View Summary \u2197"}
        </button>

        {showSummary && <SummaryView
    date={date}
    month={month}
    shift={shift}
    department={department}
    filledBy={filledBy}
    rows={filledRows}
    showKm={showKm}
    totals={{
      equipment: totalEquipment,
      hours: totalRunningHours,
      km: totalRunningKm,
      trips: totalTrips
    }}
  />}

        {
    /* Sheet push */
  }
        <div className="rounded-xl border border-card-border bg-card p-4 space-y-3">
          <div>
            <div className="text-sm font-medium mb-1">Google Sheet Push</div>
            <input
    type="text"
    placeholder="Paste your Apps Script Web App URL (ends in /exec)"
    value={sheetUrl}
    onChange={(e) => setSheetUrl(e.target.value)}
    className="w-full bg-background border border-input rounded-md px-2 py-2 text-sm"
  />
          </div>
          <div className="flex flex-wrap gap-2">
            <button
    type="button"
    onClick={pushToSheet}
    className="rounded-md bg-primary text-primary-foreground px-4 py-2 text-sm font-medium hover:opacity-90"
  >
              Push to Sheet
            </button>
            <button
    type="button"
    onClick={exportCSV}
    className="rounded-md border border-input px-4 py-2 text-sm font-medium hover:bg-muted/40"
  >
              Export CSV
            </button>
            <button
    type="button"
    onClick={clearAll}
    className="rounded-md border border-input px-4 py-2 text-sm font-medium hover:bg-muted/40 ml-auto"
  >
              Clear Rows
            </button>
          </div>
          {pushStatus.state !== "idle" && <div
    className={"text-xs rounded-md px-3 py-2 " + (pushStatus.state === "ok" ? "bg-green-500/10 text-green-700 dark:text-green-400" : pushStatus.state === "err" ? "bg-red-500/10 text-red-700 dark:text-red-400" : "bg-muted text-muted-foreground")}
  >
              {pushStatus.message}
            </div>}
          <details className="text-xs text-muted-foreground">
            <summary className="cursor-pointer">How to set up the Google Sheet (one-time)</summary>
            <ol className="mt-2 list-decimal ml-5 space-y-1">
              <li>Open the Google Sheet you want to push to.</li>
              <li>Extensions → Apps Script. Paste the snippet below. Save.</li>
              <li>Deploy → New deployment → Web app → Execute as: <b>Me</b> → Access: <b>Anyone</b>.</li>
              <li>Copy the /exec URL and paste it above. The header row is created automatically on first push.</li>
            </ol>
            <pre className="mt-2 bg-muted p-2 rounded-md whitespace-pre-wrap break-all">
{`function doPost(e){
  const ss = SpreadsheetApp.getActiveSpreadsheet();
  const raw = (e && e.parameter && e.parameter.payload) ||
              (e && e.postData && e.postData.contents) || "{}";
  const p = JSON.parse(raw);

  // Pick / create the monthly tab, e.g. "Report-April.26"
  const tabName = (p.sheetTab || "Report").toString().slice(0, 100);
  let sh = ss.getSheetByName(tabName);
  if (!sh) sh = ss.insertSheet(tabName);

  const headers = ["Sl. No","Date","Month","Shift","Department","Filled By",
    "Equipment Name","Operator Name","Opening HMR","Closing HMR","Running Hours",
    "Opening KM","Closing KM","Running KM","Description of Work","No of Trips","Remarks"];
  if (sh.getLastRow() === 0) sh.appendRow(headers);

  // Continue Sl. No from this tab's current row count
  const startSl = Math.max(0, sh.getLastRow() - 1) + 1;
  const rows = (p.rows || []).map(function(r, i){
    return [
      startSl + i,
      r.date, r.month, r.shift, r.department, r.filledBy,
      r.equipment, r.operator,
      r.openingHmr, r.closingHmr, r.runningHours,
      r.openingKm, r.closingKm, r.runningKm,
      r.description, r.noOfTrips, r.remarks
    ];
  });
  if (rows.length){
    sh.getRange(sh.getLastRow()+1, 1, rows.length, headers.length).setValues(rows);
  }
  return ContentService.createTextOutput(JSON.stringify({ok:true, tab:tabName, count:rows.length}))
    .setMimeType(ContentService.MimeType.JSON);
}`}
            </pre>
          </details>
        </div>

        {
    /* Hidden form + iframe used to bypass Replit iframe sandbox */
  }
        <iframe
    ref={iframeRef}
    name="equipment-log-sink"
    style={{ display: "none" }}
    title="sheet-sink"
  />
        <form
    ref={formRef}
    method="POST"
    target="equipment-log-sink"
    encType="application/x-www-form-urlencoded"
    style={{ display: "none" }}
  >
          <input type="hidden" name="payload" value="" />
        </form>
      </div>
    </div>;
}
function Field({
  label,
  children,
  required
}) {
  return <label className="block">
      <div className="text-xs text-muted-foreground mb-1">
        {label}
        {required && <span className="text-red-500 ml-0.5">*</span>}
      </div>
      {children}
    </label>;
}
function Th({ children, className = "" }) {
  return <th
    className={`px-3 py-2 text-xs font-medium text-muted-foreground whitespace-nowrap ${className}`}
  >
      {children}
    </th>;
}
function Td({ children }) {
  return <td className="px-2 py-1.5 align-middle">{children}</td>;
}
function Stat({ label, value }) {
  return <div className="rounded-xl border border-card-border bg-card p-4 text-center">
      <div className="text-2xl font-semibold tabular-nums">{value}</div>
      <div className="text-xs text-muted-foreground mt-1">{label}</div>
    </div>;
}
function DiffCell({ value }) {
  if (value === null) {
    return <div className="px-2 py-1.5 text-center text-muted-foreground">-</div>;
  }
  const negative = value < 0;
  return <div
    className={"px-2 py-1.5 text-center font-semibold tabular-nums " + (negative ? "text-red-600 dark:text-red-400" : "")}
    title={negative ? "Closing is less than Opening \u2014 check the values" : void 0}
  >
      {value.toFixed(1)}
    </div>;
}
function NumInput({ value, onChange }) {
  return <input
    type="number"
    inputMode="decimal"
    step="0.1"
    value={value}
    onChange={(e) => onChange(e.target.value)}
    className="w-24 bg-background border border-input rounded-md px-2 py-1.5"
  />;
}
function DescriptionField({
  value,
  onChange
}) {
  return <div className="min-w-[260px]">
      <textarea
    rows={3}
    value={value}
    onChange={(e) => onChange(e.target.value)}
    placeholder="Describe work done (multiple lines OK)"
    className="w-full bg-background border border-input rounded-md px-2 py-1.5 text-sm leading-snug resize-y"
  />
    </div>;
}
function ComboInput({
  value,
  options,
  placeholder,
  onChange,
  invalid
}) {
  const listId = useMemo(() => `dl-${Math.random().toString(36).slice(2, 9)}`, []);
  return <>
      <input
    type="text"
    list={listId}
    value={value}
    placeholder={placeholder}
    onChange={(e) => onChange(e.target.value)}
    className={"w-full bg-background border rounded-md px-2 py-1.5 " + (invalid ? "border-red-500" : "border-input")}
  />
      <datalist id={listId}>
        {options.map((o) => <option key={o} value={o} />)}
      </datalist>
    </>;
}
function SummaryView({
  date,
  month,
  shift,
  department,
  filledBy,
  rows,
  showKm,
  totals
}) {
  const text = useMemo(() => {
    const lines = [];
    lines.push(`*SIVPL-AMNS Daily Equipment Log \u2014 ${department}*`);
    lines.push(`Date: ${formatDateDmy(date)} (${month})`);
    lines.push(`Shift: ${shift || "-"}`);
    lines.push(`Filled By: ${filledBy || "-"}`);
    lines.push("");
    rows.forEach((r, i) => {
      const hrs = diff1(r.openingHmr, r.closingHmr);
      const km = diff1(r.openingKm, r.closingKm);
      const parts = [];
      parts.push(`${i + 1}. ${r.equipment || "-"} (${r.operator || "-"})`);
      parts.push(
        `HMR ${r.openingHmr || "-"}\u2192${r.closingHmr || "-"} = ${hrs === null ? "-" : hrs.toFixed(1)}h`
      );
      if (showKm) {
        parts.push(
          `KM ${r.openingKm || "-"}\u2192${r.closingKm || "-"} = ${km === null ? "-" : km.toFixed(1)}`
        );
      }
      parts.push(r.description || "-");
      if (r.noOfTrips) parts.push(`Trips: ${r.noOfTrips}`);
      if (r.remarks) parts.push(`Note: ${r.remarks}`);
      lines.push(parts.join(" \u2014 "));
    });
    lines.push("");
    lines.push(`Total Equipment: ${totals.equipment}`);
    lines.push(`Total Run Hours: ${totals.hours.toFixed(1)}`);
    if (showKm) lines.push(`Total Run KM: ${totals.km.toFixed(1)}`);
    lines.push(`Total Trips: ${totals.trips}`);
    return lines.join("\n");
  }, [date, month, shift, department, filledBy, rows, showKm, totals]);
  function copy() {
    navigator.clipboard.writeText(text).catch(() => void 0);
  }
  return <div className="rounded-xl border border-card-border bg-card p-4 space-y-3">
      <div className="flex items-center justify-between">
        <div className="text-sm font-medium">Summary</div>
        <button
    type="button"
    onClick={copy}
    className="text-xs rounded-md border border-input px-3 py-1.5 hover:bg-muted/40"
  >
          Copy
        </button>
      </div>
      <pre className="text-xs whitespace-pre-wrap font-mono bg-muted p-3 rounded-md">
        {text}
      </pre>
    </div>;
}
