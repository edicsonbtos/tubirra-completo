import { useNavigate } from "react-router";
import { trpc } from "@/providers/trpc";
import {
  TrendingUp,
  TrendingDown,
  DollarSign,
  Banknote,
  RefreshCw,
  ScanLine,
} from "lucide-react";
import { useEffect, useState } from "react";
import { QrPdfButton } from "@/components/QrPdfButton";
import { CuentasCards } from "@/components/CuentasCards";

function AnimatedNumber({ value, prefix = "", duration = 800 }: { value: number | string; prefix?: string; duration?: number }) {
  const [display, setDisplay] = useState("0");
  const numericValue = typeof value === "string" ? parseFloat(value) : value;

  useEffect(() => {
    const start = performance.now();
    const startVal = 0;
    const endVal = numericValue;

    const animate = (now: number) => {
      const elapsed = now - start;
      const progress = Math.min(elapsed / duration, 1);
      const eased = 1 - Math.pow(1 - progress, 3);
      const current = startVal + (endVal - startVal) * eased;

      if (Number.isInteger(endVal)) {
        setDisplay(Math.round(current).toString());
      } else {
        setDisplay(current.toFixed(2));
      }

      if (progress < 1) {
        requestAnimationFrame(animate);
      }
    };

    requestAnimationFrame(animate);
  }, [numericValue, duration]);

  return (
    <span>
      {prefix}
      {display}
    </span>
  );
}

export function CashierDashboard() {
  const navigate = useNavigate();
  const { data: dashboard } = trpc.dashboard.cashier.useQuery();
  const { data: recentTx } = trpc.transactions.listByBusiness.useQuery();
  const { data: exchangeData } = trpc.exchange.get.useQuery();

  const kpis = [
    {
      label: "Birras Vendidas Hoy",
      value: dashboard?.birrasVendidas || 0,
      prefix: "",
      color: "text-emerald-500",
      bg: "bg-emerald-50",
      icon: TrendingUp,
    },
    {
      label: "Birras Despachadas",
      value: dashboard?.birvasDespachadas || 0,
      prefix: "",
      color: "text-blue-500",
      bg: "bg-blue-50",
      icon: TrendingDown,
    },
    {
      label: "Ventas en USD",
      value: parseFloat(dashboard?.ventasUsd || "0"),
      prefix: "$",
      color: "text-slate-800",
      bg: "bg-slate-50",
      icon: DollarSign,
    },
    {
      label: "Ventas en Bs",
      value: parseFloat(dashboard?.ventasBs || "0"),
      prefix: "Bs. ",
      color: "text-slate-800",
      bg: "bg-slate-50",
      icon: Banknote,
    },
  ];

  return (
    <div className="mx-auto max-w-5xl">
      {/* Header */}
      <div className="mb-6 flex flex-wrap items-center justify-between gap-3">
        <h1 className="text-2xl font-bold text-slate-900">Caja</h1>
        <div className="flex items-center gap-2 rounded-lg bg-white px-3 py-2 shadow-sm">
          <RefreshCw className="h-4 w-4 text-slate-400" />
          <span className="text-xs text-slate-500">
            BCV: Bs. {exchangeData?.rate || "40.00"}/USD
          </span>
        </div>
      </div>

      {/* KPIs */}
      <div className="mb-8 grid grid-cols-2 gap-3 lg:grid-cols-4 lg:gap-4">
        {kpis.map((kpi, i) => (
          <div
            key={i}
            className="rounded-xl border border-slate-200 bg-white p-3 shadow-sm sm:p-5"
          >
            <div className="mb-1 flex items-center justify-between gap-2">
              <span className="text-xs font-medium text-slate-500">
                {kpi.label}
              </span>
              <kpi.icon className={`h-4 w-4 shrink-0 ${kpi.color}`} strokeWidth={2} />
            </div>
            <p className={`text-2xl font-bold tabular-nums sm:text-3xl ${kpi.color}`}>
              <AnimatedNumber
                value={kpi.value}
                prefix={kpi.prefix}
                duration={800}
              />
            </p>
          </div>
        ))}
      </div>

      <CuentasCards />

      {/* Venta: escanear la tarjeta impresa y cargar cervezas */}
      <div className="mb-8 flex justify-center">
        <button
          onClick={() => navigate("/cashier/charge")}
          className="group flex w-full max-w-md items-center justify-center gap-3 rounded-2xl bg-blue-600 px-6 py-5 text-lg font-bold text-white shadow-lg shadow-blue-500/30 transition-all hover:scale-[1.02] hover:bg-blue-700 active:scale-95 sm:w-auto sm:px-12 sm:py-6 sm:text-xl"
          style={{
            animation: "pulse-shadow 3s ease-in-out infinite",
          }}
        >
          <ScanLine className="h-7 w-7" />
          NUEVA VENTA
        </button>
      </div>

      <div className="mb-8 flex flex-wrap justify-center gap-4">
        <button
          onClick={() => navigate("/cashier/charge")}
          className="flex w-full items-center justify-center gap-3 rounded-2xl bg-emerald-600 px-5 py-4 text-base font-bold text-white shadow-lg hover:bg-emerald-700 sm:w-auto sm:px-8 sm:py-5 sm:text-lg"
        >
          <ScanLine className="h-6 w-6 shrink-0" />
          CARGAR QR (escanear tarjeta)
        </button>
        <QrPdfButton className="w-full justify-center px-5 py-4 text-sm sm:w-auto sm:px-6 sm:py-5 sm:text-base" />
      </div>

      {/* Recent Transactions */}
      <div className="rounded-xl border border-slate-200 bg-white shadow-sm">
        <div className="border-b border-slate-100 px-6 py-4">
          <h2 className="text-lg font-semibold text-slate-800">
            Transacciones Recientes
          </h2>
        </div>
        <div className="overflow-x-auto">
          <table className="w-full text-sm">
            <thead className="bg-slate-50 text-left">
              <tr>
                <th className="px-6 py-3 font-medium text-slate-500">ID</th>
                <th className="px-6 py-3 font-medium text-slate-500">Sesion</th>
                <th className="px-6 py-3 font-medium text-slate-500">Tipo</th>
                <th className="px-6 py-3 font-medium text-slate-500">Cant.</th>
                <th className="px-6 py-3 font-medium text-slate-500">
                  Dispositivo
                </th>
                <th className="px-6 py-3 font-medium text-slate-500">Hora</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {(recentTx || []).slice(0, 5).map((tx) => (
                <tr key={tx.id} className="hover:bg-slate-50">
                  <td className="px-6 py-3 font-mono text-xs">#{tx.id}</td>
                  <td className="px-6 py-3 font-mono text-xs">
                    {tx.sessionId}
                  </td>
                  <td className="px-6 py-3">
                    <span
                      className={`inline-flex rounded-full px-2 py-0.5 text-xs font-medium ${
                        tx.type === "purchase"
                          ? "bg-emerald-50 text-emerald-600"
                          : tx.type === "dispatch"
                            ? "bg-blue-50 text-blue-600"
                            : "bg-amber-50 text-amber-600"
                      }`}
                    >
                      {tx.type === "purchase"
                        ? "Compra"
                        : tx.type === "dispatch"
                          ? "Despacho"
                          : "Recarga"}
                    </span>
                  </td>
                  <td className="px-6 py-3 font-medium">{tx.quantity}</td>
                  <td className="px-6 py-3 text-slate-500">
                    {tx.deviceType === "cashier" ? "Caja" : "Barra"}
                  </td>
                  <td className="px-6 py-3 text-slate-400">
                    {tx.createdAt
                      ? new Date(tx.createdAt).toLocaleTimeString("es-VE", {
                          hour: "2-digit",
                          minute: "2-digit",
                        })
                      : "-"}
                  </td>
                </tr>
              ))}
              {(!recentTx || recentTx.length === 0) && (
                <tr>
                  <td colSpan={6} className="px-6 py-8 text-center text-slate-400">
                    Sin transacciones aun
                  </td>
                </tr>
              )}
            </tbody>
          </table>
        </div>
      </div>

      <style>{`
        @keyframes pulse-shadow {
          0%, 100% { box-shadow: 0 10px 40px rgba(59, 130, 246, 0.3); }
          50% { box-shadow: 0 15px 50px rgba(59, 130, 246, 0.5); }
        }
      `}</style>
    </div>
  );
}
