import { useEffect, useMemo, useRef, useState } from "react";
const MODES = ["Diesel Issue", "Diesel Purchase"];
const MODE_META = {
  "Diesel Issue": {
    bannerClass: "bg-orange-600 text-white",
    cardClass: "bg-orange-600 text-white shadow",
    subtitle: "Diesel given OUT to our equipment / vehicles",
    tabSlug: "diesel-issue"
  },
  "Diesel Purchase": {
    bannerClass: "bg-sky-700 text-white",
    cardClass: "bg-sky-700 text-white shadow",
    subtitle: "Diesel bought IN from a supplier (pump / tanker)",
    tabSlug: "diesel-purchase"
  }
};
const MODE_TO_HASH = {
  "Diesel Issue": "diesel-issue",
  "Diesel Purchase": "diesel-purchase"
};
const HASH_TO_MODE = {
  "diesel-issue": "Diesel Issue",
  "diesel-purchase": "Diesel Purchase",
  // Friendly aliases
  issue: "Diesel Issue",
  purchase: "Diesel Purchase"
};
function readModeFromHash() {
  if (typeof window === "undefined") return null;
  const raw = window.location.hash.replace(/^#/, "").toLowerCase().trim();
  return HASH_TO_MODE[raw] ?? null;
}
const EQUIPMENT_MASTER = [
  "Excavator 230(1)",
  "Excavator 230(2)",
  "Excavator 230(3)",
  "Excavator 390(1)",
  "Excavator 480(1)",
  "Volvo 75",
  "Volvo 77",
  "Volvo 84",
  "Volvo 85",
  "BB 0959",
  "JCB 1883",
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
  "LOADER 1584",
  "LOADER 1809",
  "Hyun 230-1",
  "Hyun 230-3"
];
const SUPPLIER_MASTER = [
  "JIO - SVAR SHINE INDIA PRIVATE LIMITED",
  "BHARAT AUTO FUELS",
  "HDFC PUMP",
  "INDIAN OIL",
  "HP PETROL PUMP",
  "BPCL"
];
const OPERATOR_MASTER = [
  "RAKESH",
  "MAHESH KUMAR",
  "RUPESH JI",
  "DHARMENDRA",
  "VINOD",
  "PIYUSH",
  "IMRAN"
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
const STORAGE_KEY = "dieselTracker.state.v1";
const SHEET_URL_KEY = "dieselTracker.googleSheetUrl";
const LISTS_KEY = "dieselTracker.lists.v1";
const BUILD_STAMP = "v1.1-lists-ai";
const EMPTY_LISTS = {
  equipment: [],
  operator: [],
  supplier: [],
  issuedBy: []
};
const LIST_FIELD_LABELS = {
  equipment: "Equipment",
  operator: "Operator",
  supplier: "Supplier",
  issuedBy: "Issued By"
};
function loadLists() {
  if (typeof window === "undefined") return { ...EMPTY_LISTS };
  try {
    const raw = window.localStorage.getItem(LISTS_KEY);
    if (!raw) return { ...EMPTY_LISTS };
    const parsed = JSON.parse(raw);
    return {
      equipment: Array.isArray(parsed.equipment) ? parsed.equipment : [],
      operator: Array.isArray(parsed.operator) ? parsed.operator : [],
      supplier: Array.isArray(parsed.supplier) ? parsed.supplier : [],
      issuedBy: Array.isArray(parsed.issuedBy) ? parsed.issuedBy : []
    };
  } catch {
    return { ...EMPTY_LISTS };
  }
}
function mergeOptions(seed, custom) {
  const seen = /* @__PURE__ */ new Set();
  const out = [];
  for (const v of [...seed, ...custom]) {
    const t = v.trim();
    if (!t) continue;
    const k = t.toLowerCase();
    if (seen.has(k)) continue;
    seen.add(k);
    out.push(t);
  }
  return out;
}
function blankIssue() {
  return {
    id: crypto.randomUUID(),
    equipment: "",
    operator: "",
    qty: "",
    kmReading: "",
    hmrReading: "",
    slipSrNo: "",
    issuedBy: "",
    remarks: "",
    kmPhotoUrl: "",
    hmrPhotoUrl: "",
    slipPhotoUrl: ""
  };
}
function blankPurchase() {
  return {
    id: crypto.randomUUID(),
    supplier: "",
    billNo: "",
    qty: "",
    rate: "",
    calibrationOk: "",
    waterPartyOk: "",
    waterSivplOk: "",
    tankerMeterBefore: "",
    tankerMeterAfter: "",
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
function sheetTabFromIso(iso, mode) {
  const monthName = monthFromIso(iso);
  const yy = (iso || "").split("-")[0]?.slice(-2) ?? "";
  if (!monthName || !yy) return mode;
  return `${mode}-${monthName}.${yy}`;
}
function diff1(a, b) {
  const o = parseFloat(a);
  const c = parseFloat(b);
  if (Number.isNaN(o) || Number.isNaN(c)) return null;
  return Math.round((c - o) * 100) / 100;
}
function num(v) {
  const n = parseFloat(v);
  return Number.isNaN(n) ? 0 : n;
}
function cleanNum(v) {
  if (!v) return "";
  const m = v.replace(/[, ]/g, "").match(/-?\d+(?:\.\d+)?/);
  return m ? m[0] : v.trim();
}
function readFileAsBase64(file) {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onerror = () => reject(new Error("Could not read the file."));
    reader.onload = () => {
      const result = String(reader.result || "");
      const comma = result.indexOf(",");
      resolve({
        base64: comma >= 0 ? result.slice(comma + 1) : result,
        mimeType: file.type || "image/jpeg"
      });
    };
    reader.readAsDataURL(file);
  });
}
async function compressImage(file) {
  if (!file.type.startsWith("image/")) return file;
  if (file.size < 7e5) return file;
  const dataUrl = await new Promise((resolve, reject) => {
    const r = new FileReader();
    r.onload = () => resolve(String(r.result || ""));
    r.onerror = () => reject(new Error("read failed"));
    r.readAsDataURL(file);
  });
  const img = await new Promise((resolve, reject) => {
    const i = new Image();
    i.onload = () => resolve(i);
    i.onerror = () => reject(new Error("decode failed"));
    i.src = dataUrl;
  });
  const MAX = 1600;
  let { width, height } = img;
  if (Math.max(width, height) > MAX) {
    const scale = MAX / Math.max(width, height);
    width = Math.round(width * scale);
    height = Math.round(height * scale);
  }
  const canvas = document.createElement("canvas");
  canvas.width = width;
  canvas.height = height;
  const ctx = canvas.getContext("2d");
  if (!ctx) return file;
  ctx.drawImage(img, 0, 0, width, height);
  const blob = await new Promise(
    (resolve) => canvas.toBlob(resolve, "image/jpeg", 0.85)
  );
  if (!blob) return file;
  return new File([blob], file.name, { type: "image/jpeg" });
}
async function callParseSlip(mode, file) {
  const compressed = await compressImage(file);
  const { base64, mimeType } = await readFileAsBase64(compressed);
  const res = await fetch("/api/diesel-slip/parse", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ mode, imageBase64: base64, mimeType })
  });
  const data = await res.json().catch(() => ({}));
  if (!res.ok) {
    throw new Error(data.error || `Slip parse failed (${res.status})`);
  }
  return data.fields ?? {};
}
const ISSUE_HEADERS = [
  "Sl. No",
  "Date",
  "Month",
  "Shift",
  "Filled By",
  "Equipment Name",
  "Operator Name",
  "Qty (Ltr)",
  "KM Reading",
  "HMR Reading",
  "Slip Sr No",
  "Issued By",
  "Remarks"
];
const PURCHASE_HEADERS = [
  "Sl. No",
  "Date",
  "Month",
  "Filled By",
  "Supplier",
  "Bill No",
  "Qty (Ltr)",
  "Rate (per Ltr)",
  "Total Cost",
  "Calibration Check (10 Ltr Jar)",
  "Water Check \u2014 Party Tanker",
  "Water Check \u2014 SIVPL Tanker",
  "Party Tanker Meter \u2014 Before",
  "Party Tanker Meter \u2014 After",
  "Tanker Meter Diff",
  "Remarks"
];
export default function DieselTracker() {
  const [date, setDate] = useState(todayIso());
  const [mode, setModeState] = useState(
    () => readModeFromHash() ?? "Diesel Issue"
  );
  function setMode(next) {
    setModeState(next);
    if (typeof window !== "undefined") {
      const newHash = "#" + MODE_TO_HASH[next];
      if (window.location.hash !== newHash) window.location.hash = newHash;
    }
  }
  useEffect(() => {
    if (typeof window === "undefined") return;
    function onHashChange() {
      const next = readModeFromHash();
      if (next && next !== mode) setModeState(next);
    }
    window.addEventListener("hashchange", onHashChange);
    return () => window.removeEventListener("hashchange", onHashChange);
  }, [mode]);
  useEffect(() => {
    if (typeof window === "undefined") return;
    const expected = "#" + MODE_TO_HASH[mode];
    if (window.location.hash !== expected) {
      window.history.replaceState(null, "", expected);
    }
  }, []);
  const [issueData, setIssueData] = useState({
    shift: "",
    filledBy: "",
    rows: [blankIssue(), blankIssue(), blankIssue()]
  });
  const [purchaseData, setPurchaseData] = useState({
    filledBy: "",
    rows: [blankPurchase()]
  });
  const [showSummary, setShowSummary] = useState(false);
  const [sheetUrl, setSheetUrl] = useState("");
  const [pushStatus, setPushStatus] = useState({ state: "idle", message: "" });
  const [pushing, setPushing] = useState(false);
  const [showErrors, setShowErrors] = useState(false);
  const [lists, setLists] = useState(() => loadLists());
  const equipmentOptions = useMemo(
    () => mergeOptions(EQUIPMENT_MASTER, lists.equipment),
    [lists.equipment]
  );
  const operatorOptions = useMemo(
    () => mergeOptions(OPERATOR_MASTER, lists.operator),
    [lists.operator]
  );
  const supplierOptions = useMemo(
    () => mergeOptions(SUPPLIER_MASTER, lists.supplier),
    [lists.supplier]
  );
  const issuedByOptions = useMemo(
    () => mergeOptions([], lists.issuedBy),
    [lists.issuedBy]
  );
  function addToList(field, value) {
    const v = value.trim();
    if (!v) return;
    const seed = field === "equipment" ? EQUIPMENT_MASTER : field === "operator" ? OPERATOR_MASTER : field === "supplier" ? SUPPLIER_MASTER : [];
    const lower = v.toLowerCase();
    if (seed.some((s) => s.toLowerCase() === lower)) return;
    setLists((prev) => {
      if (prev[field].some((s) => s.toLowerCase() === lower)) return prev;
      return { ...prev, [field]: [...prev[field], v] };
    });
  }
  function removeFromList(field, value) {
    setLists((prev) => ({
      ...prev,
      [field]: prev[field].filter((s) => s !== value)
    }));
  }
  useEffect(() => {
    try {
      localStorage.setItem(LISTS_KEY, JSON.stringify(lists));
    } catch {
    }
  }, [lists]);
  const [scanningRowId, setScanningRowId] = useState(null);
  const [scanError, setScanError] = useState("");
  async function scanIssueSlip(rowId, file) {
    setScanError("");
    setScanningRowId(rowId);
    try {
      void (async () => {
        try {
          const small = await compressImage(file);
          const path = await uploadPhoto(small);
          setIssueData((prev) => ({
            ...prev,
            rows: prev.rows.map(
              (r) => r.id === rowId && !r.slipPhotoUrl ? { ...r, slipPhotoUrl: path } : r
            )
          }));
        } catch (e) {
          console.warn("[DieselTracker] slip photo auto-upload failed", e);
        }
      })();
      const fields = await callParseSlip("issue", file);
      if (fields.equipment) addToList("equipment", fields.equipment);
      if (fields.operator) addToList("operator", fields.operator);
      if (fields.issuedBy) addToList("issuedBy", fields.issuedBy);
      setIssueData((prev) => ({
        ...prev,
        rows: prev.rows.map((r) => {
          if (r.id !== rowId) return r;
          const fill = (k, v) => !r[k] && v ? { [k]: v } : {};
          return {
            ...r,
            ...fill("equipment", fields.equipment ?? ""),
            ...fill("operator", fields.operator ?? ""),
            ...fill("qty", cleanNum(fields.qty ?? "")),
            ...fill("kmReading", cleanNum(fields.kmReading ?? "")),
            ...fill("hmrReading", cleanNum(fields.hmrReading ?? "")),
            ...fill("slipSrNo", fields.slipSrNo ?? ""),
            ...fill("issuedBy", fields.issuedBy ?? ""),
            ...fill("remarks", fields.remarks ?? "")
          };
        })
      }));
    } catch (err) {
      setScanError(
        err instanceof Error ? err.message : "Could not read the slip."
      );
    } finally {
      setScanningRowId(null);
    }
  }
  async function scanPurchaseSlip(rowId, file) {
    setScanError("");
    setScanningRowId(rowId);
    try {
      const fields = await callParseSlip("purchase", file);
      if (fields.supplier) addToList("supplier", fields.supplier);
      setPurchaseData((prev) => ({
        ...prev,
        rows: prev.rows.map((r) => {
          if (r.id !== rowId) return r;
          const fill = (k, v) => !r[k] && v ? { [k]: v } : {};
          return {
            ...r,
            ...fill("supplier", fields.supplier ?? ""),
            ...fill("billNo", fields.billNo ?? ""),
            ...fill("qty", cleanNum(fields.qty ?? "")),
            ...fill("rate", cleanNum(fields.rate ?? "")),
            ...fill("tankerMeterBefore", cleanNum(fields.tankerMeterBefore ?? "")),
            ...fill("tankerMeterAfter", cleanNum(fields.tankerMeterAfter ?? "")),
            ...fill("remarks", fields.remarks ?? "")
          };
        })
      }));
    } catch (err) {
      setScanError(
        err instanceof Error ? err.message : "Could not read the slip."
      );
    } finally {
      setScanningRowId(null);
    }
  }
  useEffect(() => {
    try {
      const raw = localStorage.getItem(STORAGE_KEY);
      if (raw) {
        const s = JSON.parse(raw);
        if (s.date) setDate(s.date);
        if (s.issueData) {
          const rows = Array.isArray(s.issueData.rows) && s.issueData.rows.length ? s.issueData.rows.map((r) => ({
            ...blankIssue(),
            ...r,
            id: r.id ?? crypto.randomUUID()
          })) : [blankIssue(), blankIssue(), blankIssue()];
          setIssueData({
            shift: s.issueData.shift ?? "",
            filledBy: s.issueData.filledBy ?? "",
            rows
          });
        }
        if (s.purchaseData) {
          const rows = Array.isArray(s.purchaseData.rows) && s.purchaseData.rows.length ? s.purchaseData.rows.map((r) => ({
            ...blankPurchase(),
            ...r,
            id: r.id ?? crypto.randomUUID()
          })) : [blankPurchase()];
          setPurchaseData({
            filledBy: s.purchaseData.filledBy ?? "",
            rows
          });
        }
      }
      const url = localStorage.getItem(SHEET_URL_KEY);
      if (url) setSheetUrl(url);
    } catch {
    }
  }, []);
  useEffect(() => {
    try {
      localStorage.setItem(
        STORAGE_KEY,
        JSON.stringify({ date, issueData, purchaseData })
      );
    } catch {
    }
  }, [date, issueData, purchaseData]);
  useEffect(() => {
    try {
      localStorage.setItem(SHEET_URL_KEY, sheetUrl);
    } catch {
    }
  }, [sheetUrl]);
  function patchIssueRow(id, patch) {
    setIssueData((prev) => ({
      ...prev,
      rows: prev.rows.map((r) => r.id === id ? { ...r, ...patch } : r)
    }));
  }
  function addIssueRow() {
    setIssueData((prev) => ({ ...prev, rows: [...prev.rows, blankIssue()] }));
  }
  function deleteIssueRow(id) {
    setIssueData((prev) => ({
      ...prev,
      rows: prev.rows.length === 1 ? [blankIssue()] : prev.rows.filter((r) => r.id !== id)
    }));
  }
  function patchPurchaseRow(id, patch) {
    setPurchaseData((prev) => ({
      ...prev,
      rows: prev.rows.map((r) => r.id === id ? { ...r, ...patch } : r)
    }));
  }
  function addPurchaseRow() {
    setPurchaseData((prev) => ({
      ...prev,
      rows: [...prev.rows, blankPurchase()]
    }));
  }
  function deletePurchaseRow(id) {
    setPurchaseData((prev) => ({
      ...prev,
      rows: prev.rows.length === 1 ? [blankPurchase()] : prev.rows.filter((r) => r.id !== id)
    }));
  }
  const month = monthFromIso(date);
  const startedIssueRows = useMemo(
    () => issueData.rows.filter(
      (r) => r.equipment.trim() || r.operator.trim() || r.qty.trim() || r.kmReading.trim() || r.hmrReading.trim() || r.slipSrNo.trim() || r.issuedBy.trim() || r.remarks.trim() || // A row with only a photo (e.g. user snapped the meter first,
      // hasn't typed numbers yet) still counts as started — otherwise
      // we'd drop the upload silently from the push payload.
      r.kmPhotoUrl || r.hmrPhotoUrl || r.slipPhotoUrl
    ),
    [issueData.rows]
  );
  const totalIssueQty = useMemo(
    () => startedIssueRows.reduce((acc, r) => acc + num(r.qty), 0),
    [startedIssueRows]
  );
  const startedPurchaseRows = useMemo(
    () => purchaseData.rows.filter(
      (r) => r.supplier.trim() || r.billNo.trim() || r.qty.trim() || r.rate.trim() || r.tankerMeterBefore.trim() || r.tankerMeterAfter.trim() || r.remarks.trim()
    ),
    [purchaseData.rows]
  );
  const totalPurchaseQty = useMemo(
    () => startedPurchaseRows.reduce((acc, r) => acc + num(r.qty), 0),
    [startedPurchaseRows]
  );
  const totalPurchaseCost = useMemo(
    () => startedPurchaseRows.reduce(
      (acc, r) => acc + num(r.qty) * num(r.rate),
      0
    ),
    [startedPurchaseRows]
  );
  const issueHeaderMissing = useMemo(() => {
    const m = /* @__PURE__ */ new Set();
    if (!date) m.add("date");
    if (!issueData.shift.trim()) m.add("shift");
    if (!issueData.filledBy.trim()) m.add("filledBy");
    return m;
  }, [date, issueData.shift, issueData.filledBy]);
  const issueRowMissing = useMemo(() => {
    const m = /* @__PURE__ */ new Map();
    for (const r of startedIssueRows) {
      const miss = /* @__PURE__ */ new Set();
      if (!r.equipment.trim()) miss.add("equipment");
      if (!r.qty.trim()) miss.add("qty");
      if (miss.size) m.set(r.id, miss);
    }
    return m;
  }, [startedIssueRows]);
  const purchaseHeaderMissing = useMemo(() => {
    const m = /* @__PURE__ */ new Set();
    if (!date) m.add("date");
    if (!purchaseData.filledBy.trim()) m.add("filledBy");
    return m;
  }, [date, purchaseData.filledBy]);
  const purchaseRowMissing = useMemo(() => {
    const m = /* @__PURE__ */ new Map();
    for (const r of startedPurchaseRows) {
      const miss = /* @__PURE__ */ new Set();
      if (!r.supplier.trim()) miss.add("supplier");
      if (!r.qty.trim()) miss.add("qty");
      if (miss.size) m.set(r.id, miss);
    }
    return m;
  }, [startedPurchaseRows]);
  function validate() {
    const errs = [];
    if (mode === "Diesel Issue") {
      if (issueHeaderMissing.has("date")) errs.push("Date is required");
      if (issueHeaderMissing.has("shift")) errs.push("Shift is required");
      if (issueHeaderMissing.has("filledBy"))
        errs.push("Filled By is required");
      if (startedIssueRows.length === 0) {
        errs.push("Add at least one row with Equipment + Qty");
      } else if (issueRowMissing.size) {
        const idxs = startedIssueRows.map((r, i) => issueRowMissing.has(r.id) ? i + 1 : null).filter((x) => x !== null);
        errs.push(`Equipment & Qty missing in row ${idxs.join(", ")}`);
      }
    } else {
      if (purchaseHeaderMissing.has("date")) errs.push("Date is required");
      if (purchaseHeaderMissing.has("filledBy"))
        errs.push("Filled By is required");
      if (startedPurchaseRows.length === 0) {
        errs.push("Add at least one row with Supplier + Qty");
      } else if (purchaseRowMissing.size) {
        const idxs = startedPurchaseRows.map((r, i) => purchaseRowMissing.has(r.id) ? i + 1 : null).filter((x) => x !== null);
        errs.push(`Supplier & Qty missing in row ${idxs.join(", ")}`);
      }
    }
    return errs;
  }
  function buildPayload() {
    if (mode === "Diesel Issue") {
      return {
        sheetTab: sheetTabFromIso(date, mode),
        headers: ISSUE_HEADERS,
        rows: startedIssueRows.map((r, i) => [
          i + 1,
          formatDateDmy(date),
          month,
          issueData.shift,
          issueData.filledBy,
          r.equipment,
          r.operator,
          r.qty,
          r.kmReading,
          r.hmrReading,
          r.slipSrNo,
          r.issuedBy,
          r.remarks
        ])
      };
    }
    return {
      sheetTab: sheetTabFromIso(date, mode),
      headers: PURCHASE_HEADERS,
      rows: startedPurchaseRows.map((r, i) => {
        const total = num(r.qty) * num(r.rate);
        const meterDiff = diff1(r.tankerMeterBefore, r.tankerMeterAfter);
        return [
          i + 1,
          formatDateDmy(date),
          month,
          purchaseData.filledBy,
          r.supplier,
          r.billNo,
          r.qty,
          r.rate,
          total ? total.toFixed(2) : "",
          r.calibrationOk,
          r.waterPartyOk,
          r.waterSivplOk,
          r.tankerMeterBefore,
          r.tankerMeterAfter,
          meterDiff === null ? "" : meterDiff.toFixed(2),
          r.remarks
        ];
      })
    };
  }
  const iframeRef = useRef(null);
  const formRef = useRef(null);
  const pushingRef = useRef(false);
  const pushTimeoutRef = useRef(null);
  useEffect(() => {
    return () => {
      if (pushTimeoutRef.current !== null)
        window.clearTimeout(pushTimeoutRef.current);
    };
  }, []);
  function pushToSheet() {
    if (pushingRef.current) return;
    const errs = validate();
    if (errs.length) {
      setShowErrors(true);
      setPushStatus({ state: "err", message: errs.join(" \xB7 ") });
      return;
    }
    const url = sheetUrl.trim();
    if (!url) {
      setShowErrors(true);
      setPushStatus({
        state: "err",
        message: "Paste your Apps Script Web App URL first."
      });
      return;
    }
    setShowErrors(false);
    setPushStatus({ state: "sending", message: "Submitting to Google Sheet\u2026" });
    const iframe = iframeRef.current;
    const form = formRef.current;
    if (!iframe || !form) return;
    form.action = url;
    const inp = form.querySelector('input[name="payload"]');
    if (inp) inp.value = JSON.stringify(buildPayload());
    pushingRef.current = true;
    setPushing(true);
    form.submit();
    if (pushTimeoutRef.current !== null)
      window.clearTimeout(pushTimeoutRef.current);
    const tabName = sheetTabFromIso(date, mode);
    const rowCount = mode === "Diesel Issue" ? startedIssueRows.length : startedPurchaseRows.length;
    let dbDetailPromise = Promise.resolve("");
    if (mode === "Diesel Issue") {
      const dbRows = startedIssueRows.map((r) => ({
        date: formatDateDmy(date),
        shift: issueData.shift,
        filledBy: issueData.filledBy,
        equipment: r.equipment,
        operator: r.operator,
        qtyLitres: r.qty,
        kmReading: r.kmReading || null,
        hmrReading: r.hmrReading || null,
        slipSrNo: r.slipSrNo,
        issuedBy: r.issuedBy,
        remarks: r.remarks,
        kmPhotoUrl: r.kmPhotoUrl || null,
        hmrPhotoUrl: r.hmrPhotoUrl || null,
        slipPhotoUrl: r.slipPhotoUrl || null
      }));
      const DB_TIMEOUT_MS = 5e3;
      const dbFetch = fetch("/api/diesel-issue/bulk", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ rows: dbRows })
      }).then(async (r) => {
        const j = await r.json().catch(() => ({}));
        if (r.ok && j?.ok) {
          console.log("[DieselTracker] DB push ok", j);
          return ` Reports DB: ${j.inserted} row(s) saved.`;
        }
        console.warn("[DieselTracker] DB push failed", j);
        return ` (Reports DB save failed \u2014 sheet is fine.)`;
      }).catch((err) => {
        console.warn("[DieselTracker] DB push error", err);
        return ` (Reports DB unreachable \u2014 sheet is fine.)`;
      });
      const dbTimeout = new Promise(
        (resolve) => window.setTimeout(
          () => resolve(` (Reports DB still saving \u2014 sheet is fine.)`),
          DB_TIMEOUT_MS
        )
      );
      dbDetailPromise = Promise.race([dbFetch, dbTimeout]);
    }
    pushTimeoutRef.current = window.setTimeout(async () => {
      pushTimeoutRef.current = null;
      pushingRef.current = false;
      setPushing(false);
      const dbDetail = await dbDetailPromise;
      setPushStatus({
        state: "ok",
        message: `Submitted ${rowCount} row(s) to tab "${tabName}". Open your Google Sheet to verify the rows landed.${dbDetail}`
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
    const payload = buildPayload();
    const lines = [payload.headers.join(",")];
    for (const row of payload.rows) {
      const cells = row.map((v) => {
        const s = String(v ?? "");
        return /[",\n]/.test(s) ? `"${s.replace(/"/g, '""')}"` : s;
      });
      lines.push(cells.join(","));
    }
    const blob = new Blob([lines.join("\n")], {
      type: "text/csv;charset=utf-8;"
    });
    const a = document.createElement("a");
    a.href = URL.createObjectURL(blob);
    a.download = `${MODE_META[mode].tabSlug}-${date}.csv`;
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
  }
  function clearAll() {
    if (!window.confirm("Clear all rows and header fields for this tab?"))
      return;
    if (mode === "Diesel Issue") {
      setIssueData({
        shift: "",
        filledBy: "",
        rows: [blankIssue(), blankIssue(), blankIssue()]
      });
    } else {
      setPurchaseData({ filledBy: "", rows: [blankPurchase()] });
    }
  }
  return <div className="min-h-screen bg-background text-foreground p-3 sm:p-6">
      <div className="mx-auto max-w-7xl space-y-4">
        {
    /* Banner */
  }
        <div
    className={"rounded-xl px-4 py-3 flex items-center gap-3 shadow-sm " + MODE_META[mode].bannerClass}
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
              {mode}
            </div>
            <div className="text-[11px] opacity-80">
              {MODE_META[mode].subtitle} · #{MODE_TO_HASH[mode]} · {BUILD_STAMP}
            </div>
          </div>
          <a
    href={`${import.meta.env.BASE_URL.replace(/\/$/, "")}/reports`}
    className="text-sm px-3 py-1.5 rounded-md bg-white/15 hover:bg-white/25 backdrop-blur"
    title="Open Diesel Reports"
    data-testid="link-reports"
  >
            Reports →
          </a>
        </div>

        {
    /* Mode toggle */
  }
        <div className="rounded-xl border border-card-border bg-card p-1.5 flex gap-1.5">
          {MODES.map((m) => {
    const active = m === mode;
    return <button
      key={m}
      type="button"
      onClick={() => setMode(m)}
      className={"flex-1 rounded-lg px-3 py-2.5 text-sm font-semibold transition " + (active ? MODE_META[m].cardClass : "bg-muted/40 hover:bg-muted text-foreground")}
      aria-pressed={active}
    >
                <div className="leading-tight">{m}</div>
                <div
      className={"text-[11px] font-normal mt-0.5 " + (active ? "opacity-90" : "text-muted-foreground")}
    >
                  {MODE_META[m].subtitle}
                </div>
              </button>;
  })}
        </div>

        {
    /* Header card — fields differ slightly per mode */
  }
        {mode === "Diesel Issue" ? <div className="rounded-xl border border-card-border bg-card p-4 grid grid-cols-2 sm:grid-cols-4 gap-3">
            <Field label="Date" required>
              <input
    type="date"
    value={date}
    onChange={(e) => setDate(e.target.value)}
    className={inputCls(
      showErrors && issueHeaderMissing.has("date")
    )}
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
    value={issueData.shift}
    onChange={(e) => setIssueData((p) => ({ ...p, shift: e.target.value }))}
    className={inputCls(
      showErrors && issueHeaderMissing.has("shift")
    )}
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
    value={issueData.filledBy}
    onChange={(e) => setIssueData((p) => ({ ...p, filledBy: e.target.value }))}
    className={inputCls(
      showErrors && issueHeaderMissing.has("filledBy")
    )}
  />
            </Field>
          </div> : <div className="rounded-xl border border-card-border bg-card p-4 grid grid-cols-2 sm:grid-cols-3 gap-3">
            <Field label="Date" required>
              <input
    type="date"
    value={date}
    onChange={(e) => setDate(e.target.value)}
    className={inputCls(
      showErrors && purchaseHeaderMissing.has("date")
    )}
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
            <Field label="Filled By" required>
              <input
    type="text"
    placeholder="Name"
    value={purchaseData.filledBy}
    onChange={(e) => setPurchaseData((p) => ({ ...p, filledBy: e.target.value }))}
    className={inputCls(
      showErrors && purchaseHeaderMissing.has("filledBy")
    )}
  />
            </Field>
          </div>}

        {
    /* AI scan error toast (shows above the table when a scan fails) */
  }
        {scanError && <div className="rounded-md bg-red-500/10 text-red-700 dark:text-red-400 px-3 py-2 text-xs flex items-center justify-between gap-3">
            <span>📷 Slip scan: {scanError}</span>
            <button
    type="button"
    onClick={() => setScanError("")}
    className="text-xs underline"
  >
              Dismiss
            </button>
          </div>}

        {
    /* Rows table */
  }
        {mode === "Diesel Issue" ? <IssueTable
    rows={issueData.rows}
    onPatch={patchIssueRow}
    onDelete={deleteIssueRow}
    onAdd={addIssueRow}
    showErrors={showErrors}
    rowMissing={issueRowMissing}
    equipmentOptions={equipmentOptions}
    operatorOptions={operatorOptions}
    issuedByOptions={issuedByOptions}
    onAddListValue={addToList}
    onScan={scanIssueSlip}
    scanningRowId={scanningRowId}
  /> : <PurchaseTable
    rows={purchaseData.rows}
    onPatch={patchPurchaseRow}
    onDelete={deletePurchaseRow}
    onAdd={addPurchaseRow}
    showErrors={showErrors}
    rowMissing={purchaseRowMissing}
    supplierOptions={supplierOptions}
    onAddListValue={addToList}
    onScan={scanPurchaseSlip}
    scanningRowId={scanningRowId}
  />}

        {
    /* Stats */
  }
        {mode === "Diesel Issue" ? <div className="grid grid-cols-2 sm:grid-cols-3 gap-3">
            <Stat
    label="Entries"
    value={startedIssueRows.length.toString()}
  />
            <Stat
    label="Total Qty (Ltr)"
    value={totalIssueQty.toFixed(2)}
  />
            <Stat
    label="Tab"
    value={sheetTabFromIso(date, mode)}
    small
  />
          </div> : <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
            <Stat
    label="Entries"
    value={startedPurchaseRows.length.toString()}
  />
            <Stat
    label="Total Qty (Ltr)"
    value={totalPurchaseQty.toFixed(2)}
  />
            <Stat
    label="Total Cost (₹)"
    value={totalPurchaseCost.toFixed(2)}
  />
            <Stat
    label="Tab"
    value={sheetTabFromIso(date, mode)}
    small
  />
          </div>}

        {
    /* Summary toggle */
  }
        <button
    type="button"
    onClick={() => setShowSummary((s) => !s)}
    className="w-full rounded-xl border border-card-border bg-card py-3 font-medium hover:bg-muted/40"
  >
          {showSummary ? "Hide Summary \u25B4" : "View Summary \u2197"}
        </button>

        {showSummary && (mode === "Diesel Issue" ? <IssueSummary
    date={date}
    month={month}
    shift={issueData.shift}
    filledBy={issueData.filledBy}
    rows={startedIssueRows}
    totalQty={totalIssueQty}
  /> : <PurchaseSummary
    date={date}
    month={month}
    filledBy={purchaseData.filledBy}
    rows={startedPurchaseRows}
    totalQty={totalPurchaseQty}
    totalCost={totalPurchaseCost}
  />)}

        {
    /* Manage user-added dropdown lists */
  }
        <ManageListsPanel lists={lists} onRemove={removeFromList} />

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
    disabled={pushing}
    className="rounded-md bg-primary text-primary-foreground px-4 py-2 text-sm font-medium hover:opacity-90 disabled:opacity-60 disabled:cursor-not-allowed"
  >
              {pushing ? "Submitting\u2026" : "Push to Sheet"}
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
            <summary className="cursor-pointer">
              How to set up the Google Sheet (one-time)
            </summary>
            <ol className="mt-2 list-decimal ml-5 space-y-1">
              <li>Open the Google Sheet you want to push to.</li>
              <li>
                Extensions → Apps Script. Paste the snippet below. Save.
              </li>
              <li>
                Deploy → New deployment → Web app → Execute as: <b>Me</b> →
                Access: <b>Anyone</b>.
              </li>
              <li>
                Copy the /exec URL and paste it above. Header row is created
                automatically on the first push to a new tab.
              </li>
              <li>
                Issue and Purchase land in different monthly tabs (e.g.{" "}
                <i>Diesel Issue-April.26</i>, <i>Diesel Purchase-April.26</i>),
                so you can use the same URL / spreadsheet for both.
              </li>
            </ol>
            <pre className="mt-2 bg-muted p-2 rounded-md whitespace-pre-wrap break-all">
{`function doPost(e){
  const ss = SpreadsheetApp.getActiveSpreadsheet();
  const raw = (e && e.parameter && e.parameter.payload) ||
              (e && e.postData && e.postData.contents) || "{}";
  const p = JSON.parse(raw);

  // Pick / create the monthly tab, e.g. "Diesel Issue-April.26"
  const tabName = (p.sheetTab || "Diesel").toString().slice(0, 100);
  let sh = ss.getSheetByName(tabName);
  if (!sh) sh = ss.insertSheet(tabName);

  // Headers come from the payload so the same script handles Issue + Purchase
  const headers = Array.isArray(p.headers) && p.headers.length
    ? p.headers : ["Sl. No","Date","Notes"];
  if (sh.getLastRow() === 0) sh.appendRow(headers);

  // Continue Sl. No from this tab's current row count (overrides col 0)
  const startSl = Math.max(0, sh.getLastRow() - 1) + 1;
  const rows = (p.rows || []).map(function(r, i){
    const out = r.slice();
    out[0] = startSl + i;
    return out;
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
    name="diesel-tracker-sink"
    style={{ display: "none" }}
    title="sheet-sink"
  />
        <form
    ref={formRef}
    method="POST"
    target="diesel-tracker-sink"
    encType="application/x-www-form-urlencoded"
    style={{ display: "none" }}
  >
          <input type="hidden" name="payload" value="" />
        </form>
      </div>
    </div>;
}
function inputCls(invalid) {
  return "w-full bg-background border rounded-md px-2 py-2 text-sm " + (invalid ? "border-red-500" : "border-input");
}
async function uploadPhoto(file) {
  const r1 = await fetch("/api/storage/uploads/request-url", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({
      name: file.name || "photo.jpg",
      size: file.size,
      contentType: file.type || "image/jpeg"
    })
  });
  if (!r1.ok) {
    const j = await r1.json().catch(() => ({}));
    throw new Error(j?.error || `Upload URL request failed (${r1.status})`);
  }
  const { uploadURL, objectPath } = await r1.json();
  const put = await fetch(uploadURL, {
    method: "PUT",
    headers: { "Content-Type": file.type || "image/jpeg" },
    body: file
  });
  if (!put.ok) throw new Error(`Upload failed (${put.status})`);
  return objectPath;
}
function photoSrc(objectPath) {
  return `/api/storage${objectPath}`;
}
function PhotoCell({
  value,
  onChange,
  label
}) {
  const inputRef = useRef(null);
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState("");
  const [preview, setPreview] = useState(false);
  async function onPick(e) {
    const f = e.target.files?.[0];
    e.currentTarget.value = "";
    if (!f) return;
    setErr("");
    setBusy(true);
    try {
      const small = await compressImage(f);
      const path = await uploadPhoto(small);
      onChange(path);
    } catch (e2) {
      setErr(e2 instanceof Error ? e2.message : "Upload failed");
    } finally {
      setBusy(false);
    }
  }
  return <div className="flex items-center gap-1.5">
      <input
    ref={inputRef}
    type="file"
    accept="image/*"
    capture="environment"
    className="hidden"
    onChange={onPick}
  />
      {value ? <>
          <button
    type="button"
    onClick={() => setPreview(true)}
    className="w-10 h-10 rounded border border-card-border overflow-hidden bg-muted flex-shrink-0 hover:ring-2 hover:ring-amber-400"
    title={`View ${label}`}
  >
            <img
    src={photoSrc(value)}
    alt={label}
    className="w-full h-full object-cover"
  />
          </button>
          <button
    type="button"
    onClick={() => onChange("")}
    className="text-xs text-muted-foreground hover:text-destructive px-1"
    title="Remove photo"
  >
            ×
          </button>
        </> : <button
    type="button"
    onClick={() => inputRef.current?.click()}
    disabled={busy}
    className="px-2 py-1.5 text-xs rounded border border-dashed border-card-border hover:bg-muted/40 disabled:opacity-50 whitespace-nowrap"
    title={`Capture ${label}`}
  >
          {busy ? "\u2026" : "\u{1F4F7} Add"}
        </button>}
      {err && <span className="text-[10px] text-destructive" title={err}>
          !
        </span>}
      {preview && value && <div
    className="fixed inset-0 z-50 bg-black/80 flex items-center justify-center p-4"
    onClick={() => setPreview(false)}
  >
          <img
    src={photoSrc(value)}
    alt={label}
    className="max-w-full max-h-full object-contain rounded"
  />
        </div>}
    </div>;
}
function IssueTable({
  rows,
  onPatch,
  onDelete,
  onAdd,
  showErrors,
  rowMissing,
  equipmentOptions,
  operatorOptions,
  issuedByOptions,
  onAddListValue,
  onScan,
  scanningRowId
}) {
  return <div className="rounded-xl border border-card-border bg-card overflow-hidden">
      <div className="overflow-x-auto">
        <table className="w-full text-sm">
          <thead className="bg-muted/40 text-left">
            <tr>
              <Th className="w-10">#</Th>
              <Th className="w-24">Slip</Th>
              <Th>Equipment</Th>
              <Th>Operator</Th>
              <Th>Qty (Ltr)</Th>
              <Th>KM Reading</Th>
              <Th className="w-28">KM Photo</Th>
              <Th>HMR Reading</Th>
              <Th className="w-28">HMR Photo</Th>
              <Th>Slip Sr No</Th>
              <Th className="w-28">Slip Photo</Th>
              <Th>Issued By</Th>
              <Th>Remarks</Th>
              <Th className="w-10" />
            </tr>
          </thead>
          <tbody>
            {rows.map((r, i) => {
    const miss = rowMissing.get(r.id);
    return <tr key={r.id} className="border-t border-card-border">
                  <Td>
                    <div className="text-xs text-muted-foreground text-center">
                      {i + 1}
                    </div>
                  </Td>
                  <Td>
                    <ScanSlipButton
      busy={scanningRowId === r.id}
      anyBusy={scanningRowId !== null}
      onPick={(file) => onScan(r.id, file)}
    />
                  </Td>
                  <Td>
                    <ComboInput
      value={r.equipment}
      options={equipmentOptions}
      placeholder="Equipment"
      onChange={(v) => onPatch(r.id, { equipment: v })}
      onCommit={(v) => onAddListValue("equipment", v)}
      invalid={showErrors && miss?.has("equipment")}
    />
                  </Td>
                  <Td>
                    <ComboInput
      value={r.operator}
      options={operatorOptions}
      placeholder="Operator"
      onChange={(v) => onPatch(r.id, { operator: v })}
      onCommit={(v) => onAddListValue("operator", v)}
    />
                  </Td>
                  <Td>
                    <NumInput
      value={r.qty}
      onChange={(v) => onPatch(r.id, { qty: v })}
      invalid={showErrors && miss?.has("qty")}
    />
                  </Td>
                  <Td>
                    <NumInput
      value={r.kmReading}
      onChange={(v) => onPatch(r.id, { kmReading: v })}
    />
                  </Td>
                  <Td>
                    <PhotoCell
      value={r.kmPhotoUrl}
      onChange={(v) => onPatch(r.id, { kmPhotoUrl: v })}
      label="KM meter photo"
    />
                  </Td>
                  <Td>
                    <NumInput
      value={r.hmrReading}
      onChange={(v) => onPatch(r.id, { hmrReading: v })}
    />
                  </Td>
                  <Td>
                    <PhotoCell
      value={r.hmrPhotoUrl}
      onChange={(v) => onPatch(r.id, { hmrPhotoUrl: v })}
      label="HMR meter photo"
    />
                  </Td>
                  <Td>
                    <TextInput
      value={r.slipSrNo}
      onChange={(v) => onPatch(r.id, { slipSrNo: v })}
    />
                  </Td>
                  <Td>
                    <PhotoCell
      value={r.slipPhotoUrl}
      onChange={(v) => onPatch(r.id, { slipPhotoUrl: v })}
      label="Slip photo"
    />
                  </Td>
                  <Td>
                    <ComboInput
      value={r.issuedBy}
      options={issuedByOptions}
      placeholder="Issued by"
      onChange={(v) => onPatch(r.id, { issuedBy: v })}
      onCommit={(v) => onAddListValue("issuedBy", v)}
    />
                  </Td>
                  <Td>
                    <TextInput
      value={r.remarks}
      onChange={(v) => onPatch(r.id, { remarks: v })}
    />
                  </Td>
                  <Td>
                    <button
      type="button"
      onClick={() => onDelete(r.id)}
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
    onClick={onAdd}
    className="w-full py-3 text-sm font-medium border-t border-card-border hover:bg-muted/40"
  >
        + Add Row
      </button>
    </div>;
}
function PurchaseTable({
  rows,
  onPatch,
  onDelete,
  onAdd,
  showErrors,
  rowMissing,
  supplierOptions,
  onAddListValue,
  onScan,
  scanningRowId
}) {
  return <div className="rounded-xl border border-card-border bg-card overflow-hidden">
      <div className="overflow-x-auto">
        <table className="w-full text-sm">
          <thead className="bg-muted/40 text-left">
            <tr>
              <Th className="w-10">#</Th>
              <Th className="w-24">Slip</Th>
              <Th>Supplier</Th>
              <Th>Bill No</Th>
              <Th>Qty (Ltr)</Th>
              <Th>Rate / Ltr</Th>
              <Th>Total (₹)</Th>
              <Th>Calibration (10L Jar)</Th>
              <Th>Water — Party</Th>
              <Th>Water — SIVPL</Th>
              <Th>Tanker Meter Before</Th>
              <Th>Tanker Meter After</Th>
              <Th>Diff</Th>
              <Th>Remarks</Th>
              <Th className="w-10" />
            </tr>
          </thead>
          <tbody>
            {rows.map((r, i) => {
    const miss = rowMissing.get(r.id);
    const total = num(r.qty) * num(r.rate);
    const meterDiff = diff1(
      r.tankerMeterBefore,
      r.tankerMeterAfter
    );
    return <tr key={r.id} className="border-t border-card-border">
                  <Td>
                    <div className="text-xs text-muted-foreground text-center">
                      {i + 1}
                    </div>
                  </Td>
                  <Td>
                    <ScanSlipButton
      busy={scanningRowId === r.id}
      anyBusy={scanningRowId !== null}
      onPick={(file) => onScan(r.id, file)}
    />
                  </Td>
                  <Td>
                    <ComboInput
      value={r.supplier}
      options={supplierOptions}
      placeholder="Supplier"
      onChange={(v) => onPatch(r.id, { supplier: v })}
      onCommit={(v) => onAddListValue("supplier", v)}
      invalid={showErrors && miss?.has("supplier")}
    />
                  </Td>
                  <Td>
                    <TextInput
      value={r.billNo}
      onChange={(v) => onPatch(r.id, { billNo: v })}
    />
                  </Td>
                  <Td>
                    <NumInput
      value={r.qty}
      onChange={(v) => onPatch(r.id, { qty: v })}
      invalid={showErrors && miss?.has("qty")}
    />
                  </Td>
                  <Td>
                    <NumInput
      value={r.rate}
      onChange={(v) => onPatch(r.id, { rate: v })}
    />
                  </Td>
                  <Td>
                    <div className="px-2 py-1.5 text-right tabular-nums font-medium">
                      {total ? total.toFixed(2) : "-"}
                    </div>
                  </Td>
                  <Td>
                    <YesNoSelect
      value={r.calibrationOk}
      onChange={(v) => onPatch(r.id, { calibrationOk: v })}
    />
                  </Td>
                  <Td>
                    <YesNoSelect
      value={r.waterPartyOk}
      onChange={(v) => onPatch(r.id, { waterPartyOk: v })}
    />
                  </Td>
                  <Td>
                    <YesNoSelect
      value={r.waterSivplOk}
      onChange={(v) => onPatch(r.id, { waterSivplOk: v })}
    />
                  </Td>
                  <Td>
                    <NumInput
      value={r.tankerMeterBefore}
      onChange={(v) => onPatch(r.id, { tankerMeterBefore: v })}
    />
                  </Td>
                  <Td>
                    <NumInput
      value={r.tankerMeterAfter}
      onChange={(v) => onPatch(r.id, { tankerMeterAfter: v })}
    />
                  </Td>
                  <Td>
                    <DiffCell value={meterDiff} />
                  </Td>
                  <Td>
                    <TextInput
      value={r.remarks}
      onChange={(v) => onPatch(r.id, { remarks: v })}
    />
                  </Td>
                  <Td>
                    <button
      type="button"
      onClick={() => onDelete(r.id)}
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
    onClick={onAdd}
    className="w-full py-3 text-sm font-medium border-t border-card-border hover:bg-muted/40"
  >
        + Add Row
      </button>
    </div>;
}
function IssueSummary({
  date,
  month,
  shift,
  filledBy,
  rows,
  totalQty
}) {
  const text = useMemo(() => {
    const lines = [];
    lines.push(`*SIVPL-AMNS Daily Diesel Issue*`);
    lines.push(`Date: ${formatDateDmy(date)} (${month})`);
    lines.push(`Shift: ${shift || "-"}`);
    lines.push(`Filled By: ${filledBy || "-"}`);
    lines.push("");
    rows.forEach((r, i) => {
      const parts = [];
      parts.push(`${i + 1}. ${r.equipment || "-"} (${r.operator || "-"})`);
      parts.push(`Qty: ${r.qty || "-"} ltr`);
      if (r.kmReading) parts.push(`KM: ${r.kmReading}`);
      if (r.hmrReading) parts.push(`HMR: ${r.hmrReading}`);
      if (r.slipSrNo) parts.push(`Slip: ${r.slipSrNo}`);
      if (r.issuedBy) parts.push(`Issued by: ${r.issuedBy}`);
      if (r.remarks) parts.push(`Note: ${r.remarks}`);
      lines.push(parts.join(" \u2014 "));
    });
    lines.push("");
    lines.push(`Total Qty: ${totalQty.toFixed(2)} ltr`);
    return lines.join("\n");
  }, [date, month, shift, filledBy, rows, totalQty]);
  return <SummaryBlock text={text} />;
}
function PurchaseSummary({
  date,
  month,
  filledBy,
  rows,
  totalQty,
  totalCost
}) {
  const text = useMemo(() => {
    const lines = [];
    lines.push(`*SIVPL-AMNS Daily Diesel Purchase*`);
    lines.push(`Date: ${formatDateDmy(date)} (${month})`);
    lines.push(`Filled By: ${filledBy || "-"}`);
    lines.push("");
    rows.forEach((r, i) => {
      const total = num(r.qty) * num(r.rate);
      const parts = [];
      parts.push(`${i + 1}. ${r.supplier || "-"} (Bill ${r.billNo || "-"})`);
      parts.push(
        `Qty: ${r.qty || "-"} ltr @ \u20B9${r.rate || "-"} = \u20B9${total ? total.toFixed(2) : "-"}`
      );
      const checks = [];
      if (r.calibrationOk) checks.push(`Calib: ${r.calibrationOk}`);
      if (r.waterPartyOk) checks.push(`Water-Party: ${r.waterPartyOk}`);
      if (r.waterSivplOk) checks.push(`Water-SIVPL: ${r.waterSivplOk}`);
      if (checks.length) parts.push(checks.join(" / "));
      const meterDiff = diff1(r.tankerMeterBefore, r.tankerMeterAfter);
      if (r.tankerMeterBefore || r.tankerMeterAfter) {
        parts.push(
          `Meter ${r.tankerMeterBefore || "-"}\u2192${r.tankerMeterAfter || "-"} = ${meterDiff === null ? "-" : meterDiff.toFixed(2)}`
        );
      }
      if (r.remarks) parts.push(`Note: ${r.remarks}`);
      lines.push(parts.join(" \u2014 "));
    });
    lines.push("");
    lines.push(`Total Qty: ${totalQty.toFixed(2)} ltr`);
    lines.push(`Total Cost: \u20B9${totalCost.toFixed(2)}`);
    return lines.join("\n");
  }, [date, month, filledBy, rows, totalQty, totalCost]);
  return <SummaryBlock text={text} />;
}
function SummaryBlock({ text }) {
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
function Th({
  children,
  className = ""
}) {
  return <th
    className={`px-3 py-2 text-xs font-medium text-muted-foreground whitespace-nowrap ${className}`}
  >
      {children}
    </th>;
}
function Td({ children }) {
  return <td className="px-2 py-1.5 align-middle">{children}</td>;
}
function Stat({
  label,
  value,
  small
}) {
  return <div className="rounded-xl border border-card-border bg-card p-4 text-center">
      <div
    className={small ? "text-sm font-mono break-all" : "text-2xl font-semibold tabular-nums"}
  >
        {value}
      </div>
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
    title={negative ? "After is less than Before \u2014 check the values" : void 0}
  >
      {value.toFixed(2)}
    </div>;
}
function NumInput({
  value,
  onChange,
  invalid
}) {
  return <input
    type="number"
    inputMode="decimal"
    step="0.01"
    value={value}
    onChange={(e) => onChange(e.target.value)}
    className={"w-28 bg-background border rounded-md px-2 py-1.5 " + (invalid ? "border-red-500" : "border-input")}
  />;
}
function TextInput({
  value,
  onChange
}) {
  return <input
    type="text"
    value={value}
    onChange={(e) => onChange(e.target.value)}
    className="w-full min-w-[120px] bg-background border border-input rounded-md px-2 py-1.5"
  />;
}
function YesNoSelect({
  value,
  onChange
}) {
  return <select
    value={value}
    onChange={(e) => onChange(e.target.value)}
    className="bg-background border border-input rounded-md px-2 py-1.5 text-sm"
  >
      <option value="">—</option>
      <option value="YES">YES</option>
      <option value="NO">NO</option>
    </select>;
}
function ComboInput({
  value,
  options,
  placeholder,
  onChange,
  onCommit,
  invalid
}) {
  const listId = useMemo(
    () => `dl-${Math.random().toString(36).slice(2, 9)}`,
    []
  );
  return <>
      <input
    type="text"
    list={listId}
    value={value}
    placeholder={placeholder}
    onChange={(e) => onChange(e.target.value)}
    onBlur={(e) => {
      const v = e.target.value.trim();
      if (v && onCommit) onCommit(v);
    }}
    className={"w-full min-w-[160px] bg-background border rounded-md px-2 py-1.5 " + (invalid ? "border-red-500" : "border-input")}
  />
      <datalist id={listId}>
        {options.map((o) => <option key={o} value={o} />)}
      </datalist>
    </>;
}
function ManageListsPanel({
  lists,
  onRemove
}) {
  const totalCustom = lists.equipment.length + lists.operator.length + lists.supplier.length + lists.issuedBy.length;
  if (totalCustom === 0) return null;
  return <details className="rounded-xl border border-card-border bg-card p-4">
      <summary className="cursor-pointer text-sm font-medium select-none">
        Manage Lists ({totalCustom} added)
      </summary>
      <div className="mt-3 grid grid-cols-1 sm:grid-cols-2 gap-4">
        {Object.keys(LIST_FIELD_LABELS).map((field) => {
    const items = lists[field];
    if (items.length === 0) return null;
    return <div key={field}>
              <div className="text-xs text-muted-foreground mb-1.5">
                {LIST_FIELD_LABELS[field]}
              </div>
              <div className="flex flex-wrap gap-1.5">
                {items.map((v) => <span
      key={v}
      className="inline-flex items-center gap-1 rounded-full bg-muted/60 px-2.5 py-1 text-xs"
    >
                    {v}
                    <button
      type="button"
      onClick={() => onRemove(field, v)}
      className="text-muted-foreground hover:text-destructive"
      title={`Remove "${v}" from ${LIST_FIELD_LABELS[field]} list`}
      aria-label={`Remove ${v}`}
    >
                      ×
                    </button>
                  </span>)}
              </div>
            </div>;
  })}
      </div>
      <div className="mt-3 text-[11px] text-muted-foreground">
        Tip: any new name you type into Equipment, Operator, Supplier or
        Issued-By gets saved here automatically — just type it once and pick
        from the dropdown next time.
      </div>
    </details>;
}
function ScanSlipButton({
  busy,
  anyBusy,
  onPick
}) {
  const inputRef = useRef(null);
  return <>
      <button
    type="button"
    onClick={() => inputRef.current?.click()}
    disabled={anyBusy}
    title="Scan slip photo with AI to auto-fill this row"
    className={"w-full inline-flex items-center justify-center gap-1 rounded-md border border-input px-2 py-1.5 text-xs font-medium " + (busy ? "bg-amber-500/15 text-amber-700 dark:text-amber-400 cursor-wait" : anyBusy ? "opacity-50 cursor-not-allowed" : "hover:bg-amber-500/10 text-amber-700 dark:text-amber-400")}
  >
        {busy ? "Reading\u2026" : "\u{1F4F7} Scan"}
      </button>
      <input
    ref={inputRef}
    type="file"
    accept="image/*"
    capture="environment"
    className="hidden"
    onChange={(e) => {
      const file = e.target.files?.[0];
      e.target.value = "";
      if (file) onPick(file);
    }}
  />
    </>;
}
