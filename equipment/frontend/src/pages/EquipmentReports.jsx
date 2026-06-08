import { useState } from "react";
import OperatorDieselReport from "@/pages/OperatorDieselReport";
import DriverBreakdownReport from "@/pages/DriverBreakdownReport";
const NAV = [
  {
    key: "operator",
    label: "Operator Diesel",
    sub: "hours \xB7 running % \xB7 KMPL per operator",
    emoji: "\u26FD",
    accent: "indigo"
  },
  {
    key: "breakdown",
    label: "Driver Breakdown",
    sub: "breakdown contribution \xB7 weighted by hours",
    emoji: "\u{1F527}",
    accent: "rose"
  }
];
function ReportNav({
  active,
  onPick
}) {
  return <aside className="bg-white rounded-lg border border-slate-200 p-3 self-start sticky top-4 w-full lg:w-[260px] shrink-0">
      <div className="text-[11px] font-semibold tracking-wider text-slate-500 uppercase px-2 mb-2">
        Reports
      </div>
      <ul className="space-y-1">
        {NAV.map((it) => {
    const isActive = it.key === active;
    const activeBg = it.accent === "indigo" ? "bg-indigo-50 text-indigo-700" : "bg-rose-50 text-rose-700";
    const activeSub = it.accent === "indigo" ? "text-indigo-500" : "text-rose-500";
    return <li key={it.key}>
              <button
      type="button"
      onClick={() => onPick(it.key)}
      className={`w-full text-left px-3 py-2 rounded-md transition flex items-start gap-2 ${isActive ? activeBg : "hover:bg-slate-50 text-slate-700"}`}
      data-testid={`nav-${it.key}`}
    >
                <span className="text-base leading-none mt-0.5">{it.emoji}</span>
                <div className="flex-1 min-w-0">
                  <div className="text-sm font-semibold">{it.label}</div>
                  <div
      className={`text-xs ${isActive ? activeSub : "text-slate-500"}`}
    >
                    {it.sub}
                  </div>
                </div>
              </button>
            </li>;
  })}
      </ul>
    </aside>;
}
export default function EquipmentReports() {
  const [view, setView] = useState("operator");
  return <div className="min-h-screen bg-slate-50 text-slate-900 p-4 sm:p-6">
      <div className="mx-auto max-w-7xl space-y-4">
        <div className="flex items-center justify-between gap-3 flex-wrap">
          <div>
            <a
              href="/"
              className="text-sm text-indigo-600 hover:underline"
              data-testid="link-back-equipment"
            >
              ← Back to Equipment Log
            </a>
            <h1 className="mt-1 text-2xl sm:text-3xl font-bold text-slate-900">
              Equipment Log — Reports
            </h1>
            <p className="text-sm text-slate-500">
              Operator diesel usage and driver breakdown contribution.
            </p>
          </div>
        </div>

        <div className="flex flex-col lg:flex-row gap-4">
          <ReportNav active={view} onPick={setView} />
          <div className="flex-1 min-w-0">
            {view === "operator" ? <OperatorDieselReport /> : <DriverBreakdownReport />}
          </div>
        </div>
      </div>
    </div>;
}
