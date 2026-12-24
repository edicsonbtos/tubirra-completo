import { Routes, Route, Navigate } from "react-router";
import Login from "./pages/Login";
import NotFound from "./pages/NotFound";
import { ModeSelect } from "./pages/ModeSelect";
import { CashierDashboard } from "./pages/CashierDashboard";
import { NewSale } from "./pages/NewSale";
import { ChargeQR } from "./pages/ChargeQR";
import { BarMode } from "./pages/BarMode";
import { AdminDashboard } from "./pages/AdminDashboard";
import { Prices } from "./pages/Prices";
import { UsersPage } from "./pages/UsersPage";
import { SessionsActive } from "./pages/SessionsActive";
import { TestQR } from "./pages/TestQR";
import { Reports } from "./pages/Reports";
import { ProtectedRoute, RoleProtectedRoute } from "./components/ProtectedRoute";
import { Layout } from "./components/Layout";

export default function App() {
  return (
    <Routes>
      <Route path="/login" element={<Login />} />
      <Route element={<ProtectedRoute />}>
        <Route path="/mode" element={<ModeSelect />} />
        <Route element={<RoleProtectedRoute allowedRoles={["cashier", "super_admin"]} />}>
          <Route element={<Layout />}>
            <Route path="/cashier" element={<CashierDashboard />} />
            <Route path="/cashier/new-sale" element={<NewSale />} />
            <Route path="/cashier/charge" element={<ChargeQR />} />
          </Route>
        </Route>
        <Route element={<RoleProtectedRoute allowedRoles={["bartender", "super_admin"]} />}>
          <Route path="/bar" element={<BarMode />} />
        </Route>
        <Route element={<RoleProtectedRoute allowedRoles={["super_admin"]} />}>
          <Route element={<Layout />}>
            <Route path="/admin" element={<AdminDashboard />} />
            <Route path="/admin/prices" element={<Prices />} />
            <Route path="/admin/users" element={<UsersPage />} />
            <Route path="/admin/sessions" element={<SessionsActive />} />
            <Route path="/admin/test-qr" element={<TestQR />} />
            <Route path="/admin/reports" element={<Reports />} />
          </Route>
        </Route>
      </Route>
      <Route path="/" element={<Navigate to="/login" replace />} />
      <Route path="*" element={<NotFound />} />
    </Routes>
  );
}
