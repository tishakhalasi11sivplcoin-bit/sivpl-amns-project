import { Outlet } from "react-router-dom";

function MainLayout() {
  return (
    <div className="min-h-screen bg-orange-50/40">
      <div className="max-w-7xl mx-auto px-6 md:px-8 py-5">
        <a
          href="#"
          onClick={(e) => window.__backToDashboard && window.__backToDashboard(e)}
           className="inline-flex items-center gap-1.5 text-sm text-orange-600 hover:text-orange-700 mb-4"
        >
          <span>←</span> Back to Dashboard
        </a>
        <Outlet />
      </div>
    </div>
  );
}

export { MainLayout as default };
