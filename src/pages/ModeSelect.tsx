import { useEffect } from "react";
import { useNavigate } from "react-router";
import { useAuth } from "@/hooks/useAuth";
import { ShoppingCart, Beer, Settings } from "lucide-react";

export function ModeSelect() {
  const { user, isAdmin } = useAuth();
  const navigate = useNavigate();
  useEffect(() => {
    if (!user) return;
    if (!isAdmin) navigate(user.role === "bartender" ? "/bar" : "/cashier", { replace: true });
  }, [user, isAdmin, navigate]);
  if (!isAdmin) return null;
  return (
    <div className="flex h-screen w-screen items-center justify-center bg-[#0f172a] text-white">
      <div className="grid grid-cols-3 gap-4">
        <button onClick={() => navigate("/cashier")} className="flex flex-col items-center gap-2 rounded-2xl border-2 border-slate-700 bg-slate-800/50 p-6 hover:border-blue-500"><ShoppingCart className="h-10 w-10 text-blue-500" /><span className="text-sm font-semibold">Cajera</span></button>
        <button onClick={() => navigate("/bar")} className="flex flex-col items-center gap-2 rounded-2xl border-2 border-slate-700 bg-slate-800/50 p-6 hover:border-green-500"><Beer className="h-10 w-10 text-green-500" /><span className="text-sm font-semibold">Barra</span></button>
        <button onClick={() => navigate("/admin")} className="flex flex-col items-center gap-2 rounded-2xl border-2 border-slate-700 bg-slate-800/50 p-6 hover:border-purple-500"><Settings className="h-10 w-10 text-purple-500" /><span className="text-sm font-semibold">Admin</span></button>
      </div>
    </div>
  );
}
