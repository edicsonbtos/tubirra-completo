// Extrae el codigo de billetera de lo que lee el escaner.
// Acepta el codigo solo ("BIR-0001") o una URL antigua ("https://tubirra.ve/s/BIR-XXXX").
export function normalizeCode(raw: string): string {
  let s = (raw || "").trim();
  const m = s.match(/\/s\/([^/?#\s]+)/i);
  if (m) s = m[1];
  else if (/^https?:\/\//i.test(s)) s = s.split(/[?#]/)[0].split("/").filter(Boolean).pop() || s;
  return s.trim().toUpperCase();
}

export const PRINTED_RE = /^BIR-\d{4,}$/;
