import { Outlet, useLocation, useNavigate } from "react-router";
import { useAuth, type UserRole } from "@/hooks/useAuth";
import {
  LayoutDashboard,
  DollarSign,
  Users,
  Radio,
  QrCode,
  FileText,
  ShoppingCart,
  Beer,
  LogOut,
  ChevronRight,
  Settings,
} from "lucide-react";
import { cn } from "@/lib/utils";
import { Toaster } from "@/components/ui/sonner";
import { toast } from "sonner";

const adminNavItems = [
  { path: "/admin", icon: LayoutDashboard, label: "Dashboard" },
  { path: "/admin/prices", icon: DollarSign, label: "Precios" },
  { path: "/admin/users", icon: Users, label: "Usuarios" },
  { path: "/admin/sessions", icon: Radio, label: "Sesiones Activas" },
  { path: "/admin/test-qr", icon: QrCode, label: "QR de Prueba" },
  { path: "/admin/reports", icon: FileText, label: "Reportes" },
];

const cashierNavItems = [
  { path: "/cashier", icon: LayoutDashboard, label: "Dashboard" },
  { path: "/cashier/new-sale", icon: ShoppingCart, label: "Nueva Venta" },
];

export function Layout() {
  const { user, logout, isAdmin } = useAuth();
  const location = useLocation();
  const navigate = useNavigate();

  if (!user) return null;

  // Bar mode: no sidebar, no layout
  if (location.pathname === "/bar") {
    return (
      <>
        <Outlet />
        <Toaster position="top-right" />
      </>
    );
  }

  const navItems = isAdmin ? adminNavItems : cashierNavItems;

  const handleNavigate = (path: string) => {
    navigate(path);
  };

  const handleSwitchMode = (mode: UserRole) => {
    switch (mode) {
      case "cashier":
        navigate("/cashier");
        break;
      case "bartender":
        navigate("/bar");
        break;
      case "super_admin":
        navigate("/admin");
        break;
    }
  };

  return (
    <div className="flex h-screen w-screen bg-slate-50">
      {/* Sidebar */}
      <aside className="flex h-full w-[260px] flex-col bg-[#0f172a]">
        {/* Logo */}
        <div className="flex items-center gap-3 px-6 py-5">
          <img
            src="/beer-logo.png"
            alt="Tu Birra"
            className="h-10 w-10"
          />
          <span className="text-xl font-bold text-white">Tu Birra</span>
        </div>

        {/* User info */}
        <div className="mx-4 mb-4 rounded-lg bg-white/5 px-4 py-3">
          <p className="text-sm font-semibold text-white">{user.name}</p>
          <p className="text-xs text-slate-400">{user.email}</p>
          <span className="mt-1 inline-block rounded-full bg-blue-500/20 px-2 py-0.5 text-xs font-medium text-blue-400">
            {user.role === "super_admin"
              ? "Administrador"
              : user.role === "cashier"
                ? "Cajera"
                : "Bartender"}
          </span>
        </div>

        {/* Navigation */}
        <nav className="flex-1 space-y-1 px-3">
          {navItems.map((item) => {
            const isActive = location.pathname === item.path;
            return (
              <button
                key={item.path}
                onClick={() => handleNavigate(item.path)}
                className={cn(
                  "flex w-full items-center gap-3 rounded-lg px-4 py-3 text-sm font-medium transition-all duration-150",
                  isActive
                    ? "bg-blue-500 text-white"
                    : "text-slate-400 hover:bg-white/5 hover:text-white"
                )}
              >
                <item.icon className="h-5 w-5" strokeWidth={1.5} />
                {item.label}
                {isActive && <ChevronRight className="ml-auto h-4 w-4" />}
              </button>
            );
          })}
        </nav>

        {/* Mode Switcher */}
        {isAdmin && (
          <div className="mx-3 mb-3 rounded-lg bg-white/5 p-3">
            <p className="mb-2 text-xs font-medium uppercase tracking-wider text-slate-500">
              Cambiar Modo
            </p>
            <div className="flex gap-2">
              <button
                onClick={() => handleSwitchMode("cashier")}
                className={cn(
                  "flex flex-1 flex-col items-center gap-1 rounded-lg p-2 transition-all",
                  location.pathname.startsWith("/cashier")
                    ? "bg-blue-500 text-white"
                    : "text-slate-400 hover:bg-white/5 hover:text-white"
                )}
              >
                <ShoppingCart className="h-4 w-4" />
                <span className="text-xs">Caja</span>
              </button>
              <button
                onClick={() => handleSwitchMode("bartender")}
                className={cn(
                  "flex flex-1 flex-col items-center gap-1 rounded-lg p-2 transition-all",
                  location.pathname === "/bar"
                    ? "bg-blue-500 text-white"
                    : "text-slate-400 hover:bg-white/5 hover:text-white"
                )}
              >
                <Beer className="h-4 w-4" />
                <span className="text-xs">Barra</span>
              </button>
              <button
                onClick={() => handleSwitchMode("super_admin")}
                className={cn(
                  "flex flex-1 flex-col items-center gap-1 rounded-lg p-2 transition-all",
                  location.pathname.startsWith("/admin")
                    ? "bg-blue-500 text-white"
                    : "text-slate-400 hover:bg-white/5 hover:text-white"
                )}
              >
                <Settings className="h-4 w-4" />
                <span className="text-xs">Admin</span>
              </button>
            </div>
          </div>
        )}

        {/* Logout */}
        <div className="border-t border-white/10 p-3">
          <button
            onClick={() => {
              logout();
              toast.success("Sesion cerrada");
            }}
            className="flex w-full items-center gap-3 rounded-lg px-4 py-3 text-sm font-medium text-slate-400 transition-all hover:bg-white/5 hover:text-white"
          >
            <LogOut className="h-5 w-5" strokeWidth={1.5} />
            Cerrar Sesion
          </button>
        </div>
      </aside>

      {/* Main Content */}
      <main className="flex-1 overflow-y-auto p-6">
        <Outlet />
      </main>

      <Toaster position="top-right" />
    </div>
  );
}
