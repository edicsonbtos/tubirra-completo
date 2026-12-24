
import { useEffect, useRef, useState } from "react";
import { useNavigate } from "react-router";
import { Html5Qrcode } from "html5-qrcode";
import { trpc } from "@/providers/trpc";
import { normalizeCode } from "@/lib/qr";
import { ArrowLeft, ScanLine } from "lucide-react";

type Wallet = { sessionId: string; remainingBirras: number; totalBirras: number; isNew?: boolean };

export function ChargeQR() {
  const navigate = useNavigate();
  const utils = trpc.useUtils();
  const [scanning, setScanning] = useState(false);
  const [manual, setManual] = useState("");
  const [wallet, setWallet] = useState<Wallet | null>(null);
  const [qty, setQty] = useState(1);
  const [method, setMethod] = useState<"cash_usd" | "cash_bs" | "point_of_sale">("cash_usd");
  const [msg, setMsg] = useState<{ ok: boolean; text: string } | null>(null);
  const qrRef = useRef<HTMLDivElement>(null);
  const { data: products } = trpc.products.list.useQuery();
  const unitPrice = products?.[0]?.unitPriceUsd ?? 0.8;
  const charge = trpc.sessions.charge.useMutation();

  const lookup = async (raw: string) => {
    const code = normalizeCode(raw);
    if (!code) return;
    setMsg(null);
    try {
      const data: any = await utils.scan.validate.fetch({ sessionId: code, deviceType: "cashier" });
      if (!data?.valid) {
        setWallet(null);
        setMsg({ ok: false, text: data?.error || "QR no válido" });
        return;
      }
      setWallet({ sessionId: data.sessionId, remainingBirras: data.remainingBirras, totalBirras: data.totalBirras, isNew: data.isNew });
      setQty(1);
    } catch {
      setMsg({ ok: false, text: "Error al leer el QR" });
    }
  };

  useEffect(() => {
    if (!scanning || !qrRef.current) return;
    const scanner = new Html5Qrcode(qrRef.current.id);
    let stopped = false;
    scanner
      .start(
        { facingMode: "environment" },
        { fps: 10, qrbox: { width: 250, height: 250 } },
        async (text) => {
          if (stopped) return;
          stopped = true;
          await scanner.stop().catch(() => {});
          setScanning(false);
          lookup(text);
        },
        () => {}
      )
      .catch(() => setMsg({ ok: false, text: "No se pudo abrir la cámara. Escribe el código a mano." }));
    return () => {
      stopped = true;
      scanner.stop().catch(() => {});
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [scanning]);

  const doCharge = async () => {
    if (!wallet || qty < 1) return;
    try {
      const res = await charge.mutateAsync({ code: wallet.sessionId, quantity: qty, paymentMethod: method });
      setMsg({ ok: true, text: (res.isReload ? "Recarga" : "Carga") + " de " + res.added + " birras a " + res.sessionId + ". Saldo: " + res.newRemaining + " birras. Cobrado: $" + res.totalUsd.toFixed(2) });
      setWallet(null);
      utils.dashboard.invalidate();
    } catch (e: any) {
      setMsg({ ok: false, text: e.message || "Error al cargar" });
    }
  };

  return (
    <div className="mx-auto max-w-xl">
      <button onClick={() => navigate("/cashier")} className="mb-4 flex items-center gap-2 text-sm text-slate-500 hover:text-slate-900">
        <ArrowLeft className="h-4 w-4" /> Volver a caja
      </button>
      <h1 className="mb-6 text-2xl font-bold text-slate-900">Cargar cervezas a un QR</h1>

      {msg && (
        <div className={"mb-4 rounded-xl p-4 text-sm font-medium " + (msg.ok ? "bg-emerald-50 text-emerald-700" : "bg-red-50 text-red-700")}>{msg.text}</div>
      )}

      {!wallet && (
        <div className="rounded-xl border border-slate-200 bg-white p-6 shadow-sm">
          {scanning ? (
            <>
              <div id="cashier-qr-reader" ref={qrRef} className="w-full overflow-hidden rounded-xl" />
              <button onClick={() => setScanning(false)} className="mt-4 w-full rounded-lg bg-slate-200 px-4 py-3 font-medium">Cancelar</button>
            </>
          ) : (
            <button onClick={() => { setMsg(null); setScanning(true); }} className="flex w-full items-center justify-center gap-3 rounded-2xl bg-blue-600 px-6 py-6 text-xl font-bold text-white hover:bg-blue-700">
              <ScanLine className="h-7 w-7" /> ESCANEAR QR DEL CLIENTE
            </button>
          )}
          <form className="mt-6 flex gap-2" onSubmit={(e) => { e.preventDefault(); lookup(manual); }}>
            <input value={manual} onChange={(e) => setManual(e.target.value)} placeholder="O escribe el código, ej. BIR-0001"
              className="flex-1 rounded-lg border border-slate-300 px-4 py-3 font-mono uppercase" />
            <button type="submit" className="rounded-lg bg-slate-800 px-5 py-3 font-semibold text-white">Buscar</button>
          </form>
        </div>
      )}

      {wallet && (
        <div className="rounded-xl border border-slate-200 bg-white p-6 shadow-sm">
          <p className="text-sm text-slate-500">Billetera</p>
          <p className="font-mono text-2xl font-bold text-slate-900">{wallet.sessionId}</p>
          <p className="mt-1 text-slate-600">
            Saldo actual: <b>{wallet.remainingBirras}</b> birras{wallet.totalBirras === 0 ? " (primera compra)" : ""}
          </p>

          <p className="mt-6 mb-2 text-sm font-medium text-slate-600">Cervezas a cargar</p>
          <div className="flex flex-wrap items-center gap-2">
            {[1, 2, 3, 6, 12].map((n) => (
              <button key={n} onClick={() => setQty(n)} className={"rounded-lg px-4 py-3 text-lg font-bold " + (qty === n ? "bg-blue-600 text-white" : "bg-slate-100 text-slate-800")}>{n}</button>
            ))}
            <input type="number" min={1} value={qty} onChange={(e) => setQty(Math.max(1, parseInt(e.target.value) || 1))} className="w-24 rounded-lg border border-slate-300 px-3 py-3 text-lg" />
          </div>

          <p className="mt-6 mb-2 text-sm font-medium text-slate-600">Pago</p>
          <div className="flex gap-2">
            {([["cash_usd", "Efectivo $"], ["cash_bs", "Efectivo Bs"], ["point_of_sale", "Punto"]] as const).map(([id, label]) => (
              <button key={id} onClick={() => setMethod(id)} className={"rounded-lg px-4 py-2 text-sm font-semibold " + (method === id ? "bg-slate-800 text-white" : "bg-slate-100 text-slate-700")}>{label}</button>
            ))}
          </div>

          <p className="mt-6 text-lg">Total a cobrar: <b>{"$" + (qty * unitPrice).toFixed(2)}</b></p>

          <div className="mt-6 flex gap-3">
            <button onClick={doCharge} disabled={charge.isPending} className="flex-1 rounded-xl bg-emerald-600 px-6 py-4 text-lg font-bold text-white hover:bg-emerald-700 disabled:opacity-50">
              {charge.isPending ? "Cargando..." : "COBRAR Y CARGAR " + qty}
            </button>
            <button onClick={() => setWallet(null)} className="rounded-xl bg-slate-200 px-5 py-4 font-semibold">Otro QR</button>
          </div>
        </div>
      )}
    </div>
  );
}
