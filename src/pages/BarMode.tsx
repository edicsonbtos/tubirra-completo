import { normalizeCode } from "@/lib/qr";
import { cameraErrorMessage, startQrCamera, stopQrCamera } from "@/lib/qr-scanner";
import { useState, useRef, useEffect } from "react";
import { useNavigate } from "react-router";
import { Html5Qrcode } from "html5-qrcode";
import { trpc } from "@/providers/trpc";
import { ScanLine, Minus, ArrowLeft } from "lucide-react";

export function BarMode() {
  const navigate = useNavigate();
  const [view, setView] = useState<"idle" | "scanning" | "result">("idle");
  const [session, setSession] = useState<any>(null);
  const [cameraError, setCameraError] = useState<string | null>(null);
  const qrRef = useRef<HTMLDivElement>(null);
  const scannerRef = useRef<Html5Qrcode | null>(null);
  const dispatchMut = trpc.sessions.dispatch.useMutation();

  const beep = () => {
    try { const c = new AudioContext(), o = c.createOscillator(), g = c.createGain(); o.connect(g); g.connect(c.destination); o.frequency.value = 880; g.gain.value = 0.1; o.start(); o.stop(c.currentTime + 0.1); } catch {}
  };

  const [manual, setManual] = useState("");
  const lookup = async (text: string) => {
    try {
      const res = await fetch("/api/trpc/scan.validate?input=" + encodeURIComponent(JSON.stringify({ json: { sessionId: normalizeCode(text), deviceType: "bar" } })), {
        headers: { Authorization: "Bearer " + (localStorage.getItem("tubirra_token") || "") },
      });
      const json = await res.json();
      const data = json.result?.data?.json;
      if (!data?.valid) { setSession(null); setView("result"); return; }
      setSession(data);
      setView("result");
      if (data.remainingBirras <= 0) setTimeout(reset, 3000);
    } catch { setSession(null); setView("result"); }
  };

  const reset = () => {
    setView("idle");
    setSession(null);
    setCameraError(null);
  };

  useEffect(() => {
    if (view !== "scanning" || !qrRef.current?.id) return;

    let cancelled = false;
    const scanner = new Html5Qrcode(qrRef.current.id);
    scannerRef.current = scanner;

    const started = startQrCamera(scanner, async (text) => {
      if (cancelled) return;
      cancelled = true;
      await stopQrCamera(scanner);
      scannerRef.current = null;
      try {
        const res = await fetch(`/api/trpc/scan.validate?input=${encodeURIComponent(JSON.stringify({ json: { sessionId: normalizeCode(text), deviceType: "bar" } }))}`, {
          headers: { Authorization: `Bearer ${localStorage.getItem("tubirra_token") || ""}` },
        });
        const json = await res.json();
        const data = json.result?.data?.json;
        if (!data?.valid) { setSession(null); setView("result"); return; }
        setSession(data);
        setView("result");
        if (data.remainingBirras <= 0) setTimeout(reset, 3000);
      } catch { setSession(null); setView("result"); }
    }).catch((err) => {
      if (!cancelled) setCameraError(cameraErrorMessage(err));
    });

    return () => {
      cancelled = true;
      void started.finally(() => stopQrCamera(scanner));
      scannerRef.current = null;
    };
  }, [view]);

  const handleDispatch = async (qty: number) => {
    if (!session || session.remainingBirras < qty) return;
    const res = await dispatchMut.mutateAsync({ sessionId: session.sessionId, quantity: qty });
    setSession((p: any) => ({ ...p, remainingBirras: res.newRemaining }));
    beep();
    setTimeout(reset, 4000);
  };

  if (view === "idle") return (
    <div className="flex min-h-dvh w-full flex-col items-center justify-center bg-[#0f172a] px-4 py-8 text-white">
      <button onClick={() => setView("scanning")} className="flex w-full max-w-sm flex-col items-center gap-4 rounded-3xl bg-blue-600 px-8 py-10 text-2xl font-bold shadow-lg hover:scale-105 active:scale-95 sm:px-16 sm:py-12">
        <ScanLine className="h-12 w-12" />ESCANEAR QR
      </button>
      <form className="mt-8 flex w-full max-w-sm flex-col gap-2 sm:flex-row" onSubmit={(e) => { e.preventDefault(); if (manual.trim()) lookup(manual); }}>
        <input value={manual} onChange={(e) => setManual(e.target.value)} placeholder="Código, ej. BIR-0001" className="w-full min-w-0 rounded-lg border border-slate-600 bg-slate-800 px-4 py-3 font-mono uppercase text-white" />
        <button type="submit" className="rounded-lg bg-slate-700 px-5 py-3 font-semibold">Buscar</button>
      </form>
      <button onClick={() => navigate("/mode")} className="mt-8 flex items-center gap-2 text-sm text-slate-400 hover:text-white"><ArrowLeft className="h-4 w-4" />Volver</button>
    </div>
  );

  if (view === "scanning") return (
    <div className="flex min-h-dvh w-full flex-col items-center justify-center bg-[#0f172a] px-4 py-6 text-white">
      {cameraError && (
        <div className="mb-4 w-full max-w-md rounded-xl bg-red-500/20 px-4 py-3 text-center text-sm font-medium text-red-100">
          {cameraError}
        </div>
      )}
      <div id="bar-qr-reader" ref={qrRef} className="w-full max-w-md overflow-hidden rounded-xl bg-black" />
      <button onClick={reset} className="mt-6 w-full max-w-md rounded-lg bg-slate-700 px-6 py-3 text-sm font-medium">Cancelar</button>
    </div>
  );

  const ok = session && session.remainingBirras > 0;
  return (
    <div className={`flex min-h-dvh w-full flex-col items-center justify-center px-4 py-8 text-white transition-colors ${ok ? "bg-[#10b981]" : "bg-[#ef4444]"}`}>
      {ok ? <>
        <p className="text-xl opacity-90">{session.customerName || "Cliente"}</p>
        <p className="text-7xl font-bold">{session.remainingBirras}</p>
        <p className="mb-6 text-lg opacity-90">birras disponibles</p>
        <div className="flex flex-wrap justify-center gap-3 sm:gap-4">
          {[1,2,6].map(q => (
            <button key={q} onClick={() => handleDispatch(q)} disabled={dispatchMut.isPending || session.remainingBirras < q} className="flex items-center gap-2 rounded-2xl bg-white/20 px-6 py-5 text-2xl font-bold backdrop-blur-sm hover:bg-white/30 disabled:opacity-50 sm:px-8 sm:py-6">
              <Minus className="h-6 w-6" />{q}
            </button>
          ))}
        </div>
        <button onClick={reset} className="mt-8 text-sm opacity-80 hover:opacity-100">Escanear otro</button>
      </> : <>
        <p className="text-center text-4xl font-bold">{session ? "SALDO AGOTADO" : "QR NO VÁLIDO"}</p>
        <button onClick={reset} className="mt-8 rounded-lg bg-white/20 px-6 py-3 text-sm font-medium backdrop-blur-sm">Escanear otro</button>
      </>}
    </div>
  );
}
