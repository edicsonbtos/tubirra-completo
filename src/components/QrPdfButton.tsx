
import { useState } from "react";
import { QrCode } from "lucide-react";
import { downloadQrPdf } from "@/lib/qr";

export function QrPdfButton({ className = "" }: { className?: string }) {
  const [busy, setBusy] = useState(false);
  const onClick = async () => {
    if (!confirm("¿Generar un PDF con 100 QR nuevos para imprimir? Cada lote trae códigos nuevos que no se repiten.")) return;
    setBusy(true);
    try {
      const name = await downloadQrPdf(100);
      alert("PDF descargado: " + name);
    } catch (e: any) {
      alert(e.message || "Error");
    } finally {
      setBusy(false);
    }
  };
  return (
    <button onClick={onClick} disabled={busy}
      className={"flex items-center gap-2 rounded-xl bg-amber-500 px-5 py-3 text-sm font-bold text-white shadow hover:bg-amber-600 disabled:opacity-50 " + className}>
      <QrCode className="h-5 w-5 shrink-0" />
      <span className="text-left">{busy ? "Generando..." : "Descargar 100 QR para imprimir (PDF)"}</span>
    </button>
  );
}
