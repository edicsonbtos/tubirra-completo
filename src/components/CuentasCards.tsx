
import { trpc } from "@/providers/trpc";

export function CuentasCards() {
  const { data: c } = trpc.dashboard.cuentas.useQuery(undefined, { refetchInterval: 15000 });
  const items = [
    { label: "Cervezas cargadas hoy (ventas + recargas)", value: c?.cargadasHoy ?? 0, color: "text-emerald-600" },
    { label: "Cervezas despachadas hoy", value: c?.despachadasHoy ?? 0, color: "text-blue-600" },
    { label: "Pendientes en billeteras", value: c?.pendientes ?? 0, color: "text-amber-600" },
    { label: "Dinero cobrado hoy", value: "$" + (c?.dineroHoyUsd ?? "0.00"), sub: "Bs. " + (c?.dineroHoyBs ?? "0.00"), color: "text-slate-800" },
  ];
  return (
    <div className="mb-8">
      <h2 className="mb-3 text-lg font-semibold text-slate-800">Cuentas</h2>
      <div className="grid grid-cols-2 gap-3 md:grid-cols-4 md:gap-4">
        {items.map((it) => (
          <div key={it.label} className="rounded-xl border border-slate-200 bg-white p-3 shadow-sm sm:p-5">
            <p className="mb-1 text-xs font-medium text-slate-500">{it.label}</p>
            <p className={"text-2xl font-bold tabular-nums sm:text-3xl " + it.color}>{it.value}</p>
            {it.sub && <p className="text-sm text-slate-500">{it.sub}</p>}
          </div>
        ))}
      </div>
      <p className="mt-2 text-xs text-slate-400">
        Totales históricos: cargadas {c?.cargadasTotal ?? 0} · despachadas {c?.despachadasTotal ?? 0} · cobrado {"$" + (c?.dineroTotalUsd ?? "0.00")}
      </p>
    </div>
  );
}
