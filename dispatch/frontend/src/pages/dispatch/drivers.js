const SEED_DRIVERS = [
  "AMIT KUMAR",
  "ARUN NAYAK",
  "BAPPA DUTTA",
  "CHANDAN KUMAR",
  "DEVWARAT SEN",
  "DHANANJAY KUMAR",
  "DHARMENDRA SINHA",
  "DHARMENDRA YADAV",
  "DIPAK KUMAR",
  "DIPAK SINGH",
  "DULESHWAR SAHU",
  "GIRISH CHAND",
  "JAYPRKASH SINGH",
  "KISHAN",
  "LALINDER KUMAR",
  "MADHUSUDAN SINGH",
  "MANTU GANJHU",
  "MITHLESH KUMAR",
  "MURSHAD ALI",
  "NARENDRA CHOUHAN",
  "NARENDRA THAKUR",
  "PRINCE PANDEY",
  "RAJENDRA SINGH",
  "RAJU YADAV",
  "RAKESH THAKUR",
  "RAM PRASAD",
  "RAMESH KUMAR",
  "RANJIT",
  "RAVI DUBEY",
  "RUPESH KUMAR",
  "SONU YADAV",
  "SANJIT",
  "SANTOSH SINGH",
  "SRI RAMJI RAY",
  "SUJIT KUMAR BARLA",
  "SUKRA",
  "SUNIL KUMAR SINGH",
  "VINOD GANJU"
];
const SEED_ALIASES = {
  dharmendra: "DHARMENDRA YADAV"
  // user-stated default for "Dharmendra ji"
};
const LS_DRIVERS = "dispatchTracker.driverMaster";
const LS_ALIASES = "dispatchTracker.driverAliases";
function loadDrivers() {
  try {
    const raw = localStorage.getItem(LS_DRIVERS);
    if (raw) {
      const arr = JSON.parse(raw);
      if (Array.isArray(arr) && arr.every((x) => typeof x === "string")) return arr;
    }
  } catch {
  }
  return [...SEED_DRIVERS];
}
function saveDrivers(list) {
  try {
    localStorage.setItem(LS_DRIVERS, JSON.stringify(list));
  } catch {
  }
}
function loadAliases() {
  try {
    const raw = localStorage.getItem(LS_ALIASES);
    if (raw) {
      const obj = JSON.parse(raw);
      if (obj && typeof obj === "object") return obj;
    }
  } catch {
  }
  return { ...SEED_ALIASES };
}
function saveAliases(map) {
  try {
    localStorage.setItem(LS_ALIASES, JSON.stringify(map));
  } catch {
  }
}
function cleanRawName(raw) {
  const cleaned = (raw || "").replace(/[._]+/g, " ").replace(/\s+/g, " ").trim().toUpperCase().replace(/\b(JI|JEE|SIR|BHAI|JII)\b/g, "").replace(/\s+/g, " ").trim();
  return { norm: cleaned, tokens: cleaned.split(" ").filter(Boolean) };
}
function normalizeDriverName(raw, drivers, aliases) {
  if (!raw || !raw.trim()) return { canonical: "", confidence: "empty" };
  const { norm, tokens } = cleanRawName(raw);
  if (!norm) return { canonical: "", confidence: "empty" };
  const exact = drivers.find((d) => d.toUpperCase() === norm);
  if (exact) return { canonical: exact, confidence: "exact" };
  const aKeys = [norm.toLowerCase(), tokens[0]?.toLowerCase()].filter(Boolean);
  for (const k of aKeys) {
    const a = aliases[k];
    if (a && drivers.includes(a)) return { canonical: a, confidence: "alias" };
  }
  if (tokens.length) {
    const first = tokens[0];
    const candidates = drivers.filter((d) => d.toUpperCase().split(" ")[0] === first);
    if (candidates.length === 1) return { canonical: candidates[0], confidence: "first-name" };
    if (candidates.length > 1) return { canonical: candidates[0], confidence: "ambiguous", candidates };
  }
  const compact = norm.replace(/\s+/g, "");
  const loose = drivers.find((d) => d.replace(/\s+/g, "").toUpperCase() === compact);
  if (loose) return { canonical: loose, confidence: "first-name" };
  return { canonical: norm, confidence: "unknown" };
}
export {
  SEED_ALIASES,
  SEED_DRIVERS,
  loadAliases,
  loadDrivers,
  normalizeDriverName,
  saveAliases,
  saveDrivers
};
