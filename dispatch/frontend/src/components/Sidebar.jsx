import { NavLink } from "react-router-dom";
const NAV = [
  { to: "/dispatch", label: "Dispatch Parser", icon: "\u{1F4E6}", end: true },
  { to: "/dispatch/reports", label: "Dispatch Reports", icon: "\u{1F4CA}" }
];
function Sidebar() {
  return <aside className="w-64 shrink-0 bg-slate-900 text-slate-100 flex flex-col">
      <div className="px-5 py-5 border-b border-slate-800">
        <h1 className="text-lg font-bold leading-tight">SIVPL-AMNS</h1>
        <p className="text-xs text-slate-400">Dispatch Tracker</p>
      </div>
      <nav className="flex-1 py-3 space-y-1">
        {NAV.map((n) => <NavLink
    key={n.to}
    to={n.to}
    end={n.end}
    className={({ isActive }) => `flex items-center gap-3 px-5 py-2.5 text-sm transition-colors ${isActive ? "bg-indigo-600 text-white" : "text-slate-300 hover:bg-slate-800 hover:text-white"}`}
  >
            <span>{n.icon}</span>
            <span>{n.label}</span>
          </NavLink>)}
      </nav>
      <div className="px-5 py-3 text-xs text-slate-500 border-t border-slate-800">
        v1.0 • MySQL MVC
      </div>
    </aside>;
}
export {
  Sidebar as default
};
