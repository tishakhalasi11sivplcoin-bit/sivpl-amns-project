import { isoToDdMmYyyy } from "./utils";
const TIME_RE = /(\d{1,2}\s*[:.;`'’,]\s*\d{2}\s*[AaPp]\.?\s*[Mm]\.?)/;
function parseClockTime(s) {
  const cleaned = s.trim().replace(/[;`'’,]/g, ":").replace(/:+/g, ":");
  const m = cleaned.match(/^(\d{1,2})\s*[:.]\s*(\d{2})\s*([AaPp])\.?\s*[Mm]\.?$/);
  if (!m) return null;
  let h = parseInt(m[1], 10);
  const mm = parseInt(m[2], 10);
  const isPm = m[3].toLowerCase() === "p";
  if (h === 12) h = 0;
  if (isPm) h += 12;
  if (h > 23 || mm > 59) return null;
  const display = `${String(h).padStart(2, "0")}:${String(mm).padStart(2, "0")}`;
  return { minutes: h * 60 + mm, display };
}
function parseChatPrefixMinutes(prefix) {
  const ampm = prefix.match(/(\d{1,2})\s*[:.]\s*(\d{2})(?:\s*[:.]\s*\d{2})?\s*([AaPp])\.?\s*[Mm]\.?/);
  if (ampm) {
    let h = parseInt(ampm[1], 10);
    const mm = parseInt(ampm[2], 10);
    if (ampm[3].toLowerCase() === "p") h += h === 12 ? 0 : 12;
    else if (h === 12) h = 0;
    if (h <= 23 && mm <= 59) return h * 60 + mm;
  }
  const h24 = prefix.match(/(\d{1,2})\s*[:.]\s*(\d{2})/);
  if (h24) {
    const h = parseInt(h24[1], 10);
    const mm = parseInt(h24[2], 10);
    if (h <= 23 && mm <= 59) return h * 60 + mm;
  }
  return null;
}
function reconcileTimeWithChat(typed, chatMin) {
  const dist = (a, b) => Math.min(Math.abs(a - b), 1440 - Math.abs(a - b));
  const flipped = (typed.minutes + 720) % 1440;
  if (dist(typed.minutes, chatMin) > 360 && dist(flipped, chatMin) < 60) {
    const h = Math.floor(flipped / 60);
    const m = flipped % 60;
    return { minutes: flipped, display: `${String(h).padStart(2, "0")}:${String(m).padStart(2, "0")}` };
  }
  return typed;
}
function shiftFor(minutes) {
  return minutes >= 450 && minutes < 1170 ? "DAY" : "NIGHT";
}
function stripWhatsAppPrefix(line) {
  const bracketed = line.match(/^\s*\[([^\]]+)\]\s*[^:]+:\s*(.*)$/);
  if (bracketed) return { text: bracketed[2].trim(), chatMin: parseChatPrefixMinutes(bracketed[1]) };
  const bare = line.match(
    /^[A-Za-z][^:]{0,30}:\s+(?=Trip\s*No|Driver\s*name|Drive\s*Name|Vehicle|Material|Destination)(.*)$/i
  );
  if (bare) return { text: bare[1].trim(), chatMin: null };
  return { text: line.trim(), chatMin: null };
}
function cleanRemark(line) {
  let s = line;
  s = s.replace(/[A-Za-z0-9+/=]{30,}/g, " ");
  s = s.replace(/\b\d{1,2}\s*[:.]\s*\d{2}\s*(?:[AaPp]\s*\.?\s*[Mm]\s*\.?)?/g, " ");
  s = s.replace(/\b\d{1,2}\s*[AaPp]\s*\.?\s*[Mm]\s*\.?/g, " ");
  s = s.replace(/\b(?:at|around|by|near\s*by|nearby)\s+(?=\s|[,.;:!?\-]|$)/gi, " ");
  s = s.replace(/\b(?:at|around|by)\s*$/i, "");
  s = s.replace(/\s+/g, " ").trim();
  if (/^[\s,.;:!?\-|]+$/.test(s)) return "";
  return s;
}
function parseDispatchChat(input, dateStr) {
  const lines = input.split(/\r?\n/).map(stripWhatsAppPrefix).filter((l) => l.text.length > 0);
  const trips = [];
  let current = { remarks: [] };
  const pendingRemarks = [];
  const vehicleIdx = {};
  const normPlate = (v) => v.replace(/\s+/g, "").toUpperCase();
  let lastChatMin = null;
  const reconcile = (t) => {
    const anchor = current.chatAnchor ?? lastChatMin;
    return anchor == null ? t : reconcileTimeWithChat(t, anchor);
  };
  const flushIfComplete = () => {
    if (current.tripNo && current.time && typeof current.timeMin === "number") {
      const t = {
        tripNo: current.tripNo,
        driverName: current.driverName ?? "",
        vehicleNo: current.vehicleNo ?? "",
        materialSize: current.materialSize ?? "",
        destination: current.destination ?? "",
        time: current.time,
        timeMin: current.timeMin,
        remarks: [...pendingRemarks, ...current.remarks].filter(Boolean),
        chatAnchor: current.chatAnchor ?? null
      };
      trips.push(t);
      const k = normPlate(t.vehicleNo);
      if (k) {
        if (!vehicleIdx[k]) vehicleIdx[k] = [];
        vehicleIdx[k].push(trips.length - 1);
      }
      pendingRemarks.length = 0;
      current = { remarks: [] };
    }
  };
  const tryAttachRemarkToVehicle = (line) => {
    const plateRe = /[A-Z]{2}\s*\d{1,2}\s*[A-Z]{1,3}\s*\d{3,5}/gi;
    for (const m of line.matchAll(plateRe)) {
      const key = normPlate(m[0]);
      const arr = vehicleIdx[key];
      if (arr?.length) {
        const c = cleanRemark(line);
        if (c) trips[arr[arr.length - 1]].remarks.push(c);
        return true;
      }
    }
    const digitTokens = [...line.matchAll(/\d{3,5}/g)].map((m) => m[0]);
    for (const tok of digitTokens) {
      let bestIdx = -1;
      for (const key of Object.keys(vehicleIdx)) {
        if (key.endsWith(tok)) {
          const lastIdx = vehicleIdx[key][vehicleIdx[key].length - 1];
          if (lastIdx > bestIdx) bestIdx = lastIdx;
        }
      }
      if (bestIdx >= 0) {
        const c = cleanRemark(line);
        if (c) trips[bestIdx].remarks.push(c);
        return true;
      }
    }
    return false;
  };
  for (const raw of lines) {
    const line = raw.text.trim();
    if (!line) continue;
    if (raw.chatMin != null) lastChatMin = raw.chatMin;
    const tripMatch = line.match(/^Trip\s*[Nn]o\s*[:\-]?\s*(\d+)/i);
    if (tripMatch) {
      if (current.tripNo && !current.time) pendingRemarks.push(...current.remarks);
      current = { remarks: [], tripNo: tripMatch[1], chatAnchor: raw.chatMin ?? lastChatMin };
      continue;
    }
    const driverMatch = line.match(/^Driv(?:er|e)\s*[:\-]?\s*name\s*[:\-]?\s*(.+)$/i);
    if (driverMatch) {
      current.driverName = driverMatch[1].trim();
      continue;
    }
    const vehicleMatch = line.match(/^Vehicle\s*[:\-]?\s*No\s*[:\-]?\s*(.+)$/i);
    if (vehicleMatch) {
      current.vehicleNo = vehicleMatch[1].trim().replace(/\s+/g, "");
      continue;
    }
    const materialMatch = line.match(/^Material\s*[:\-]?\s*(.+)$/i);
    if (materialMatch) {
      current.materialSize = materialMatch[1].trim();
      continue;
    }
    const destMatch = line.match(/^Destination\s*[:\-]?\s*(.+)$/i);
    if (destMatch) {
      const destVal = destMatch[1].trim();
      const tOnly = parseClockTime(destVal);
      if (tOnly && current.tripNo) {
        const adj = reconcile(tOnly);
        current.time = adj.display;
        current.timeMin = adj.minutes;
        flushIfComplete();
        continue;
      }
      current.destination = destVal;
      continue;
    }
    const timeMatchFull = line.match(/^(\d{1,2}\s*[:.;`'’,]\s*\d{2}\s*[AaPp]\.?\s*[Mm]\.?)\s*$/);
    if (timeMatchFull && current.tripNo) {
      const t = parseClockTime(timeMatchFull[1]);
      if (t) {
        const adj = reconcile(t);
        current.time = adj.display;
        current.timeMin = adj.minutes;
        flushIfComplete();
      }
      continue;
    }
    const timeAnywhere = line.match(TIME_RE);
    if (timeAnywhere && current.tripNo && current.driverName && current.vehicleNo && !current.time) {
      const t = parseClockTime(timeAnywhere[1]);
      if (t) {
        const adj = reconcile(t);
        current.time = adj.display;
        current.timeMin = adj.minutes;
        flushIfComplete();
        continue;
      }
    }
    if (tryAttachRemarkToVehicle(line)) continue;
    const cleaned = cleanRemark(line);
    if (!cleaned) continue;
    if (current.tripNo) current.remarks.push(cleaned);
    else pendingRemarks.push(cleaned);
  }
  smartFixAmPm(trips);
  const rows = trips.map((t) => ({
    date: isoToDdMmYyyy(dateStr),
    shift: shiftFor(t.timeMin),
    time: t.time,
    tripNo: t.tripNo,
    vehicleNo: t.vehicleNo,
    materialSize: t.materialSize,
    destination: t.destination,
    remarks: t.remarks.join(" | "),
    nextTripTime: "",
    timeTakenMin: null,
    driverName: t.driverName
  }));
  recomputePerVehicle(rows);
  return rows;
}
function smartFixAmPm(trips) {
  if (trips.length < 2) return;
  const fmt = (mins) => {
    const h = Math.floor(mins / 60);
    const m = mins % 60;
    return `${String(h).padStart(2, "0")}:${String(m).padStart(2, "0")}`;
  };
  let prev = trips[0].timeMin;
  for (let i = 1; i < trips.length; i++) {
    const t = trips[i];
    if (t.timeMin < prev - 30) {
      const candidates = [t.timeMin + 720, t.timeMin - 720, t.timeMin + 1440];
      const valid = candidates.filter((c) => c >= prev && c < prev + 1440).sort((a, b) => a - b);
      if (valid.length > 0) {
        t.timeMin = valid[0];
        t.time = fmt(valid[0] % 1440);
      }
    }
    prev = t.timeMin;
  }
}
function recomputePerVehicle(rows) {
  const norm = (v) => v.replace(/\s+/g, "").toUpperCase();
  const buckets = {};
  rows.forEach((r, i) => {
    const key = norm(r.vehicleNo);
    if (!key) return;
    if (!buckets[key]) buckets[key] = [];
    buckets[key].push(i);
  });
  for (const r of rows) {
    r.nextTripTime = "";
    r.timeTakenMin = null;
  }
  for (const idxs of Object.values(buckets)) {
    for (let k = 0; k < idxs.length - 1; k++) {
      const cur = rows[idxs[k]];
      const nxt = rows[idxs[k + 1]];
      cur.nextTripTime = nxt.time;
      const a = timeStrToMin(cur.time);
      const b = timeStrToMin(nxt.time);
      if (a !== null && b !== null) {
        let diff = b - a;
        if (diff < 0) diff += 1440;
        cur.timeTakenMin = diff;
      }
    }
  }
}
function timeStrToMin(hhmm) {
  const m = hhmm.match(/^(\d{1,2}):(\d{2})/);
  return m ? parseInt(m[1], 10) * 60 + parseInt(m[2], 10) : null;
}
function toApiRow(row, isoDate) {
  return {
    entry_date: isoDate,
    date_display: row.date,
    shift: row.shift,
    time: row.time,
    trip_no: row.tripNo,
    vehicle_no: row.vehicleNo,
    material_size: row.materialSize,
    destination: row.destination,
    remarks: row.remarks,
    next_trip_time: row.nextTripTime,
    time_taken_min: row.timeTakenMin,
    driver_name: row.driverName
  };
}
export {
  parseDispatchChat,
  recomputePerVehicle,
  toApiRow
};
