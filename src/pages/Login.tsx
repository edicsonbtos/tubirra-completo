import { useState } from "react";
import { useNavigate } from "react-router";
import { useAuth } from "@/hooks/useAuth";
import { ShoppingCart, Beer, Settings, Loader2 } from "lucide-react";
import { cn } from "@/lib/utils";
import type { UserRole } from "@/hooks/useAuth";

export default function Login() {
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [step] = useState<"login" | "role">("login");
  const [loginData, setLoginData] = useState<{
    token: string;
    user: { id: number; name: string; email: string; role: UserRole };
  } | null>(null);

  const { login, loginLoading } = useAuth();
  const navigate = useNavigate();

  const handleLogin = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!email || !password) return;

    login(
      { email, password },
      {
        onSuccess: (data) => {
          setLoginData(data);
          setTimeout(() => {
            navigate("/mode");
          }, 300);
        },
      }
    );
  };

  const handleRoleSelect = (role: UserRole) => {
    if (!loginData) return;
    switch (role) {
      case "super_admin":
        navigate("/admin");
        break;
      case "cashier":
        navigate("/cashier");
        break;
      case "bartender":
        navigate("/bar");
        break;
    }
  };

  return (
    <div
      className="flex h-screen w-screen items-center justify-center bg-[#0f172a]"
      style={{
        backgroundImage:
          "radial-gradient(circle at 20% 50%, rgba(59,130,246,0.08) 0%, transparent 50%), radial-gradient(circle at 80% 20%, rgba(16,185,129,0.05) 0%, transparent 50%)",
      }}
    >
      <div className="w-full max-w-[400px]">
        {/* Login Card */}
        <div
          className={cn(
            "rounded-2xl bg-white p-10 shadow-2xl transition-all duration-400",
            step === "role" && "opacity-0 scale-95 pointer-events-none hidden"
          )}
        >
          {/* Logo */}
          <div className="mb-6 flex flex-col items-center">
            <img
              src="/beer-logo.png"
              alt="Tu Birra"
              className="mb-3 h-16 w-16"
            />
            <h1 className="text-2xl font-bold text-[#0f172a]">Tu Birra</h1>
            <p className="mt-1 text-sm text-slate-500">
              Control digital de birras
            </p>
          </div>

          <form onSubmit={handleLogin} className="space-y-4">
            <div>
              <label className="mb-1 block text-sm font-medium text-slate-700">
                Correo electronico
              </label>
              <input
                type="email"
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                placeholder="admin@tubirra.ve"
                className="w-full rounded-lg border border-slate-200 px-4 py-3 text-sm outline-none transition-all focus:border-blue-500 focus:ring-2 focus:ring-blue-100"
              />
            </div>
            <div>
              <label className="mb-1 block text-sm font-medium text-slate-700">
                Contrasena
              </label>
              <input
                type="password"
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                placeholder="••••••"
                className="w-full rounded-lg border border-slate-200 px-4 py-3 text-sm outline-none transition-all focus:border-blue-500 focus:ring-2 focus:ring-blue-100"
              />
            </div>

            <button
              type="submit"
              disabled={loginLoading}
              className="flex w-full items-center justify-center gap-2 rounded-lg bg-blue-600 px-4 py-3.5 text-sm font-semibold text-white transition-all hover:bg-blue-700 disabled:opacity-60"
            >
              {loginLoading ? (
                <Loader2 className="h-4 w-4 animate-spin" />
              ) : (
                "Iniciar sesion"
              )}
            </button>
          </form>

          {/* Quick login hints */}
          <div className="mt-4 rounded-lg bg-slate-50 p-3">
            <p className="mb-1 text-xs font-medium text-slate-500">
              Credenciales de prueba:
            </p>
            <div className="space-y-0.5 text-xs text-slate-400">
              <p>Admin: admin@tubirra.ve / admin123</p>
              <p>Cajera: cajera@tubirra.ve / cajera123</p>
              <p>Barra: barra@tubirra.ve / barra123</p>
            </div>
          </div>
        </div>

        {/* Role Selector (shown after login) */}
        {step === "role" && loginData && (
          <div className="rounded-2xl bg-white p-8 shadow-2xl">
            <h2 className="mb-6 text-center text-xl font-bold text-[#0f172a]">
              Selecciona tu modo
            </h2>
            <div className="grid grid-cols-3 gap-3">
              <button
                onClick={() => handleRoleSelect("cashier")}
                className="flex flex-col items-center gap-2 rounded-xl border-2 border-slate-100 p-4 transition-all hover:border-blue-500 hover:bg-blue-50"
              >
                <ShoppingCart className="h-8 w-8 text-blue-500" />
                <span className="text-sm font-medium">Cajera</span>
              </button>
              <button
                onClick={() => handleRoleSelect("bartender")}
                className="flex flex-col items-center gap-2 rounded-xl border-2 border-slate-100 p-4 transition-all hover:border-green-500 hover:bg-green-50"
              >
                <Beer className="h-8 w-8 text-green-500" />
                <span className="text-sm font-medium">Barra</span>
              </button>
              <button
                onClick={() => handleRoleSelect("super_admin")}
                className="flex flex-col items-center gap-2 rounded-xl border-2 border-slate-100 p-4 transition-all hover:border-purple-500 hover:bg-purple-50"
              >
                <Settings className="h-8 w-8 text-purple-500" />
                <span className="text-sm font-medium">Admin</span>
              </button>
            </div>
          </div>
        )}
      </div>
    </div>
  );
}
