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
  Menu,
  X,
} from "lucide-react";
import { cn } from "@/lib/utils";
import { Toaster } from "@/components/ui/sonner";
import { toast } from "sonner";
import { useState } from "react";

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
  { path: "/cashier/charge", icon: ShoppingCart, label: "Cargar QR" },
];

export function Layout() {
  const { user, logout, isAdmin } = useAuth();
  const location = useLocation();
  const navigate = useNavigate();
  const [menuOpen, setMenuOpen] = useState(false);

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
    setMenuOpen(false);
  };

  const handleSwitchMode = (mode: UserRole) => {
    setMenuOpen(false);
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

  const sidebar = (
    <>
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
        <p className="truncate text-xs text-slate-400">{user.email}</p>
        <span className="mt-1 inline-block rounded-full bg-blue-500/20 px-2 py-0.5 text-xs font-medium text-blue-400">
          {user.role === "super_admin"
            ? "Administrador"
            : user.role === "cashier"
              ? "Cajera"
              : "Bartender"}
        </span>
      </div>

      {/* Navigation */}
      <nav className="flex-1 space-y-1 overflow-y-auto px-3">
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
    </>
  );

  return (
    <div className="flex min-h-dvh w-full flex-col bg-slate-50 md:h-screen md:flex-row">
      {/* Mobile header */}
      <header className="sticky top-0 z-30 flex items-center justify-between bg-[#0f172a] px-4 py-3 md:hidden">
        <div className="flex items-center gap-2">
          <img src="/beer-logo.png" alt="Tu Birra" className="h-8 w-8" />
          <span className="text-lg font-bold text-white">Tu Birra</span>
        </div>
        <button
          type="button"
          onClick={() => setMenuOpen(true)}
          className="rounded-lg p-2 text-white hover:bg-white/10"
          aria-label="Abrir menú"
        >
          <Menu className="h-6 w-6" />
        </button>
      </header>

      {/* Mobile drawer */}
      {menuOpen && (
        <div className="fixed inset-0 z-40 md:hidden">
          <button
            type="button"
            className="absolute inset-0 bg-black/50"
            aria-label="Cerrar menú"
            onClick={() => setMenuOpen(false)}
          />
          <aside className="relative flex h-full w-[min(280px,86vw)] flex-col bg-[#0f172a] shadow-xl">
            <button
              type="button"
              onClick={() => setMenuOpen(false)}
              className="absolute right-3 top-3 rounded-lg p-2 text-slate-300 hover:bg-white/10 hover:text-white"
              aria-label="Cerrar menú"
            >
              <X className="h-5 w-5" />
            </button>
            {sidebar}
          </aside>
        </div>
      )}

      {/* Desktop sidebar */}
      <aside className="hidden h-full w-[260px] shrink-0 flex-col bg-[#0f172a] md:flex">
        {sidebar}
      </aside>

      {/* Main Content */}
      <main className="min-w-0 flex-1 overflow-y-auto p-4 md:p-6">
        <Outlet />
      </main>

      <Toaster position="bottom-center" />
    </div>
  );
}
