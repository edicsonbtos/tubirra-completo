import { useState } from "react";
import { useNavigate } from "react-router";
import { useAuth } from "@/hooks/useAuth";
import { ShoppingCart, Beer, Settings, Loader2 } from "lucide-react";
import { cn } from "@/lib/utils";
import type { UserRole } from "@/hooks/useAuth";

const fieldClass =
  "w-full rounded-lg border border-slate-200 px-4 py-3 text-base outline-none transition-all focus:border-blue-500 focus:ring-2 focus:ring-blue-100";

function focusField(e: React.PointerEvent<HTMLInputElement>) {
  const input = e.currentTarget;
  if (document.activeElement !== input) {
    input.focus({ preventScroll: true });
  }
}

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
      className="flex min-h-dvh w-full items-center justify-center bg-[#0f172a] px-4 py-8"
      style={{
        backgroundImage:
          "radial-gradient(circle at 20% 50%, rgba(59,130,246,0.08) 0%, transparent 50%), radial-gradient(circle at 80% 20%, rgba(16,185,129,0.05) 0%, transparent 50%)",
      }}
    >
      <div className="w-full max-w-[400px]">
        {/* Login Card */}
        <div
          className={cn(
            "rounded-2xl bg-white p-6 shadow-2xl transition-all duration-400 sm:p-10",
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
              <label htmlFor="login-user" className="mb-1 block text-sm font-medium text-slate-700">
                Correo electronico
              </label>
              <input
                id="login-user"
                name="username"
                type="text"
                inputMode="email"
                autoComplete="username"
                autoCapitalize="none"
                autoCorrect="off"
                spellCheck={false}
                enterKeyHint="next"
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                onPointerDown={focusField}
                placeholder="admin@tubirra.ve"
                className={fieldClass}
              />
            </div>
            <div>
              <label htmlFor="login-password" className="mb-1 block text-sm font-medium text-slate-700">
                Contrasena
              </label>
              <input
                id="login-password"
                name="password"
                type="password"
                autoComplete="current-password"
                enterKeyHint="go"
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                onPointerDown={focusField}
                placeholder="••••••"
                className={fieldClass}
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
        </div>

        {/* Role Selector (shown after login) */}
        {step === "role" && loginData && (
          <div className="rounded-2xl bg-white p-6 shadow-2xl sm:p-8">
            <h2 className="mb-6 text-center text-xl font-bold text-[#0f172a]">
              Selecciona tu modo
            </h2>
            <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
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
