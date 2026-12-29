import { useState } from "react";
import { useNavigate } from "react-router";
import { useAuth } from "@/hooks/useAuth";
import { Loader2 } from "lucide-react";

export default function Login() {
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");

  const { login, loginLoading } = useAuth();
  const navigate = useNavigate();

  const handleLogin = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!email || !password) return;

    // The hook invalidates the session after login; the httpOnly cookie is
    // already set server-side. Navigate to the role selector.
    login({ email, password }, {
      onSuccess: () => {
        navigate("/mode");
      },
    });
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
        <div className="rounded-2xl bg-white p-10 shadow-2xl transition-all duration-400">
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
                placeholder="tu correo"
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

        </div>
      </div>
    </div>
  );
}
