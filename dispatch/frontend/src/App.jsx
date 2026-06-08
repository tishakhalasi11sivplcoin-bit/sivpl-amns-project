import { Routes, Route, Navigate } from "react-router-dom";
import MainLayout from "./layouts/MainLayout";
import DispatchParser from "./pages/dispatch/DispatchParser";
import DispatchReports from "./pages/dispatch/DispatchReports";
function App() {
  return <Routes>
      <Route path="/" element={<MainLayout />}>
        <Route index element={<Navigate to="/dispatch" replace />} />
        <Route path="dispatch" element={<DispatchParser />} />
        <Route path="dispatch/reports" element={<DispatchReports />} />
        <Route path="*" element={<Navigate to="/dispatch" replace />} />
      </Route>
    </Routes>;
}
export {
  App as default
};
