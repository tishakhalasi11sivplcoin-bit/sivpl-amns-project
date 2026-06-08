import { useState, useCallback, useMemo, useEffect } from "react";
import { Button } from "@/components/ui/button";
import { Textarea } from "@/components/ui/textarea";
import { Input } from "@/components/ui/input";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow
} from "@/components/ui/table";
import { Download, Trash2, Bus, Zap, Plus, Settings, Send, Copy, Check, Camera } from "lucide-react";
import { useToast } from "@/hooks/use-toast";
import { SectionTabs } from "@/pages/Reports";
function parseTimeToMinutes(timeStr) {
  const cleaned = timeStr.trim();
  const match = cleaned.match(/^(\d{1,2})[:.\s]+(\d{2})\s*(AM|PM)?$/i);
  if (!match) return -1;
  let hours = parseInt(match[1], 10);
  const minutes = parseInt(match[2], 10);
  const period = match[3]?.toUpperCase();
  if (hours <= 12) {
    if (period === "PM" && hours !== 12) hours += 12;
    if (period === "AM" && hours === 12) hours = 0;
  }
  if (hours > 23 || minutes > 59) return -1;
  return hours * 60 + minutes;
}
function minutesToTimeStr(totalMinutes) {
  const hours = Math.floor(totalMinutes / 60) % 24;
  const minutes = totalMinutes % 60;
  return `${hours.toString().padStart(2, "0")}:${minutes.toString().padStart(2, "0")}:00`;
}
function todayDateIso() {
  const d = /* @__PURE__ */ new Date();
  const dd = d.getDate().toString().padStart(2, "0");
  const mm = (d.getMonth() + 1).toString().padStart(2, "0");
  const yy = d.getFullYear();
  return `${yy}-${mm}-${dd}`;
}
function isoToDisplay(iso) {
  const m = iso.match(/^(\d{4})-(\d{2})-(\d{2})$/);
  if (!m) return iso;
  return `${m[3]}-${m[2]}-${m[1]}`;
}
function extractSubArea(text) {
  const found = [];
  const push = (val) => {
    if (!found.includes(val)) found.push(val);
  };
  for (const m of text.matchAll(/\b(?:bc)\s*(\d{1,2})\b/gi)) {
    const n = parseInt(m[1], 10);
    if (n >= 1 && n <= 24) push(`BC ${n}`);
  }
  for (const m of text.matchAll(/\b(?:vs)\s*(\d{1,2})\b/gi)) {
    const n = parseInt(m[1], 10);
    if (n >= 1 && n <= 4) push(`VS ${n}`);
  }
  for (const m of text.matchAll(
    /\b(?:md|mag(?:netic|netic)?\s*drum|meg(?:netic)?\s*drum|megdrum)\s*(\d{1,2})\b/gi
  )) {
    const n = parseInt(m[1], 10);
    if (n >= 1 && n <= 4) push(`MD ${n}`);
  }
  for (const m of text.matchAll(/\bjaw\s*crusher\s*(\d{1,2})\b/gi)) {
    const n = parseInt(m[1], 10);
    if (n >= 1 && n <= 2) push(`Jaw Crusher ${n}`);
  }
  for (const m of text.matchAll(/\bstock\s*pile\s*(\d{1,2})\b/gi)) {
    const n = parseInt(m[1], 10);
    if (n >= 1 && n <= 2) push(`Stock pile ${n}`);
  }
  if (/\bgrizzly\b/i.test(text)) push("Grizzly feeder");
  return found.join(", ");
}
const TIME_REGEX = /(\d{1,2})[:.\s]+(\d{2})\s*(AM|PM)?/gi;
function findFirstTime(line) {
  const matches = Array.from(line.matchAll(TIME_REGEX));
  for (const m of matches) {
    const minutes = parseTimeToMinutes(
      `${m[1]}:${m[2]}${m[3] ? " " + m[3] : ""}`
    );
    if (minutes >= 0) {
      return {
        minutes,
        matchStart: m.index ?? 0,
        matchEnd: (m.index ?? 0) + m[0].length
      };
    }
  }
  return null;
}
function extractTripFromLine(line) {
  const tripWord = line.match(/\btrip\s*(?:no\.?|number|nos?\.?|#)\s*(\d+)/i) || line.match(/\b(\d+)\s*(?:th|st|nd|rd)\s*trips?\b/i) || line.match(/\btrips?\s+(\d+)\b/i) || line.match(/\b(\d+)\s+trips?\s+at\b/i);
  if (!tripWord) return null;
  const tripNo = parseInt(tripWord[1], 10);
  if (!Number.isFinite(tripNo)) return null;
  let timeMin = null;
  const atMatch = line.match(/@\s*(\d{1,2})[:.\s]+(\d{2})\s*(AM|PM|am|pm)?/);
  if (atMatch) {
    timeMin = parseTimeToMinutes(
      `${atMatch[1]}:${atMatch[2]}${atMatch[3] ? " " + atMatch[3] : ""}`
    );
  }
  if (timeMin === null || timeMin < 0) {
    const t = findFirstTime(line);
    if (!t) return null;
    timeMin = t.minutes;
  }
  if (timeMin === null || timeMin < 0) return null;
  return { tripNo, startMinutes: timeMin };
}
const STANDARD_REMARKS_RAW = [
  "BC 1 Overload & v Belt Damage to be Changing",
  "Due to BC 4 v Belt Damage to be Changing",
  "Due to stock pile 2 Excator unavailable",
  "Due to BC 1 Emergency Swich not Releasing",
  "Housekeeping & General Maintenance",
  "LUNCH BREAK",
  "Non Productive",
  "Break fast",
  "Magnetic Drum 1 Tail pulley Boulder stuck",
  "Due to stock pile 2 material unavailable",
  "Plant stop",
  "Due to Power trip",
  "Due to Grizzly feeder jammed",
  "Due to Vs 4 mesh plate repairing work",
  "Due to Vs 1 Back Side plate opening",
  "Due to water tank sprinkle",
  "Due to BC 8 pull cord trip",
  "Unprocessed Material not available",
  "Due to volvo starting problem air leakage",
  "Due to Bc 8 staircase Gate Open",
  "BC 1 v belt came out",
  "Due to BC 23 v belt broken",
  "BC 11 Side scraper rubber damage to be Changing",
  "Due to BC 4 B Type scraper broken",
  "BC 2 Boulder jaamed above vs 1",
  "Due to motter support chanel welding & v belt alignment",
  "Due to BC 1 v Belt Damage to be Repairing work",
  "Due to Volvo 84 break down",
  "Due to Megnetic Drum 1 Schute boulder jammed",
  "BC 19 Tail pully side boulder jammed",
  "vehicle a stop to loding point",
  "BC 4 Idelar roller out",
  "BC 3 boulder jaamed above megdrum 1",
  "Due to Vs 2 top mess 2 nose u belt miss to be fitting",
  "Due to BC 9 Tail pulley cleaning",
  "Due to BC 9 plumber Block broken",
  "Primary section Trip",
  "Screen no 2 & 3 deck welding",
  "valvo 85 no stop due to air problem",
  "Closed due to rain",
  "Due to BC 4 Mud gaurd support chanel Broken",
  "Due to BC 5 pull cord trip",
  "Due to BC 8 Back Scraper open & Tail pulley support chanel Broken",
  "Dinner Break",
  "Due to stock pile 2 excess of material",
  "Due to stock pile 2 vibro feeder not working",
  "Due to BC 4 Tail pulley Boulder stuck",
  "Due to Excavator 390 Diesel filling",
  "BC 1 Tail pulley Boulder stuck",
  "Due to Vs 2 v belt out",
  "BC 1 Overload to be belt Tensioned",
  "Inspection due to over size mixing",
  "Due to BC 8 Tail pulley Boulder stuck",
  "Due to Bc 20 scraper out",
  "Due to on/off Swich to Electric Problem",
  "Due to Vs 3 nut bolt tighting",
  "Due to electric work is going on",
  "BC 19 Schute boulder jaamed",
  "Due to Material Spilage ramp near by Hopper",
  "Breck Down",
  "Screen no 2 Schute boulder jaamed",
  "Due to BC 17 Pulley changing",
  "Due to Bolder Segregation",
  "Due to fail material on ramp",
  "BC 3 Schute boulder jaamed",
  "Due to Vs 3 cleaning",
  "Due to Vehicle gone for weight",
  "Due to Grizzly feeder Welding work",
  "Due to BC 9 v belt out",
  "BC 1 not started Due to Electric problem",
  "Due to Ramp cleaning",
  "due to Grizzly feeders v belt lost to tighting",
  "BC 3 Boulder jaamed",
  "Vs 2 mesh plate belt paching",
  "Primary section General checking",
  "due to Excess of Material stock pile 2",
  "Due to BC 20 Discharge Schute jaamed",
  "Due to BC 8 Return roller open with gaurd broken",
  "Secondary section General checking",
  "BC 4 Schute boulder jaamed above megdrum 1",
  "BC 8 Side scraper rubber damage to repairing",
  "Due to BC 8 Fastening opening",
  "Due to loading",
  "Bc 4 mud gaurd scraper damage",
  "Due to BC 10 Schute Boulder stuck",
  "Due to jaw crusher jaamed",
  "Due to BC 4 Motor Connection Broken",
  "BC 4 Mud gaurd scraper broken",
  "Due to BC 4 Tail pulley plumber block broken",
  "Due to Grizzly feeder v belt lost to tighting",
  "Due to boulder cleaning from face",
  "BC 1 Overload",
  "Due to BC 1 Return roller near bolder stuck",
  "Due to BC 1 v belt loose to tighting",
  "Due to 390 Disel filled at morning tanker was start Problem",
  "BC 4 Tail pully side boulder jammed",
  "BC 8 Overload",
  "Stock pile 2 Schute boulder jaamed",
  "Due to Tipper 3597 Back side dala Falling in Primary Hopper",
  "Due to valvo 75 lifting problem",
  "Due to Megdrum 1 discharge schute jammed above BC 3",
  "Due to Excavator 480 ower Hit water Feeding",
  "Jaw Crusher General checking",
  "BC 1 scraper slag leackage",
  "Due to Grizzly feeder discharge schute jammed above BC 1",
  "Due to BC 1 v belt open",
  "BC 1 & 4 belt cut to be fastening",
  "BC 2 head pully side boulder jammed",
  "Due to VS 1 discharge schute jammed above bc 2",
  "Due to Road Block",
  "Hopper face cleaned",
  "Due to BC 2 Back Side scraper rubber damage to be Changing",
  "BC 12 belt Tensioned",
  "Due to BC 15 v belt out",
  "Due to Excavator 480 Hydrolic paip Broken",
  "Due to BC 20 belt broken to be fastning",
  "BC 20 belt Damage to be fastening",
  "BC 8 Side scraper rubber damage to be Changing",
  "BC 9 belt cut to be fastening",
  "Due to Girzzly feeder cleaning & Primary section General checking",
  "Volvo 85 Breakdown",
  "BPU jaw jaamed",
  "Due to Excavator breaking meterial shifting",
  "Due to Excavator hip cutting"
];
function inferActivity(remark) {
  const r = remark.toLowerCase();
  if (/lunch|break\s*fast|breakfast|dinner|tea|tbt|driver|non\s*productive|diesel\s*fill|rain|road\s*block|power\s*trip|loading$|loading\s|vehicle gone/.test(r))
    return "Non Productive";
  if (/housekeeping|checking|welding|cleaning|inspection|tensioned|repairing|change|changing|mesh|fastening|alignment/.test(r) && !/boulder|jaamed|jammed|broken|stuck|out\b|trip\b|overload|breakdown|breck|leakage|emergency|stop|break\s+down|came out/.test(r))
    return "Maintenance";
  if (/material\s+(not\s+)?(un)?available|unprocessed|excess of material/.test(r))
    return "Non Productive";
  return "Temporary stop";
}
const STOPWORDS = /* @__PURE__ */ new Set([
  "due",
  "to",
  "the",
  "a",
  "an",
  "in",
  "on",
  "at",
  "of",
  "for",
  "and",
  "is",
  "are",
  "was",
  "be",
  "by",
  "with",
  "from",
  "as",
  "or",
  "no",
  "not",
  "above",
  "near",
  "side",
  "back",
  "type",
  "work",
  "going",
  "going",
  "&",
  "ower"
]);
function tokenize(s) {
  return s.toLowerCase().replace(/[^a-z0-9\s]/g, " ").split(/\s+/).filter((t) => t.length > 1 && !STOPWORDS.has(t));
}
const STANDARD_REMARKS = STANDARD_REMARKS_RAW.map((text) => ({
  text,
  activity: inferActivity(text),
  tokens: new Set(tokenize(text))
}));
function scoreRemarkMatch(inputTokens, remark) {
  let score = 0;
  for (const t of inputTokens) {
    if (remark.tokens.has(t)) {
      if (/^(bc|vs)\d*$/.test(t) || t.length >= 6) score += 2;
      else score += 1;
    }
  }
  return score;
}
function findBestRemark(line) {
  const tokens = new Set(tokenize(line));
  if (tokens.size === 0) return null;
  const normalized = /* @__PURE__ */ new Set();
  const tokArr = tokenize(line);
  for (let i = 0; i < tokArr.length; i++) {
    normalized.add(tokArr[i]);
    if (/^(bc|vs)$/.test(tokArr[i]) && i + 1 < tokArr.length && /^\d+$/.test(tokArr[i + 1])) {
      normalized.add(tokArr[i] + tokArr[i + 1]);
    }
  }
  let best = null;
  let bestScore = 0;
  for (const r of STANDARD_REMARKS) {
    const remarkNorm = /* @__PURE__ */ new Set();
    const rTokArr = Array.from(r.tokens);
    for (let i = 0; i < rTokArr.length; i++) {
      remarkNorm.add(rTokArr[i]);
    }
    const rTokens = tokenize(r.text);
    for (let i = 0; i < rTokens.length; i++) {
      if (/^(bc|vs)$/.test(rTokens[i]) && i + 1 < rTokens.length && /^\d+$/.test(rTokens[i + 1])) {
        remarkNorm.add(rTokens[i] + rTokens[i + 1]);
      }
    }
    let score = 0;
    for (const t of normalized) {
      if (remarkNorm.has(t)) {
        if (/^(bc|vs)\d+$/.test(t)) score += 3;
        else if (/^(bc|vs)$/.test(t) || t.length >= 6) score += 2;
        else score += 1;
      }
    }
    if (score > bestScore) {
      bestScore = score;
      best = r;
    }
  }
  const threshold = normalized.size <= 3 ? 2 : 3;
  if (!best || bestScore < threshold) return null;
  const inputBcVs = Array.from(line.matchAll(/\b(BC|VS|Bc|Vs)\s*(\d+)\b/gi)).map(
    (m) => `${m[1].toUpperCase()} ${m[2]}`
  );
  let finalText = best.text;
  if (inputBcVs.length > 0) {
    const remarkBcVs = Array.from(best.text.matchAll(/\b(BC|VS|Bc|Vs)\s*(\d+)\b/gi));
    for (let i = 0; i < remarkBcVs.length && i < inputBcVs.length; i++) {
      finalText = finalText.replace(remarkBcVs[i][0], inputBcVs[i]);
    }
  }
  return { text: finalText, activity: best.activity };
}
const EVENT_KEYWORDS = [
  { pattern: /breakfast|nashta|bre[ak]+fast/i, activity: "Non Productive", remarks: "Breakfast" },
  { pattern: /lunch|khana/i, activity: "Non Productive", remarks: "Lunch Break" },
  // Dinner — covers misspellings: "Dener", "Diner", "Dinr", "Denerbreak", "Diner brake"
  { pattern: /dinner|den[ae]r\s*br|diner\s*br|dinr\s*br|den[ae]rbreak|dinerbreak|dinrbreak/i, activity: "Non Productive", remarks: "Dinner Break" },
  { pattern: /\btea\b|chai/i, activity: "Non Productive", remarks: "Tea Break" },
  { pattern: /\btbt\b/i, activity: "Non Productive", remarks: "TBT" },
  { pattern: /driver\s+break|driver\s+rest/i, activity: "Non Productive", remarks: "Driver Break" },
  { pattern: /diesel|disel/i, activity: "Non Productive", remarks: "Diesel filling" },
  {
    pattern: /housekeeping|house\s*keeping|cleaning/i,
    activity: "Maintenance",
    remarks: "Housekeeping & General Maintenance"
  },
  {
    pattern: /crank\s+reading|engine.*crank/i,
    activity: "Maintenance",
    remarks: "Engine crank reading"
  },
  {
    pattern: /cracks?\s+repair|crack\s+welding/i,
    activity: "Maintenance",
    remarks: "Cracks repair"
  },
  {
    pattern: /loader\s+(rubber|liner)\s+change|rubber\s+change/i,
    activity: "Maintenance",
    remarks: "Loader rubber change"
  },
  {
    pattern: /screen\s+(change|replace)/i,
    activity: "Maintenance",
    remarks: "Screen change"
  },
  {
    pattern: /maintenance|maintence|servicing/i,
    activity: "Maintenance",
    remarks: "Maintenance"
  },
  {
    pattern: /conveyor\s+(break|breaking|broken)|material\s+shifting/i,
    activity: "Temporary stop",
    remarks: "Due to Conveyor breaking material shifting"
  },
  {
    pattern: /belt\s+(broken|cut|fat|tut)/i,
    activity: "Temporary stop",
    remarks: "Belt broken"
  },
  { pattern: /v\s*belt\s+broken/i, activity: "Temporary stop", remarks: "V belt broken" },
  { pattern: /v\s*belt\s+(loose|tight|adjust|chang)/i, activity: "Maintenance", remarks: "V belt adjustment" },
  { pattern: /u\s*bolt\s*(broken|brek|chang)/i, activity: "Temporary stop", remarks: "U-bolt broken" },
  { pattern: /i\s*beam\s*(broken|chang|brek)/i, activity: "Maintenance", remarks: "I-beam change" },
  { pattern: /jam|jaam/i, activity: "Temporary stop", remarks: "Jammed" },
  // Overload — handles "overload", "over load", "owar lod", "owar load", "owar lo"
  { pattern: /over\s*lo[ad]+|owar\s*lo[ad]*|overlod/i, activity: "Temporary stop", remarks: "Overload" },
  { pattern: /boulder|bouldar/i, activity: "Temporary stop", remarks: "Boulder segregation" },
  // BPU stop — explicit BPU stoppage lines (e.g. "Bpu stop", "Bpu stop due to ...")
  { pattern: /\bbpu\b.*\b(stop|stopped|off|band|bandh|closed|close)\b/i, activity: "Temporary stop", remarks: "BPU stopped" },
  { pattern: /material\s*shifting|meterial\s*shifting/i, activity: "Temporary stop", remarks: "Material shifting" },
  {
    pattern: /shaft\s+bolt|key\s+out/i,
    activity: "Temporary stop",
    remarks: "Shaft bolt broken"
  },
  { pattern: /bpu\s+jaw\s+(open|released)/i, activity: "Temporary stop", remarks: "BPU jaw opened" },
  { pattern: /jaw\s+crusher/i, activity: "Temporary stop", remarks: "Jaw crusher issue" },
  {
    pattern: /(no|not)\s+(material|stock|raw)|material\s+not\s+available|unprocessed/i,
    activity: "Non Productive",
    remarks: "Unprocessed Material not available"
  },
  {
    pattern: /crusher\s+(stop|stopped|band|bandh)/i,
    activity: "Temporary stop",
    remarks: "Crusher stopped"
  },
  {
    pattern: /no\s+vehicle|gadi\s+nahi/i,
    activity: "EOD",
    remarks: "No vehicle available"
  },
  {
    pattern: /delay/i,
    activity: "Temporary stop",
    remarks: "Delay"
  }
];
function detectSection(line, isTrip) {
  if (/\bbpu\b/i.test(line)) return "BPU";
  if (/\bexcavator\b.*\b(breaking|break|material\s*shift|hip\s*cut|hip-?cut)/i.test(line))
    return "BPU";
  if (/\b(breaking|break|material\s*shift|hip\s*cut|hip-?cut)\b.*\bexcavator\b/i.test(line))
    return "BPU";
  const bcNums = Array.from(line.matchAll(/\bbc\s*(\d{1,2})\b/gi)).map(
    (m) => parseInt(m[1], 10)
  );
  const vsNums = Array.from(line.matchAll(/\bvs\s*(\d{1,2})\b/gi)).map(
    (m) => parseInt(m[1], 10)
  );
  const mdNums = Array.from(
    line.matchAll(/\b(?:md|mp|mag(?:netic)?\s*drum|meg(?:netic)?\s*drum|megdrum)\s*(\d{1,2})\b/gi)
  ).map((m) => parseInt(m[1], 10));
  if (/\bjaw\s*crusher\s*[12]\b/i.test(line)) return "Jaw";
  if (/\bjaw\b/i.test(line)) return "Jaw";
  if (/\bstock\s*pile\s*1\b/i.test(line)) return "Jaw";
  if (bcNums.some((n) => n === 5 || n === 6 || n === 7)) return "Jaw";
  if (bcNums.some((n) => [1, 2, 3, 4, 8].includes(n))) return "Primary";
  if (vsNums.includes(1)) return "Primary";
  if (mdNums.includes(1)) return "Primary";
  if (/\b(hopper|grizzly)\b/i.test(line)) return "Primary";
  if (/\bbo(u)?lder\s*segregation\b/i.test(line)) return "Primary";
  if (/\bramp\s*clean(ing)?\b/i.test(line)) return "Primary";
  if (/\bstock\s*pile\s*2\b/i.test(line)) return "Secondary";
  if (bcNums.some((n) => n >= 9 && n <= 24)) return "Secondary";
  if (vsNums.some((n) => n >= 2 && n <= 4)) return "Secondary";
  if (mdNums.some((n) => n >= 2 && n <= 4)) return "Secondary";
  if (isTrip) return "Primary";
  return null;
}
function detectEvent(line) {
  for (const kw of EVENT_KEYWORDS) {
    if (kw.pattern.test(line)) {
      const standard2 = findBestRemark(line);
      if (standard2 && standard2.text.length > kw.remarks.length) {
        return { activity: standard2.activity, remarks: standard2.text };
      }
      return { activity: kw.activity, remarks: kw.remarks };
    }
  }
  const standard = findBestRemark(line);
  if (standard) {
    return { activity: standard.activity, remarks: standard.text };
  }
  return null;
}
function extractTimeRange(line) {
  const rangeMatch = line.match(
    /(\d{1,2}[:.\s]+\d{2}\s*(?:AM|PM)?)\s*(?:to|-|–|till|until)\s*(\d{1,2}[:.\s]+\d{2}\s*(?:AM|PM)?)/i
  );
  if (rangeMatch) {
    const s = parseTimeToMinutes(rangeMatch[1]);
    const e = parseTimeToMinutes(rangeMatch[2]);
    if (s >= 0 && e >= 0) return { startMin: s, endMin: e };
  }
  return null;
}
function correctAmPm(minutes) {
  return minutes;
}
function stripWhatsAppPrefix(line) {
  let s = line.replace(
    /^\s*\[\s*\d{1,2}[/-]\d{1,2}(?:[/-]\d{2,4})?\s*,?\s*\d{1,2}[:.]\d{2}(?:[:.]\d{2})?\s*(?:am|pm|AM|PM)?\s*\]\s*[^:]{0,40}:\s*/,
    ""
  );
  s = s.replace(
    /^\s*\d{1,2}[/-]\d{1,2}[/-]\d{2,4}\s*,?\s*\d{1,2}[:.]\d{2}(?:[:.]\d{2})?\s*(?:am|pm|AM|PM)?\s*-\s*[^:]{0,40}:\s*/,
    ""
  );
  return s;
}
function extractMessageAmPm(line) {
  const m = line.match(/^\s*\[[^\]]*\b(am|pm)\b[^\]]*\]/i) || line.match(/^\s*\d{1,2}[/-]\d{1,2}[/-]\d{2,4}[^-]*\b(am|pm)\b[^-]*-/i);
  if (!m) return null;
  return m[1].toUpperCase() === "AM" ? "AM" : "PM";
}
function applyAmPmToBareTimes(content, ampm) {
  return content.replace(
    /(\d{1,2}[:.\s]+\d{2})\s*(?:AM|PM|am|pm)?/g,
    `$1 ${ampm}`
  );
}
function extractLineDate(line) {
  const m = line.match(/^\s*\[(?:[^,\]]*,\s*)?(\d{1,2})[/-](\d{1,2})/);
  if (!m) return null;
  const dd = parseInt(m[1], 10);
  const mm = parseInt(m[2], 10);
  if (dd < 1 || dd > 31 || mm < 1 || mm > 12) return null;
  return { dd, mm };
}
function preprocessChat(text, dateIso) {
  const isoMatch = dateIso.match(/^(\d{4})-(\d{2})-(\d{2})$/);
  const targetDay = isoMatch ? parseInt(isoMatch[3], 10) : null;
  const targetMonth = isoMatch ? parseInt(isoMatch[2], 10) : null;
  let nextDay = null;
  let nextMonth = null;
  if (isoMatch) {
    const d = /* @__PURE__ */ new Date(`${dateIso}T00:00:00`);
    d.setDate(d.getDate() + 1);
    nextDay = d.getDate();
    nextMonth = d.getMonth() + 1;
  }
  const lines = text.split(/\r?\n/);
  const anyPrefixed = lines.some((l) => extractLineDate(l) !== null);
  const kept = [];
  const ampmAnchoredIndices = /* @__PURE__ */ new Set();
  for (const raw of lines) {
    if (anyPrefixed && targetDay !== null && targetMonth !== null) {
      const d = extractLineDate(raw);
      if (d) {
        const matchesToday = d.dd === targetDay && d.mm === targetMonth;
        const matchesNext = nextDay !== null && d.dd === nextDay && d.mm === nextMonth;
        if (!matchesToday && !matchesNext) continue;
      }
    }
    const ampm = extractMessageAmPm(raw);
    let stripped = stripWhatsAppPrefix(raw);
    if (ampm) {
      stripped = applyAmPmToBareTimes(stripped, ampm);
      ampmAnchoredIndices.add(kept.length);
    }
    kept.push(stripped);
  }
  return { text: kept.join("\n"), ampmAnchoredIndices };
}
function extractMessageMinutes(line) {
  const m1 = line.match(
    /^\s*\[\s*\d{1,2}[/-]\d{1,2}(?:[/-]\d{2,4})?\s*,?\s*(\d{1,2})[:.](\d{2})(?:[:.]\d{2})?\s*(am|pm|AM|PM)?\s*\]/
  );
  const m2 = m1 || line.match(
    /^\s*\d{1,2}[/-]\d{1,2}[/-]\d{2,4}\s*,?\s*(\d{1,2})[:.](\d{2})(?:[:.]\d{2})?\s*(am|pm|AM|PM)?\s*-/
  );
  if (!m2) return null;
  let hours = parseInt(m2[1], 10);
  const minutes = parseInt(m2[2], 10);
  const period = m2[3]?.toUpperCase();
  if (hours <= 12) {
    if (period === "PM" && hours !== 12) hours += 12;
    if (period === "AM" && hours === 12) hours = 0;
  }
  if (hours > 23 || minutes > 59) return null;
  return hours * 60 + minutes;
}
function detectSectionStartTimes(rawText) {
  const lines = rawText.split(/\r?\n/);
  const result = {};
  for (const raw of lines) {
    const line = raw.trim();
    if (!line) continue;
    const lower = line.toLowerCase();
    const isStart = /\b(start|started|chalu|chalo|on)\b/i.test(lower);
    if (!isStart) continue;
    const t = extractMessageMinutes(raw);
    if (t === null) continue;
    if (/secondary/.test(lower) && result.Secondary === void 0) {
      result.Secondary = t;
    }
    if (/\bbpu\b/.test(lower) && result.BPU === void 0) {
      result.BPU = t;
    }
    if ((/\bjaw\b/.test(lower) || /\bjaw\s*crusher\b/.test(lower)) && result.Jaw === void 0) {
      result.Jaw = t;
    }
  }
  return result;
}
function detectBpuNightHousekeeping(text) {
  const lines = text.split(/\r?\n/);
  let stop = null;
  let start = null;
  for (const raw of lines) {
    const line = raw.trim();
    if (!line) continue;
    const lower = line.toLowerCase();
    if (!/\bbpu\b/.test(lower)) continue;
    const t = findFirstTime(line);
    if (!t) continue;
    const m = correctAmPm(t.minutes);
    const isStop = /\b(stop|stopped|off|band|closed|close|bnd)\b/i.test(lower);
    const isStart = /\b(start|started|on|chalu|chalo)\b/i.test(lower);
    if (isStop && stop === null && m >= 22 * 60 && m < 24 * 60) stop = m;
    if (isStart && start === null && m >= 5 * 60 && m <= 7 * 60 + 30) start = m;
  }
  if (stop === null || start === null) return null;
  return { stop, start };
}
function buildSheet(text, date, shift, reportType, ampmAnchoredIndices = /* @__PURE__ */ new Set()) {
  const lines = text.split(/\r?\n/);
  const trips = [];
  const events = [];
  const seenLine = /* @__PURE__ */ new Set();
  lines.forEach((rawLine, idx) => {
    const line = rawLine.trim();
    if (!line) return;
    const trip = extractTripFromLine(line);
    if (trip && !seenLine.has(line)) {
      seenLine.add(line);
      trips.push({
        tripNo: trip.tripNo,
        startMinutes: correctAmPm(trip.startMinutes),
        inputIndex: idx,
        originalLine: line,
        ampmAnchored: ampmAnchoredIndices.has(idx)
      });
      return;
    }
    if (trip) return;
    const ev = detectEvent(line);
    if (!ev) return;
    const subArea = extractSubArea(line);
    const range = extractTimeRange(line);
    let explicitStart = null;
    let explicitEnd = null;
    if (range) {
      explicitStart = correctAmPm(range.startMin);
      explicitEnd = correctAmPm(range.endMin);
    } else {
      const single = findFirstTime(line);
      if (single) explicitStart = correctAmPm(single.minutes);
    }
    events.push({
      activity: ev.activity,
      remarks: ev.remarks,
      subArea,
      inputIndex: idx,
      explicitStart,
      explicitEnd,
      originalLine: line
    });
  });
  const stickyBpuByIdx = /* @__PURE__ */ new Map();
  let bpuActive = false;
  lines.forEach((rawLine, idx) => {
    const line = rawLine.trim();
    if (!line) {
      stickyBpuByIdx.set(idx, bpuActive);
      return;
    }
    if (/\bbpu\b/i.test(line)) {
      bpuActive = true;
    } else {
      const sec = detectSection(line, /trip/i.test(line));
      if (sec && sec !== "BPU") bpuActive = false;
    }
    stickyBpuByIdx.set(idx, bpuActive);
  });
  trips.sort((a, b) => a.inputIndex - b.inputIndex);
  if (trips.length > 1) {
    const SLACK = 60;
    const MAX_EXTRA = 2;
    let bumpCount = trips[0].ampmAnchored ? Math.max(0, Math.floor(trips[0].startMinutes / 720)) : 0;
    let lastT = trips[0].startMinutes;
    for (let i = 1; i < trips.length; i++) {
      const tr = trips[i];
      if (tr.ampmAnchored) {
        bumpCount = Math.max(0, Math.floor(tr.startMinutes / 720));
        lastT = tr.startMinutes;
        continue;
      }
      let t = tr.startMinutes + bumpCount * 720;
      let extra = 0;
      while (t + SLACK < lastT && extra < MAX_EXTRA) {
        t += 720;
        extra += 1;
      }
      bumpCount += extra;
      if (t < lastT) t = lastT;
      trips[i].startMinutes = t;
      lastT = t;
    }
  }
  if (trips.length === 0 && events.length === 0) return [];
  const tripRows = [];
  const gapEntries = [];
  for (let i = 0; i < trips.length; i++) {
    const current = trips[i];
    const next = trips[i + 1];
    let gapTotal;
    if (next) {
      const diff = next.startMinutes - current.startMinutes;
      gapTotal = diff > 0 ? diff : diff + 1440;
    } else {
      gapTotal = 6;
    }
    const tripSection = stickyBpuByIdx.get(current.inputIndex) ? "BPU" : detectSection(current.originalLine, true) ?? "Primary";
    const PRIMARY_RUN_CAP = 6;
    let runDuration;
    if (tripSection === "Primary" && next && gapTotal > PRIMARY_RUN_CAP + 1) {
      runDuration = PRIMARY_RUN_CAP;
    } else {
      runDuration = gapTotal;
    }
    const endMinutes = current.startMinutes + runDuration;
    tripRows.push({
      date,
      startTime: minutesToTimeStr(current.startMinutes),
      stopTime: minutesToTimeStr(endMinutes),
      activity: "Runing",
      subArea: "",
      remarks: `${current.tripNo}th Trips`,
      durationMinutes: runDuration,
      shift,
      reportType: tripSection
    });
    const gapStart = endMinutes;
    const gapEnd = next ? next.startMinutes : endMinutes;
    const totalGap = gapEnd - gapStart;
    if (totalGap <= 1 && next) continue;
    const windowEvents = events.filter((ev) => {
      if (ev.explicitStart !== null) {
        return ev.explicitStart >= gapStart - 2 && ev.explicitStart <= gapEnd + 2;
      }
      const afterCurrent = ev.inputIndex > current.inputIndex;
      const beforeNext = next ? ev.inputIndex < next.inputIndex : true;
      return afterCurrent && beforeNext;
    });
    if (windowEvents.length === 0) {
      if (totalGap > 1 && next) {
        gapEntries.push({
          date,
          startTime: minutesToTimeStr(gapStart),
          stopTime: minutesToTimeStr(gapEnd),
          activity: "EOD",
          subArea: "",
          remarks: "No vehicle available",
          durationMinutes: totalGap,
          shift,
          reportType: tripSection
        });
      }
      continue;
    }
    let cursor = gapStart;
    const orderedEvents = [...windowEvents].sort((a, b) => {
      const aTime = a.explicitStart ?? gapStart;
      const bTime = b.explicitStart ?? gapStart;
      if (aTime !== bTime) return aTime - bTime;
      return a.inputIndex - b.inputIndex;
    });
    for (let j = 0; j < orderedEvents.length; j++) {
      const ev = orderedEvents[j];
      const evNext = orderedEvents[j + 1];
      const evStart = ev.explicitStart ?? cursor;
      let evEnd;
      if (ev.explicitEnd !== null) {
        evEnd = ev.explicitEnd;
      } else if (evNext && evNext.explicitStart !== null) {
        evEnd = evNext.explicitStart;
      } else if (!evNext) {
        evEnd = gapEnd;
      } else {
        const remaining = gapEnd - evStart;
        const slots = orderedEvents.length - j;
        evEnd = evStart + Math.max(1, Math.floor(remaining / slots));
      }
      const clippedStart = Math.max(gapStart, Math.min(gapEnd, evStart));
      const clippedEnd = Math.max(clippedStart, Math.min(gapEnd, evEnd));
      const dur = clippedEnd - clippedStart;
      if (dur <= 0) continue;
      const evSection = detectSection(ev.originalLine, false) ?? (stickyBpuByIdx.get(ev.inputIndex) ? "BPU" : tripSection);
      const sStr = minutesToTimeStr(clippedStart);
      const eStr = minutesToTimeStr(clippedEnd);
      if (evSection === tripSection) {
        gapEntries.push({
          date,
          startTime: sStr,
          stopTime: eStr,
          activity: ev.activity,
          subArea: ev.subArea,
          remarks: ev.remarks,
          durationMinutes: dur,
          shift,
          reportType: tripSection
        });
      } else {
        gapEntries.push({
          date,
          startTime: sStr,
          stopTime: eStr,
          activity: "EOD",
          subArea: "",
          remarks: "No vehicle available",
          durationMinutes: dur,
          shift,
          reportType: tripSection
        });
        gapEntries.push({
          date,
          startTime: sStr,
          stopTime: eStr,
          activity: ev.activity,
          subArea: ev.subArea,
          remarks: ev.remarks,
          durationMinutes: dur,
          shift,
          reportType: evSection
        });
      }
      cursor = clippedEnd;
    }
    if (cursor < gapEnd && gapEnd - cursor > 1) {
      gapEntries.push({
        date,
        startTime: minutesToTimeStr(cursor),
        stopTime: minutesToTimeStr(gapEnd),
        activity: "EOD",
        subArea: "",
        remarks: "No vehicle available",
        durationMinutes: gapEnd - cursor,
        shift,
        reportType: tripSection
      });
    }
  }
  const merged = [];
  let gapIdx = 0;
  for (let i = 0; i < tripRows.length; i++) {
    merged.push(tripRows[i]);
    const tripEnd = tripRows[i].stopTime;
    const nextTripStart = i + 1 < tripRows.length ? tripRows[i + 1].startTime : null;
    while (gapIdx < gapEntries.length) {
      const g = gapEntries[gapIdx];
      if (g.startTime >= tripEnd && (nextTripStart === null || g.startTime < nextTripStart)) {
        merged.push(g);
        gapIdx++;
      } else {
        break;
      }
    }
  }
  return merged;
}
function computeExactDuration(startTime, stopTime) {
  const toMin = (hms) => {
    const m = hms.match(/^(\d{1,2}):(\d{2})/);
    if (!m) return null;
    return parseInt(m[1], 10) * 60 + parseInt(m[2], 10);
  };
  const s = toMin(startTime);
  const e = toMin(stopTime);
  if (s === null || e === null) return null;
  const raw = e - s;
  return raw < 0 ? raw + 1440 : raw;
}
function exportToCSV(rows) {
  const headers = [
    "Date",
    "Start Time",
    "Stop Time",
    "Activities",
    "Sub Area",
    "Remarks",
    "Exact Duration",
    "Shift",
    "Report Type"
  ];
  const csvRows = rows.map((r) => {
    const exact = computeExactDuration(r.startTime, r.stopTime);
    return [
      r.date,
      r.startTime,
      r.stopTime,
      r.activity,
      `"${r.subArea}"`,
      `"${r.remarks}"`,
      exact ?? "",
      `"${r.shift}"`,
      `"${r.reportType}"`
    ].join(",");
  });
  const csv = [headers.join(","), ...csvRows].join("\n");
  const blob = new Blob([csv], { type: "text/csv" });
  const url = URL.createObjectURL(blob);
  const a = document.createElement("a");
  a.href = url;
  a.download = `trip_sheet_${rows[0]?.date ?? "data"}.csv`;
  a.click();
  URL.revokeObjectURL(url);
}
const APPS_SCRIPT_SNIPPET = `function doGet(e) {
  // Visiting the Web App URL in your browser should show this OK message
  // and tell you exactly which spreadsheet the script writes to.
  var ss = SpreadsheetApp.getActiveSpreadsheet();
  var sheet = ss.getActiveSheet();
  return ContentService
    .createTextOutput(JSON.stringify({
      ok: true,
      message: "Trip Tracker endpoint is live (month-wise tabs)",
      spreadsheetName: ss.getName(),
      spreadsheetUrl: ss.getUrl(),
      activeTab: sheet.getName(),
      rows: sheet.getLastRow()
    }))
    .setMimeType(ContentService.MimeType.JSON);
}

// Convert a "DD-MM-YYYY" date string into a month-tab name like "May-2026".
// Returns "Unknown" if the date can't be parsed so bad rows still land somewhere.
function monthTabName_(dateStr) {
  var months = ["Jan","Feb","Mar","Apr","May","Jun","Jul","Aug","Sep","Oct","Nov","Dec"];
  if (!dateStr) return "Unknown";
  var m = String(dateStr).match(/^(\\d{1,2})[-\\/](\\d{1,2})[-\\/](\\d{4})$/);
  if (!m) return "Unknown";
  var month = parseInt(m[2], 10);
  var year  = parseInt(m[3], 10);
  if (month < 1 || month > 12) return "Unknown";
  return months[month - 1] + "-" + year;
}

// Get-or-create a tab by name. If new, write the header row and freeze it.
function getOrCreateTab_(ss, name) {
  var sheet = ss.getSheetByName(name);
  if (!sheet) {
    sheet = ss.insertSheet(name);
    var headers = ["Date","Start","Stop","Activity","Sub Area","Remarks","Duration (min)","Shift","Report Type"];
    sheet.getRange(1, 1, 1, headers.length).setValues([headers]).setFontWeight("bold");
    sheet.setFrozenRows(1);
  }
  return sheet;
}

function doPost(e) {
  try {
    var ss = SpreadsheetApp.getActiveSpreadsheet();
    var raw = "";
    if (e && e.parameter && e.parameter.payload) raw = e.parameter.payload;
    else if (e && e.postData && e.postData.contents) raw = e.postData.contents;
    if (!raw) {
      return ContentService.createTextOutput(JSON.stringify({ ok: false, error: "empty payload" }))
        .setMimeType(ContentService.MimeType.JSON);
    }
    var data = JSON.parse(raw);
    var rows = data.rows || [];

    // Group incoming rows by their target month tab so each tab gets one
    // batched setValues call (fast, even for 200+ rows across months).
    var byTab = {};
    for (var i = 0; i < rows.length; i++) {
      var r = rows[i];
      var tab = monthTabName_(r.date);
      if (!byTab[tab]) byTab[tab] = [];
      byTab[tab].push([r.date, r.startTime, r.stopTime, r.activity, r.subArea, r.remarks, r.durationMinutes, r.shift, r.reportType]);
    }

    var written = {};
    for (var tabName in byTab) {
      var values = byTab[tabName];
      var sheet = getOrCreateTab_(ss, tabName);
      var startRow = sheet.getLastRow() + 1;
      sheet.getRange(startRow, 1, values.length, 9).setValues(values);
      written[tabName] = values.length;
    }

    return ContentService
      .createTextOutput(JSON.stringify({ ok: true, added: rows.length, tabs: written, spreadsheetUrl: ss.getUrl() }))
      .setMimeType(ContentService.MimeType.JSON);
  } catch (err) {
    return ContentService
      .createTextOutput(JSON.stringify({ ok: false, error: String(err) }))
      .setMimeType(ContentService.MimeType.JSON);
  }
}`;
async function testGoogleSheet(url) {
  try {
    const res = await fetch(url, { method: "GET", redirect: "follow" });
    const text = await res.text();
    try {
      const json = JSON.parse(text);
      if (json && json.ok) {
        return {
          ok: true,
          detail: `Connected to sheet "${json.sheet ?? "?"}" (${json.rows ?? 0} existing rows).`
        };
      }
      return { ok: false, detail: `Script responded but not OK: ${text.slice(0, 200)}` };
    } catch {
      const isLogin = /sign in|google accounts|accounts\.google/i.test(text);
      return {
        ok: false,
        detail: isLogin ? "Google asked us to sign in \u2014 your Apps Script is NOT deployed publicly. Redeploy with 'Who has access: Anyone'." : `Got a non-JSON response (likely the wrong URL). First bytes: ${text.slice(0, 120)}`
      };
    }
  } catch (err) {
    return {
      ok: false,
      detail: `Network error: ${String(err)}. Check the URL is correct and the script is deployed as a Web App.`
    };
  }
}
function pushToGoogleSheet(rows, url) {
  return new Promise((resolve) => {
    const iframeName = `gsPushFrame_${Date.now()}`;
    const iframe = document.createElement("iframe");
    iframe.name = iframeName;
    iframe.style.display = "none";
    document.body.appendChild(iframe);
    const form = document.createElement("form");
    form.action = url;
    form.method = "POST";
    form.target = iframeName;
    form.enctype = "application/x-www-form-urlencoded";
    form.style.display = "none";
    const input = document.createElement("input");
    input.type = "hidden";
    input.name = "payload";
    input.value = JSON.stringify({ rows });
    form.appendChild(input);
    document.body.appendChild(form);
    let settled = false;
    const cleanup = () => {
      try {
        document.body.removeChild(form);
      } catch {
      }
      try {
        document.body.removeChild(iframe);
      } catch {
      }
    };
    iframe.addEventListener("load", () => {
      if (settled) return;
      settled = true;
      cleanup();
      resolve({ ok: true, added: rows.length, unverified: true });
    });
    setTimeout(() => {
      if (settled) return;
      settled = true;
      cleanup();
      resolve({ ok: true, added: rows.length, unverified: true });
    }, 9e4);
    form.submit();
  });
}
const GS_URL_KEY = "tripTracker.googleSheetUrl";
function activityColor(activity) {
  switch (activity) {
    case "Runing":
      return "text-green-700 bg-green-50";
    case "EOD":
      return "text-amber-700 bg-amber-50";
    case "Non Productive":
      return "text-blue-700 bg-blue-50";
    case "Temporary stop":
      return "text-red-700 bg-red-50";
    case "Maintenance":
      return "text-purple-700 bg-purple-50";
    default:
      return "text-gray-700";
  }
}
async function fileToBase64(file) {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => {
      const result = reader.result;
      const comma = result.indexOf(",");
      resolve({
        base64: comma >= 0 ? result.slice(comma + 1) : result,
        mimeType: file.type || "image/jpeg"
      });
    };
    reader.onerror = () => reject(reader.error ?? new Error("FileReader failed"));
    reader.readAsDataURL(file);
  });
}
async function compressScreenshot(file) {
  if (!file.type.startsWith("image/")) return file;
  const dataUrl = await new Promise((resolve, reject) => {
    const r = new FileReader();
    r.onload = () => resolve(r.result);
    r.onerror = () => reject(r.error ?? new Error("FileReader failed"));
    r.readAsDataURL(file);
  });
  const img = await new Promise((resolve, reject) => {
    const i = new Image();
    i.onload = () => resolve(i);
    i.onerror = () => reject(new Error("Image load failed"));
    i.src = dataUrl;
  });
  const MAX = 2048;
  const longEdge = Math.max(img.width, img.height);
  const scale = longEdge > MAX ? MAX / longEdge : 1;
  const w = Math.round(img.width * scale);
  const h = Math.round(img.height * scale);
  const canvas = document.createElement("canvas");
  canvas.width = w;
  canvas.height = h;
  const ctx = canvas.getContext("2d");
  if (!ctx) return file;
  ctx.drawImage(img, 0, 0, w, h);
  const blob = await new Promise(
    (resolve) => canvas.toBlob((b) => resolve(b), "image/jpeg", 0.85)
  );
  if (!blob) return file;
  return new File([blob], file.name, { type: "image/jpeg" });
}
const LS_INPUT_KEY = "tripTracker.inputText";
const LS_DATE_KEY = "tripTracker.dateIso";
const LS_REPORT_KEY = "tripTracker.reportType";
function TripParser() {
  const [inputText, setInputText] = useState(() => {
    try {
      return localStorage.getItem(LS_INPUT_KEY) ?? "";
    } catch {
      return "";
    }
  });
  const [dateIso, setDateIso] = useState(() => {
    try {
      return localStorage.getItem(LS_DATE_KEY) ?? todayDateIso();
    } catch {
      return todayDateIso();
    }
  });
  const [reportType, setReportType] = useState(() => {
    try {
      return localStorage.getItem(LS_REPORT_KEY) ?? "Primary";
    } catch {
      return "Primary";
    }
  });
  const [rows, setRows] = useState([]);
  const [gsUrl, setGsUrl] = useState(() => {
    try {
      return localStorage.getItem(GS_URL_KEY) ?? "";
    } catch {
      return "";
    }
  });
  const [showSetup, setShowSetup] = useState(false);
  const [pushing, setPushing] = useState(false);
  const [pushStatus, setPushStatus] = useState(null);
  const [testing, setTesting] = useState(false);
  const [testResult, setTestResult] = useState(null);
  const [scanning, setScanning] = useState(false);
  const [scanError, setScanError] = useState("");
  const [scanProgress, setScanProgress] = useState(null);
  const [pendingAutoParse, setPendingAutoParse] = useState(false);
  const [copied, setCopied] = useState(false);
  const { toast } = useToast();
  const handleTest = useCallback(() => {
    const url = gsUrl.trim();
    if (!url) {
      toast({ title: "Paste your URL first", variant: "destructive" });
      return;
    }
    if (!/^https:\/\/script\.google\.com\/macros\/s\/[^/]+\/exec/.test(url)) {
      setTestResult({
        ok: false,
        detail: "URL doesn't look right. It must start with https://script.google.com/macros/s/... and end with /exec (not /edit or /dev)."
      });
      return;
    }
    window.open(url, "_blank", "noopener,noreferrer");
    setTestResult({
      ok: true,
      detail: `Opened your script URL in a new tab. If you see a small JSON message like {"ok":true,"message":"Trip Tracker endpoint is live",...}, your sheet is connected correctly. If you see a Google sign-in page, redeploy with 'Who has access: Anyone'.`
    });
  }, [gsUrl, toast]);
  const saveGsUrl = useCallback((value) => {
    setGsUrl(value);
    try {
      localStorage.setItem(GS_URL_KEY, value);
    } catch {
    }
  }, []);
  const handlePush = useCallback(async () => {
    if (!gsUrl.trim()) {
      toast({
        title: "No Google Sheet linked",
        description: "Open the Connect dialog and paste your Apps Script Web App URL first.",
        variant: "destructive"
      });
      setShowSetup(true);
      return;
    }
    if (rows.length === 0) {
      toast({
        title: "Nothing to send",
        description: "Parse some chat data first.",
        variant: "destructive"
      });
      return;
    }
    setPushing(true);
    setPushStatus({ ok: true, detail: `Sending ${rows.length} row(s)\u2026` });
    console.log("[TripTracker] Push starting", { rows: rows.length, url: gsUrl.trim() });
    const result = await pushToGoogleSheet(rows, gsUrl.trim());
    setPushing(false);
    console.log("[TripTracker] Push result", result);
    if (result.ok) {
      let dbDetail = "";
      try {
        const apiRes = await fetch("/api/trip-log/bulk", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ rows })
        });
        const apiJson = await apiRes.json().catch(() => ({}));
        if (apiRes.ok && apiJson?.ok) {
          dbDetail = ` Reports DB: ${apiJson.inserted} row(s) saved.`;
          console.log("[TripTracker] DB push ok", apiJson);
        } else {
          dbDetail = ` (Reports DB save failed \u2014 sheet is fine.)`;
          console.warn("[TripTracker] DB push failed", apiJson);
        }
      } catch (err) {
        dbDetail = ` (Reports DB unreachable \u2014 sheet is fine.)`;
        console.warn("[TripTracker] DB push error", err);
      }
      const detail = (result.unverified ? `Sent ${rows.length} row(s) (browser couldn't read response \u2014 open your sheet to confirm).` : `\u2713 ${result.added ?? rows.length} row(s) appended to the bottom of your sheet.`) + dbDetail;
      setPushStatus({ ok: true, detail });
      toast({
        title: result.unverified ? "Sent (please verify)" : "Sent to Google Sheet",
        description: detail
      });
    } else {
      const detail = `\u2717 Send failed: ${result.error ?? "Check the Apps Script URL and try again."}`;
      setPushStatus({ ok: false, detail });
      toast({ title: "Send failed", description: detail, variant: "destructive" });
    }
  }, [gsUrl, rows, toast]);
  const copySnippet = useCallback(async () => {
    try {
      await navigator.clipboard.writeText(APPS_SCRIPT_SNIPPET);
      setCopied(true);
      setTimeout(() => setCopied(false), 1500);
    } catch {
      toast({ title: "Copy failed", description: "Select the code manually.", variant: "destructive" });
    }
  }, [toast]);
  useEffect(() => {
    try {
      localStorage.setItem(LS_INPUT_KEY, inputText);
    } catch {
    }
  }, [inputText]);
  useEffect(() => {
    try {
      localStorage.setItem(LS_DATE_KEY, dateIso);
    } catch {
    }
  }, [dateIso]);
  useEffect(() => {
    try {
      localStorage.setItem(LS_REPORT_KEY, reportType);
    } catch {
    }
  }, [reportType]);
  const updateRow = useCallback(
    (idx, field, value) => {
      setRows((prev) => {
        const next = [...prev];
        const updated = { ...next[idx], [field]: value };
        if (field === "startTime" || field === "stopTime") {
          const toMin = (hms) => {
            const m = hms.match(/^(\d{1,2}):(\d{2})/);
            if (!m) return null;
            return parseInt(m[1], 10) * 60 + parseInt(m[2], 10);
          };
          const s = toMin(updated.startTime);
          const e = toMin(updated.stopTime);
          if (s !== null && e !== null) {
            let diff = e - s;
            if (diff < 0) diff += 24 * 60;
            updated.durationMinutes = diff;
          }
        }
        next[idx] = updated;
        return next;
      });
    },
    []
  );
  const deleteRow = useCallback((idx) => {
    setRows((prev) => prev.filter((_, i) => i !== idx));
  }, []);
  const insertRowAbove = useCallback((idx) => {
    setRows((prev) => {
      const ref = prev[idx];
      const blank = {
        date: ref?.date ?? "",
        startTime: "",
        stopTime: "",
        activity: "Runing",
        subArea: "",
        remarks: "",
        durationMinutes: 0,
        shift: ref?.shift ?? "",
        reportType: ref?.reportType ?? ""
      };
      const next = [...prev];
      next.splice(idx, 0, blank);
      return next;
    });
  }, []);
  const exactDurations = useMemo(() => {
    const toMin = (hms) => {
      const m = hms.match(/^(\d{1,2}):(\d{2})/);
      if (!m) return null;
      return parseInt(m[1], 10) * 60 + parseInt(m[2], 10);
    };
    const negCountBySection = {};
    const perRow = rows.map((r) => {
      const s = toMin(r.startTime);
      const e = toMin(r.stopTime);
      if (s === null || e === null) {
        return { value: null, isNegative: false, sectionKey: `${r.reportType}|${r.shift}` };
      }
      const raw = e - s;
      const isNegative = raw < 0;
      const value = isNegative ? raw + 1440 : raw;
      const sectionKey = `${r.reportType}|${r.shift}`;
      if (isNegative) {
        negCountBySection[sectionKey] = (negCountBySection[sectionKey] || 0) + 1;
      }
      return { value, isNegative, sectionKey };
    });
    const badSections = Object.entries(negCountBySection).filter(([, c]) => c > 1).map(([k]) => k);
    const total = perRow.reduce((acc, r) => acc + (r.value ?? 0), 0);
    return { perRow, badSections, total };
  }, [rows]);
  const handleParse = useCallback(() => {
    if (!inputText.trim()) {
      toast({
        title: "No data",
        description: "Please paste your WhatsApp chat first.",
        variant: "destructive"
      });
      return;
    }
    let effectiveDateIso = dateIso;
    {
      const counts = /* @__PURE__ */ new Map();
      inputText.split(/\r?\n/).forEach((l) => {
        const d = extractLineDate(l);
        if (!d) return;
        const key = `${d.dd}-${d.mm}`;
        counts.set(key, (counts.get(key) ?? 0) + 1);
      });
      let bestKey = null;
      let bestCount = 0;
      counts.forEach((c, k) => {
        if (c > bestCount) {
          bestCount = c;
          bestKey = k;
        }
      });
      if (bestKey) {
        const [dd, mm] = bestKey.split("-").map((x) => parseInt(x, 10));
        const yr = parseInt(dateIso.slice(0, 4), 10);
        effectiveDateIso = `${yr}-${String(mm).padStart(2, "0")}-${String(dd).padStart(2, "0")}`;
        if (effectiveDateIso !== dateIso) setDateIso(effectiveDateIso);
      }
    }
    const { text: cleanText, ampmAnchoredIndices } = preprocessChat(
      inputText,
      effectiveDateIso
    );
    const all = buildSheet(
      cleanText,
      isoToDisplay(effectiveDateIso),
      "",
      reportType,
      ampmAnchoredIndices
    );
    const sectionRowsAll = all.filter((r) => r.reportType === reportType);
    if (all.length > 0 && sectionRowsAll.length === 0) {
      const counts = /* @__PURE__ */ new Map();
      for (const r of all) {
        counts.set(r.reportType, (counts.get(r.reportType) ?? 0) + 1);
      }
      let dominant = "";
      let best = 0;
      counts.forEach((c, k) => {
        if (c > best) {
          best = c;
          dominant = k;
        }
      });
      if (dominant && dominant !== reportType) {
        toast({
          title: `Report Type mismatch \u2014 switch to "${dominant}"`,
          description: `This chat contains ${best} ${dominant} entries but Report Type is set to "${reportType}", so they were filtered out. Change the Report Type dropdown above and click Parse again.`,
          variant: "destructive"
        });
      }
    }
    const buildShiftBlock = (isNight) => {
      const shift = isNight ? "Night / Shift B" : "Day / Shift A";
      const SHIFT_START = isNight ? 1170 : 450;
      const SHIFT_END = isNight ? 1890 : 1170;
      const toShiftMin = (hms) => {
        const m = hms.match(/^(\d{2}):(\d{2})/);
        if (!m) return -1;
        const raw = parseInt(m[1], 10) * 60 + parseInt(m[2], 10);
        if (isNight) {
          if (raw >= 1170) return raw;
          if (raw < 450) return raw + 1440;
          return -1;
        }
        return raw >= 450 && raw < 1170 ? raw : -1;
      };
      const dateStr = isoToDisplay(dateIso);
      let nextDateStr = dateStr;
      if (isNight) {
        const d = /* @__PURE__ */ new Date(`${dateIso}T00:00:00`);
        d.setDate(d.getDate() + 1);
        const yyyy = d.getFullYear();
        const mm = String(d.getMonth() + 1).padStart(2, "0");
        const dd = String(d.getDate()).padStart(2, "0");
        nextDateStr = isoToDisplay(`${yyyy}-${mm}-${dd}`);
      }
      void nextDateStr;
      const pickDate = (_shiftMin) => dateStr;
      const stopToShiftMin = (hms) => {
        const m = hms.match(/^(\d{2}):(\d{2})/);
        if (!m) return -1;
        const raw = parseInt(m[1], 10) * 60 + parseInt(m[2], 10);
        if (isNight) {
          if (raw >= 1170) return raw;
          return raw + 1440;
        }
        return raw === 0 ? 1440 : raw;
      };
      const sectionRows = sectionRowsAll.filter((r) => toShiftMin(r.startTime) >= 0).map((r) => {
        const s = toShiftMin(r.startTime);
        const eRaw = stopToShiftMin(r.stopTime);
        const base = { ...r, date: dateStr, shift };
        if (eRaw < 0) return base;
        if (eRaw <= SHIFT_END) return base;
        const e = SHIFT_END;
        if (e <= s) return null;
        return {
          ...base,
          stopTime: minutesToTimeStr(e),
          durationMinutes: e - s
        };
      }).filter((r) => r !== null);
      const tbtRow = (start, end) => ({
        date: pickDate(start),
        startTime: minutesToTimeStr(start),
        stopTime: minutesToTimeStr(end),
        activity: "Non Productive",
        subArea: "",
        remarks: "TBT",
        durationMinutes: end - start,
        shift,
        reportType
      });
      const maintRow = (start, end) => ({
        date: pickDate(start),
        startTime: minutesToTimeStr(start),
        stopTime: minutesToTimeStr(end),
        activity: "Maintenance",
        subArea: "",
        remarks: "Housekeeping & General Maintenance",
        durationMinutes: end - start,
        shift,
        reportType
      });
      const runningRow = (start, end) => ({
        date: pickDate(start),
        startTime: minutesToTimeStr(start),
        stopTime: minutesToTimeStr(end),
        activity: "Runing",
        subArea: "",
        remarks: "-",
        durationMinutes: end - start,
        shift,
        reportType
      });
      const noVehRow = (start, end) => ({
        date: pickDate(start),
        startTime: minutesToTimeStr(start),
        stopTime: minutesToTimeStr(end),
        activity: "EOD",
        subArea: "",
        remarks: "No vehicle available",
        durationMinutes: end - start,
        shift,
        reportType
      });
      const toMinLocal = toShiftMin;
      let parsed2 = [];
      if (reportType === "Primary") {
        const sortedRows = [...sectionRows].sort(
          (a, b) => toMinLocal(a.startTime) - toMinLocal(b.startTime)
        );
        const hasRows = sortedRows.length > 0;
        const firstStart = hasRows ? toMinLocal(sortedRows[0].startTime) : SHIFT_END;
        const tbtEnd = Math.min(SHIFT_START + 15, Math.max(firstStart, SHIFT_START));
        parsed2.push(tbtRow(SHIFT_START, tbtEnd));
        const maintCap = hasRows ? Math.max(firstStart, tbtEnd) : Math.min(SHIFT_START + 30, SHIFT_END);
        if (tbtEnd < maintCap) parsed2.push(maintRow(tbtEnd, maintCap));
        parsed2.push(...sortedRows);
        const lastStop = stopToShiftMin(parsed2[parsed2.length - 1].stopTime);
        if (lastStop >= 0 && lastStop < SHIFT_END) parsed2.push(noVehRow(lastStop, SHIFT_END));
      } else {
        const sectionStarts = detectSectionStartTimes(inputText);
        const rawDetected = reportType === "Secondary" ? sectionStarts.Secondary : reportType === "Jaw" ? sectionStarts.Jaw : reportType === "BPU" ? sectionStarts.BPU : void 0;
        let detectedStart = rawDetected;
        if (rawDetected !== void 0 && isNight) {
          if (rawDetected < 450) detectedStart = rawDetected + 1440;
          else if (rawDetected < 1170) detectedStart = void 0;
        } else if (rawDetected !== void 0 && !isNight) {
          if (rawDetected < 450 || rawDetected >= 1170) detectedStart = void 0;
        }
        const eventsList = [...sectionRows];
        if (reportType === "BPU" && isNight) {
          const win = detectBpuNightHousekeeping(cleanText);
          if (win) {
            const stopMin = win.stop;
            const startMin = win.start + 1440;
            if (startMin > stopMin) {
              eventsList.push({
                date: pickDate(stopMin),
                startTime: minutesToTimeStr(stopMin),
                stopTime: minutesToTimeStr(startMin),
                activity: "Maintenance",
                subArea: "",
                remarks: "Housekeeping & General Maintenance",
                durationMinutes: startMin - stopMin,
                shift,
                reportType
              });
            }
          }
        }
        const eventsSorted = eventsList.sort(
          (a, b) => toMinLocal(a.startTime) - toMinLocal(b.startTime)
        );
        const sectionStart = detectedStart ?? (eventsSorted.length > 0 ? toMinLocal(eventsSorted[0].startTime) : SHIFT_START + 15);
        const tbtEnd = Math.min(SHIFT_START + 15, Math.max(sectionStart, SHIFT_START));
        parsed2.push(tbtRow(SHIFT_START, tbtEnd));
        if (tbtEnd < sectionStart) parsed2.push(maintRow(tbtEnd, sectionStart));
        let cursor = sectionStart;
        for (const ev of eventsSorted) {
          const evStart = toMinLocal(ev.startTime);
          const evEnd = toMinLocal(ev.stopTime);
          if (evEnd <= cursor) continue;
          const clippedStart = Math.max(evStart, cursor);
          if (clippedStart > cursor) {
            parsed2.push(runningRow(cursor, clippedStart));
          }
          const clippedEnd = Math.min(evEnd, SHIFT_END);
          if (clippedEnd > clippedStart) {
            parsed2.push({ ...ev, startTime: minutesToTimeStr(clippedStart), stopTime: minutesToTimeStr(clippedEnd), durationMinutes: clippedEnd - clippedStart });
            cursor = clippedEnd;
          }
        }
        if (cursor < SHIFT_END) parsed2.push(runningRow(cursor, SHIFT_END));
      }
      return parsed2;
    };
    const sortAsc = (rows2, isNight) => {
      const toMin = (hms) => {
        const m = hms.match(/^(\d{2}):(\d{2})/);
        if (!m) return 0;
        const raw = parseInt(m[1], 10) * 60 + parseInt(m[2], 10);
        if (isNight && raw < 1170) return raw + 1440;
        return raw;
      };
      return [...rows2].sort((a, b) => toMin(a.startTime) - toMin(b.startTime));
    };
    const startRawMin = (hms) => {
      const m = hms.match(/^(\d{2}):(\d{2})/);
      if (!m) return -1;
      return parseInt(m[1], 10) * 60 + parseInt(m[2], 10);
    };
    const inDayWin = (raw) => raw >= 450 && raw < 1170;
    const inNightWin = (raw) => raw >= 1170 || raw < 450;
    let hasDayContent = false;
    let hasNightContent = false;
    for (const r of sectionRowsAll) {
      const raw = startRawMin(r.startTime);
      if (raw < 0) continue;
      if (inDayWin(raw)) hasDayContent = true;
      else if (inNightWin(raw)) hasNightContent = true;
    }
    if (reportType !== "Primary") {
      const ss = detectSectionStartTimes(inputText);
      const detected = reportType === "Secondary" ? ss.Secondary : reportType === "Jaw" ? ss.Jaw : reportType === "BPU" ? ss.BPU : void 0;
      if (typeof detected === "number" && detected >= 0) {
        if (inDayWin(detected)) hasDayContent = true;
        else if (inNightWin(detected)) hasNightContent = true;
      }
    }
    const noContentDetected = !hasDayContent && !hasNightContent;
    const buildDay = hasDayContent || noContentDetected;
    const buildNight = hasNightContent || noContentDetected;
    const parsed = [
      ...buildDay ? sortAsc(buildShiftBlock(false), false) : [],
      ...buildNight ? sortAsc(buildShiftBlock(true), true) : []
    ];
    if (parsed.length === 0) {
      toast({
        title: "No data found",
        description: "Could not detect any trips or events in the input.",
        variant: "destructive"
      });
      return;
    }
    setRows(parsed);
    toast({
      title: "Parsed successfully",
      description: `Generated ${parsed.length} entries.`
    });
  }, [inputText, dateIso, reportType, toast]);
  useEffect(() => {
    if (pendingAutoParse && inputText.trim()) {
      setPendingAutoParse(false);
      handleParse();
    }
  }, [pendingAutoParse, inputText, handleParse]);
  const handleScanScreenshots = useCallback(
    async (files) => {
      if (files.length === 0) return;
      setScanError("");
      setScanning(true);
      setScanProgress({ done: 0, total: files.length });
      const collectedTexts = [];
      const failures = [];
      for (let i = 0; i < files.length; i++) {
        const file = files[i];
        try {
          const compressed = await compressScreenshot(file);
          const { base64, mimeType } = await fileToBase64(compressed);
          const res = await fetch("/api/trip-parser/ocr-chat", {
            method: "POST",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify({ imageBase64: base64, mimeType })
          });
          const data = await res.json();
          if (!res.ok || !data.text) {
            throw new Error(data.error || `Server returned ${res.status}`);
          }
          collectedTexts.push(data.text.trim());
        } catch (err) {
          const msg = err instanceof Error ? err.message : "scan failed";
          failures.push(`${file.name}: ${msg}`);
        }
        setScanProgress({ done: i + 1, total: files.length });
      }
      const combined = collectedTexts.join("\n");
      if (combined) {
        setInputText((prev) => {
          const trimmed = prev.trim();
          return trimmed ? `${trimmed}
${combined}` : combined;
        });
        setPendingAutoParse(true);
        const okCount = collectedTexts.length;
        const failCount = failures.length;
        toast({
          title: files.length === 1 ? "Screenshot scanned" : `Scanned ${okCount} of ${files.length} screenshots`,
          description: failCount > 0 ? `${failCount} failed \u2014 see error banner. Review the rows below before pushing.` : "Chat lines added \u2014 review the rows below before pushing."
        });
      }
      if (failures.length > 0) {
        setScanError(
          failures.length === 1 ? failures[0] : `${failures.length} screenshots failed:
\u2022 ${failures.join("\n\u2022 ")}`
        );
      }
      setScanning(false);
      setScanProgress(null);
    },
    [toast]
  );
  return <div className="min-h-screen bg-gradient-to-br from-blue-50 via-indigo-50 to-purple-50 p-4 md:p-8">
      <div className="max-w-7xl mx-auto space-y-6">
        <div className="pt-2 flex items-center justify-between gap-3 flex-wrap">
          <a
            href="#"
          onClick={(e) => window.__backToDashboard && window.__backToDashboard(e)}
  >
            ← Back to Dashboard
          </a>
          <SectionTabs active="parser" />
        </div>
        <div className="text-center space-y-2 pt-2 relative">
          <div className="flex items-center justify-center gap-3">
            <div className="bg-indigo-600 text-white p-2.5 rounded-xl shadow-md">
              <Bus className="w-6 h-6" />
            </div>
            <h1 className="text-3xl font-bold text-gray-900 tracking-tight">
              Production Log (Trip Tracker)
            </h1>
          </div>
          <p className="text-gray-500 text-sm max-w-xl mx-auto">
            Paste your full WhatsApp chat — trips, breaks, breakdowns and
            stops will all be detected and arranged in order.
          </p>
          <div className="flex justify-center pt-2">
            <Button
    onClick={() => setShowSetup((v) => !v)}
    variant="outline"
    size="sm"
    className="border-gray-300"
  >
              <Settings className="w-4 h-4 mr-1" />
              {gsUrl ? "Sheet linked" : "Connect Google Sheet"}
            </Button>
          </div>
        </div>

        {showSetup && <Card className="shadow-md border-indigo-200 bg-indigo-50/40">
            <CardHeader className="pb-3">
              <CardTitle className="text-base">Connect to Google Sheet</CardTitle>
            </CardHeader>
            <CardContent className="space-y-4">
              <ol className="text-sm text-gray-700 space-y-1 list-decimal list-inside">
                <li>Open your Google Sheet → <b>Extensions → Apps Script</b>.</li>
                <li>Delete any existing code and paste the snippet below. Click <b>Save</b>.</li>
                <li>Click <b>Deploy → New deployment → Web app</b>. Set <b>Execute as: Me</b>, <b>Who has access: Anyone</b>. Click <b>Deploy</b> and copy the <b>Web app URL</b>.</li>
                <li>Paste that URL here and click <b>Save</b>.</li>
                <li>Each push appends new rows below the existing data — old rows are kept untouched.</li>
              </ol>

              <div className="relative">
                <pre className="text-xs bg-gray-900 text-gray-100 rounded p-3 overflow-x-auto max-h-64">
                  {APPS_SCRIPT_SNIPPET}
                </pre>
                <button
    type="button"
    onClick={copySnippet}
    className="absolute top-2 right-2 inline-flex items-center gap-1 text-xs bg-gray-700 hover:bg-gray-600 text-white px-2 py-1 rounded"
  >
                  {copied ? <><Check className="w-3 h-3" /> Copied</> : <><Copy className="w-3 h-3" /> Copy</>}
                </button>
              </div>

              <div className="flex flex-col gap-1">
                <label className="text-xs font-medium text-gray-700">
                  Apps Script Web App URL
                </label>
                <div className="flex gap-2">
                  <Input
    value={gsUrl}
    onChange={(e) => setGsUrl(e.target.value)}
    placeholder="https://script.google.com/macros/s/AKfycb…/exec"
    className="bg-white border-gray-200 font-mono text-xs"
  />
                  <Button
    onClick={() => {
      saveGsUrl(gsUrl.trim());
      toast({ title: "Saved", description: "Google Sheet URL stored on this device." });
    }}
    className="bg-indigo-600 hover:bg-indigo-700 text-white"
  >
                    Save
                  </Button>
                  {gsUrl && <Button
    onClick={() => {
      saveGsUrl("");
      setTestResult(null);
      toast({ title: "Cleared", description: "URL removed." });
    }}
    variant="outline"
    className="border-gray-300"
  >
                      Clear
                    </Button>}
                </div>
                <div className="flex items-center gap-2 pt-2">
                  <Button
    onClick={handleTest}
    disabled={!gsUrl.trim()}
    size="sm"
    variant="outline"
    className="border-indigo-300 text-indigo-700 hover:bg-indigo-50"
  >
                    Open URL to test
                  </Button>
                  <span className="text-[11px] text-gray-500">
                    Opens your script URL in a new tab so you can visually confirm it works.
                  </span>
                </div>
                {testResult && <div
    className={`mt-2 rounded-md px-3 py-2 text-xs ${testResult.ok ? "bg-green-50 border border-green-200 text-green-800" : "bg-red-50 border border-red-200 text-red-800"}`}
  >
                    <strong>{testResult.ok ? "\u2713 Connected" : "\u2717 Problem"}:</strong>{" "}
                    {testResult.detail}
                  </div>}
                <p className="text-[11px] text-gray-500 mt-1">
                  Stored only on this device. Each push appends new rows to the bottom of your active sheet tab.
                </p>
                <details className="text-[11px] text-gray-600 mt-1">
                  <summary className="cursor-pointer hover:text-gray-800">Push not working? Common fixes</summary>
                  <ul className="list-disc list-inside mt-1 space-y-0.5">
                    <li>Make sure the URL ends in <code className="bg-gray-100 px-1">/exec</code>, not <code className="bg-gray-100 px-1">/edit</code> or <code className="bg-gray-100 px-1">/dev</code>.</li>
                    <li>When you Deploy → New deployment, you must set <b>Who has access: Anyone</b> (not "Anyone with a Google account").</li>
                    <li>The first time you deploy, Google asks you to <b>Authorize</b> — click through and accept all permissions.</li>
                    <li>If you change the script later, you must <b>Deploy → Manage deployments → Edit (pencil) → New version → Deploy</b>. Just saving the script isn't enough.</li>
                    <li>The script writes to the <b>active sheet tab</b> of the spreadsheet you opened Apps Script from. Check you're looking at the right tab.</li>
                  </ul>
                </details>
              </div>
            </CardContent>
          </Card>}

        <Card className="shadow-lg border-0 bg-white/80 backdrop-blur">
          <CardHeader className="pb-3">
            <div className="flex items-center gap-3">
              <div className="p-2 rounded-lg bg-green-600 text-white">
                <Zap className="w-5 h-5" />
              </div>
              <CardTitle className="text-lg">Smart Trip Parser</CardTitle>
            </div>
          </CardHeader>
          <CardContent className="space-y-4">
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
              <div>
                <label className="text-sm font-medium text-gray-700 mb-1 block">
                  Date
                </label>
                <Input
    type="date"
    value={dateIso}
    onChange={(e) => setDateIso(e.target.value)}
    className="font-mono bg-gray-50"
  />
              </div>
              <div>
                <label className="text-sm font-medium text-gray-700 mb-1 block">
                  Report Type
                </label>
                <select
    value={reportType}
    onChange={(e) => setReportType(e.target.value)}
    className="w-full h-10 rounded-md border border-input bg-gray-50 px-3 py-2 text-sm"
  >
                  <option value="Primary">Primary</option>
                  <option value="Secondary">Secondary</option>
                  <option value="Jaw">Jaw</option>
                  <option value="BPU">BPU</option>
                </select>
              </div>
            </div>

            <Textarea
    placeholder={`Paste your WhatsApp chat here (trips + events all mixed)...

Example:
64th trips at 09:10AM
65th trips at 09:17AM
Breakfast
72th trips at 10:50AM
Bc 20 v belt broken
73th trips at 10:57AM
...
Lunch start
90th trips at 01:30PM`}
    value={inputText}
    onChange={(e) => setInputText(e.target.value)}
    className="min-h-[220px] font-mono text-sm bg-gray-50 border-gray-200"
  />

            {scanError && <div className="rounded-md border border-red-300 bg-red-50 px-3 py-2 text-sm text-red-800 flex items-center justify-between gap-2">
                <span>📷 Screenshot scan: {scanError}</span>
                <button
    type="button"
    onClick={() => setScanError("")}
    className="text-red-700 hover:text-red-900 text-xs font-semibold"
  >
                  Dismiss
                </button>
              </div>}

            <div className="flex flex-wrap gap-3">
              <Button
    onClick={handleParse}
    className="bg-green-600 hover:bg-green-700 text-white shadow-sm"
  >
                Parse & Generate Sheet
              </Button>
              <label
    className={`inline-flex items-center gap-2 px-4 py-2 rounded-md text-sm font-medium border cursor-pointer shadow-sm transition ${scanning ? "bg-indigo-50 text-indigo-400 border-indigo-200 cursor-wait" : "bg-indigo-600 text-white border-indigo-600 hover:bg-indigo-700"}`}
    title="Pick one or more WhatsApp chat screenshots — AI will read the lines from each, in order, and fill the sheet"
  >
                <Camera className="w-4 h-4" />
                {scanning ? scanProgress ? `Scanning ${scanProgress.done}/${scanProgress.total}\u2026` : "Scanning\u2026" : "Scan Screenshot(s)"}
                <input
    type="file"
    accept="image/*"
    multiple
    className="hidden"
    disabled={scanning}
    onChange={async (e) => {
      const files = Array.from(e.target.files ?? []);
      e.target.value = "";
      if (files.length > 0) await handleScanScreenshots(files);
    }}
  />
              </label>
              <Button
    onClick={() => {
      setInputText("");
      setRows([]);
    }}
    variant="outline"
    className="border-gray-300"
  >
                <Trash2 className="w-4 h-4 mr-1" />
                Clear
              </Button>
            </div>
          </CardContent>
        </Card>

        {rows.length > 0 && <Card className="shadow-lg border-0 bg-white/80 backdrop-blur">
            <CardHeader className="pb-3 flex flex-col gap-2">
              <div className="flex flex-row items-center justify-between w-full">
                <CardTitle className="text-lg">
                  Sheet ({rows.length} entries)
                </CardTitle>
                <div className="flex gap-2">
                  <Button
    onClick={handlePush}
    disabled={pushing}
    size="sm"
    className="bg-green-600 hover:bg-green-700 text-white shadow-sm disabled:opacity-60"
  >
                    <Send className="w-4 h-4 mr-1" />
                    {pushing ? "Sending\u2026" : "Push to Google Sheet"}
                  </Button>
                  <Button
    onClick={() => exportToCSV(rows)}
    variant="outline"
    size="sm"
    className="border-green-300 text-green-700 hover:bg-green-50"
  >
                    <Download className="w-4 h-4 mr-1" />
                    Export CSV
                  </Button>
                </div>
              </div>
              {pushStatus && <div
    className={`rounded-md px-3 py-2 text-sm border ${pushStatus.ok ? "bg-green-50 border-green-200 text-green-800" : "bg-red-50 border-red-200 text-red-800"}`}
  >
                  {pushStatus.detail}
                </div>}
            </CardHeader>
            <CardContent>
              {exactDurations.badSections.length > 0 && <div className="mb-3 rounded-md border border-red-300 bg-red-50 px-3 py-2 text-sm text-red-800">
                  <strong>Wrong entry detected:</strong> more than one negative
                  duration found in section
                  {exactDurations.badSections.length > 1 ? "s" : ""}{" "}
                  {exactDurations.badSections.map((k) => k.replace("|", " / ")).join(", ")}
                  . Only one cross-midnight row is expected per section — please
                  fix the highlighted Start/Stop times.
                </div>}
              <div className="rounded-lg border border-gray-200 overflow-x-auto">
                <Table>
                  <TableHeader>
                    <TableRow className="bg-gray-50">
                      <TableHead className="font-semibold text-gray-900">Date</TableHead>
                      <TableHead className="font-semibold text-gray-900">Start Time</TableHead>
                      <TableHead className="font-semibold text-gray-900">Stop Time</TableHead>
                      <TableHead className="font-semibold text-gray-900">Activities</TableHead>
                      <TableHead className="font-semibold text-gray-900">Sub Area</TableHead>
                      <TableHead className="font-semibold text-gray-900">Remarks</TableHead>
                      <TableHead className="font-semibold text-gray-900">Exact Duration</TableHead>
                      <TableHead className="font-semibold text-gray-900">Shift</TableHead>
                      <TableHead className="font-semibold text-gray-900">Report Type</TableHead>
                      <TableHead className="font-semibold text-gray-900 w-20 text-center">Action</TableHead>
                    </TableRow>
                  </TableHeader>
                  <TableBody>
                    {rows.map((row, idx) => <TableRow
    key={idx}
    className={idx % 2 === 0 ? "bg-white" : "bg-gray-50/50"}
  >
                        <TableCell>
                          <input
    value={row.date}
    onChange={(e) => updateRow(idx, "date", e.target.value)}
    className="font-mono text-xs text-gray-700 bg-transparent border-0 w-24 focus:bg-white focus:ring-1 focus:ring-indigo-300 rounded px-1"
  />
                        </TableCell>
                        <TableCell>
                          <input
    value={row.startTime}
    onChange={(e) => updateRow(idx, "startTime", e.target.value)}
    className="font-mono text-xs text-gray-700 bg-transparent border-0 w-20 focus:bg-white focus:ring-1 focus:ring-indigo-300 rounded px-1"
  />
                        </TableCell>
                        <TableCell>
                          <input
    value={row.stopTime}
    onChange={(e) => updateRow(idx, "stopTime", e.target.value)}
    className="font-mono text-xs text-gray-700 bg-transparent border-0 w-20 focus:bg-white focus:ring-1 focus:ring-indigo-300 rounded px-1"
  />
                        </TableCell>
                        <TableCell>
                          <select
    value={row.activity}
    onChange={(e) => updateRow(idx, "activity", e.target.value)}
    className={`text-xs px-1.5 py-0.5 rounded border-0 font-medium cursor-pointer appearance-none focus:outline-none focus:ring-0 ${activityColor(row.activity)}`}
  >
                            <option value="Runing">Runing</option>
                            <option value="EOD">EOD</option>
                            <option value="Non Productive">Non Productive</option>
                            <option value="Temporary stop">Temporary stop</option>
                            <option value="Maintenance">Maintenance</option>
                          </select>
                        </TableCell>
                        <TableCell>
                          <input
    value={row.subArea}
    onChange={(e) => updateRow(idx, "subArea", e.target.value)}
    className="font-mono text-xs text-gray-700 bg-transparent border-0 w-20 focus:bg-white focus:ring-1 focus:ring-indigo-300 rounded px-1"
  />
                        </TableCell>
                        <TableCell>
                          <input
    value={row.remarks}
    onChange={(e) => updateRow(idx, "remarks", e.target.value)}
    className="text-sm text-gray-700 bg-transparent border-0 w-full focus:bg-white focus:ring-1 focus:ring-indigo-300 rounded px-1"
  />
                        </TableCell>
                        <TableCell
    className={`font-mono text-xs text-right ${exactDurations.perRow[idx]?.isNegative && exactDurations.badSections.includes(
      exactDurations.perRow[idx]?.sectionKey ?? ""
    ) ? "bg-red-100 text-red-700 font-semibold" : exactDurations.perRow[idx]?.isNegative ? "bg-amber-50 text-amber-700" : "text-gray-700"}`}
    title={exactDurations.perRow[idx]?.isNegative ? "Cross-midnight (+1440 added)" : void 0}
  >
                          {exactDurations.perRow[idx]?.value ?? ""}
                        </TableCell>
                        <TableCell>
                          <input
    value={row.shift}
    onChange={(e) => updateRow(idx, "shift", e.target.value)}
    className="text-xs text-gray-600 bg-transparent border-0 w-28 focus:bg-white focus:ring-1 focus:ring-indigo-300 rounded px-1"
  />
                        </TableCell>
                        <TableCell>
                          <input
    value={row.reportType}
    onChange={(e) => updateRow(idx, "reportType", e.target.value)}
    className="text-xs text-gray-600 bg-transparent border-0 w-20 focus:bg-white focus:ring-1 focus:ring-indigo-300 rounded px-1"
  />
                        </TableCell>
                        <TableCell className="text-center">
                          <div className="inline-flex items-center gap-1">
                            <button
    type="button"
    onClick={() => insertRowAbove(idx)}
    title="Insert empty row above"
    className="inline-flex items-center justify-center w-7 h-7 rounded text-green-600 hover:bg-green-50 hover:text-green-700 focus:outline-none focus:ring-1 focus:ring-green-300"
  >
                              <Plus className="w-4 h-4" />
                            </button>
                            <button
    type="button"
    onClick={() => deleteRow(idx)}
    title="Delete this row"
    className="inline-flex items-center justify-center w-7 h-7 rounded text-red-600 hover:bg-red-50 hover:text-red-700 focus:outline-none focus:ring-1 focus:ring-red-300"
  >
                              <Trash2 className="w-4 h-4" />
                            </button>
                          </div>
                        </TableCell>
                      </TableRow>)}
                    {rows.length > 0 && <TableRow className="bg-gray-100 font-semibold border-t-2 border-gray-300">
                        <TableCell colSpan={6} className="text-right text-gray-800">
                          Total
                        </TableCell>
                        <TableCell
    className={`font-mono text-sm text-right ${exactDurations.total === 1440 ? "bg-green-100 text-green-800" : "bg-red-100 text-red-800"}`}
  >
                          {exactDurations.total}
                        </TableCell>
                        <TableCell colSpan={3} className="text-xs text-gray-700">
                          {exactDurations.total === 1440 ? <span className="text-green-700">✓ Correct (24h = 1440 min)</span> : <span className="text-red-700">
                              ✗ Wrong — total is {exactDurations.total} min, expected 1440 (
                              {exactDurations.total > 1440 ? "+" : ""}
                              {exactDurations.total - 1440} off)
                            </span>}
                        </TableCell>
                      </TableRow>}
                  </TableBody>
                </Table>
              </div>
            </CardContent>
          </Card>}
      </div>
    </div>;
}
export {
  TripParser as default
};
