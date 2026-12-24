
export function normalizeCode(raw: string): string {
  let s = (raw || "").trim();
  const m = s.match(/\/s\/([^/?#\s]+)/i);
  if (m) s = m[1];
  else if (/^https?:\/\//i.test(s)) s = s.split(/[?#]/)[0].split("/").filter(Boolean).pop() || s;
  return s.trim().toUpperCase();
}

export async function downloadQrPdf(count = 100) {
  const res = await fetch("/api/qr-pdf?count=" + count, {
    method: "POST",
    headers: { Authorization: "Bearer " + (localStorage.getItem("tubirra_token") || "") },
  });
  if (!res.ok) throw new Error("No se pudo generar el PDF");
  const blob = await res.blob();
  const cd = res.headers.get("Content-Disposition") || "";
  const name = cd.match(/filename="([^"]+)"/)?.[1] || "qr-tarjetas.pdf";
  const url = URL.createObjectURL(blob);
  const a = document.createElement("a");
  a.href = url;
  a.download = name;
  document.body.appendChild(a);
  a.click();
  a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 5000);
  return name;
}
