/**
 * Parses a scanned QR payload into a session id.
 *
 * The QR may encode a plain id ("BIR-ABC12345") or a URL such as
 * "https://tubirra.ve/s/BIR-ABC12345". The bar scanner passes the raw scanned
 * text, so we must extract the id defensively instead of treating the whole
 * string as the id (which made every scan "invalid" before).
 *
 * Returns null when the payload does not contain a plausible session id.
 */
export function parseSessionId(raw: string): string | null {
  if (!raw) return null;
  const trimmed = raw.trim();
  if (!trimmed) return null;

  // Accept a URL of the form .../s/<id> (with or without extra path/query).
  const urlMatch = trimmed.match(/\/s\/([A-Za-z0-9_-]+)/i);
  if (urlMatch) return urlMatch[1];

  // Accept a bare id token (BIR-XXXX or BIR-TEST-XXXX).
  const idMatch = trimmed.match(/BIR(?:-TEST)?-[A-Za-z0-9]+/i);
  if (idMatch) return idMatch[0];

  return null;
}
