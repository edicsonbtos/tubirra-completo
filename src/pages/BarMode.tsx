import { useState, useRef, useEffect } from "react";
import { useNavigate } from "react-router";
import { Html5Qrcode } from "html5-qrcode";
import { trpc } from "@/providers/trpc";
import { useAuth } from "@/hooks/useAuth";
import { ScanLine, Minus, ArrowLeft, ShoppingCart, Settings } from "lucide-react";
import { cn } from "@/lib/utils";
import { toast } from "sonner";

export function BarMode() {
  const navigate = useNavigate();
  const { isAdmin } = useAuth();
  const [view, setView] = useState<"idle" | "scanning" | "result">("idle");
  type ScanSession = {
  sessionId: string;
  customerName?: string | null;
  remainingBirras: number;
  totalBirras: number;
};
  const [session, setSession] = useState<ScanSession | null>(null);
  const qrRef = useRef<HTMLDivElement>(null);
  const scannerRef = useRef<Html5Qrcode | null>(null);
  const dispatchMut = trpc.sessions.dispatch.useMutation({
    onError: (err) => {
      toast.error(err.message);
    },
  });

  const beep = () => {
    try {
      const c = new AudioContext(),
        o = c.createOscillator(),
        g = c.createGain();
      o.connect(g);
      g.connect(c.destination);
      o.frequency.value = 880;
      g.gain.value = 0.1;
      o.start();
      o.stop(c.currentTime + 0.1);
    } catch {
      /* audio not available */
    }
  };

  const reset = () => {
    setView("idle");
    setSession(null);
  };

  useEffect(() => {
    if (view !== "scanning" || !qrRef.current) return;

    const scanner = new Html5Qrcode(qrRef.current!.id);
    scannerRef.current = scanner;

    scanner.start(
      { facingMode: "environment" },
      { fps: 10, qrbox: { width: 280, height: 280 } },
      async (text) => {
        await scanner.stop();
        scannerRef.current = null;
        // The backend normalizes the raw payload (id or /s/<id> URL).
        try {
          const res = await fetch(
            `/api/trpc/scan.validate?input=${encodeURIComponent(
              JSON.stringify({ json: { sessionId: text.trim(), deviceType: "bar" } })
            )}`,
            // Same-origin fetch: the httpOnly session cookie is sent
            // automatically, so no Authorization header or localStorage token.
            { credentials: "include" }
          );
          const json = await res.json();
          const data = json.result?.data?.json;
          if (!data?.valid) {
            setSession(null);
            setView("result");
            return;
          }
          setSession(data);
          setView("result");
          if (data.remainingBirras <= 0) setTimeout(reset, 3000);
        } catch {
          setSession(null);
          setView("result");
        }
      },
      () => {}
    ).catch(() => {});

    return () => {
      scanner.stop().catch(() => {});
      scannerRef.current = null;
    };
  }, [view]);

  const handleDispatch = async (qty: number) => {
    if (!session || session.remainingBirras < qty) return;
    const res = await dispatchMut.mutateAsync({
      sessionId: session.sessionId,
      quantity: qty,
    });
    setSession((p) => (p ? { ...p, remainingBirras: res.newRemaining ?? p.remainingBirras } : p));
    beep();
    setTimeout(reset, 4000);
  };

  // Floating mode switcher so an admin can move between Cajera / Barra / Admin.
  const modeSwitcher = isAdmin ? (
    <div className="fixed bottom-5 right-5 z-50 flex gap-2 rounded-2xl border border-slate-700 bg-slate-900/90 p-2 shadow-xl backdrop-blur">
      <button
        onClick={() => navigate("/cashier")}
        className={cn(
          "flex flex-col items-center gap-1 rounded-xl px-4 py-2 text-xs font-medium",
          "text-slate-300 hover:bg-white/10"
        )}
      >
        <ShoppingCart className="h-4 w-4" />
        Caja
      </button>
      <button
        onClick={() => navigate("/admin")}
        className={cn(
          "flex flex-col items-center gap-1 rounded-xl px-4 py-2 text-xs font-medium",
          "text-slate-300 hover:bg-white/10"
        )}
      >
        <Settings className="h-4 w-4" />
        Admin
      </button>
    </div>
  ) : null;

  if (view === "idle")
    return (
      <div className="flex h-screen w-screen flex-col items-center justify-center bg-[#0f172a] text-white">
        <button
          onClick={() => setView("scanning")}
          className="flex flex-col items-center gap-4 rounded-3xl bg-blue-600 px-16 py-12 text-2xl font-bold shadow-lg hover:scale-105 active:scale-95"
        >
          <ScanLine className="h-12 w-12" />
          ESCANEAR QR
        </button>
        <button
          onClick={() => navigate("/mode")}
          className="mt-8 flex items-center gap-2 text-sm text-slate-400 hover:text-white"
        >
          <ArrowLeft className="h-4 w-4" />
          Volver
        </button>
        {modeSwitcher}
      </div>
    );

  if (view === "scanning")
    return (
      <div className="flex h-screen w-screen flex-col items-center justify-center bg-[#0f172a] text-white">
        <div ref={qrRef} id="bar-scanner" className="w-full max-w-md overflow-hidden rounded-xl" />
        <button
          onClick={reset}
          className="mt-6 rounded-lg bg-slate-700 px-6 py-3 text-sm font-medium"
        >
          Cancelar
        </button>
      </div>
    );

  const ok = session && session.remainingBirras > 0;
  return (
    <div
      className={`flex h-screen w-screen flex-col items-center justify-center text-white transition-colors ${
        ok ? "bg-[#10b981]" : "bg-[#ef4444]"
      }`}
    >
      {ok ? (
        <>
          <p className="text-xl opacity-90">{session.customerName || "Cliente"}</p>
          <p className="text-7xl font-bold">{session.remainingBirras}</p>
          <p className="mb-6 text-lg opacity-90">birras disponibles</p>
          <div className="flex gap-4">
            {[1, 2, 6].map((q) => (
              <button
                key={q}
                onClick={() => handleDispatch(q)}
                disabled={
                  dispatchMut.isPending || session.remainingBirras < q
                }
                className="flex items-center gap-2 rounded-2xl bg-white/20 px-8 py-6 text-2xl font-bold backdrop-blur-sm hover:bg-white/30 disabled:opacity-50"
              >
                <Minus className="h-6 w-6" />
                {q}
              </button>
            ))}
          </div>
          <button
            onClick={reset}
            className="mt-8 text-sm opacity-80 hover:opacity-100"
          >
            Escanear otro
          </button>
        </>
      ) : (
        <>
          <p className="text-4xl font-bold">
            {session ? "SALDO AGOTADO" : "QR NO VÁLIDO"}
          </p>
          <button
            onClick={reset}
            className="mt-8 rounded-lg bg-white/20 px-6 py-3 text-sm font-medium backdrop-blur-sm"
          >
            Escanear otro
          </button>
        </>
      )}
      {modeSwitcher}
    </div>
  );
}
