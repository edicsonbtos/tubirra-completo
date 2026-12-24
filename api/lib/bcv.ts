import https from "node:https";
import tls from "node:tls";
import { getSqlite } from "../queries/connection";

// El sitio del BCV envia el certificado hoja sin la intermedia correcta.
// Esta CA publica de Sectigo completa la cadena sin desactivar TLS.
const SECTIGO_OV_R36 = `-----BEGIN CERTIFICATE-----
MIIGTDCCBDSgAwIBAgIQLBo8dulD3d3/GRsxiQrtcTANBgkqhkiG9w0BAQwFADBf
MQswCQYDVQQGEwJHQjEYMBYGA1UEChMPU2VjdGlnbyBMaW1pdGVkMTYwNAYDVQQD
Ey1TZWN0aWdvIFB1YmxpYyBTZXJ2ZXIgQXV0aGVudGljYXRpb24gUm9vdCBSNDYw
HhcNMjEwMzIyMDAwMDAwWhcNMzYwMzIxMjM1OTU5WjBgMQswCQYDVQQGEwJHQjEY
MBYGA1UEChMPU2VjdGlnbyBMaW1pdGVkMTcwNQYDVQQDEy5TZWN0aWdvIFB1Ymxp
YyBTZXJ2ZXIgQXV0aGVudGljYXRpb24gQ0EgT1YgUjM2MIIBojANBgkqhkiG9w0B
AQEFAAOCAY8AMIIBigKCAYEApkMtJ3R06jo0fceI0M52B7K+TyMeGcv2BQ5AVc3j
lYt76TvHIu/nNe22W/RJXX9rWUD/2GE6GF5x0V4bsY7K3IeJ8E7+KzG/TGboySfD
u+F52jqQBbY62ofhYjMeiAbLI02+FqwHeM8uIrUtcX8b2RCxF358TB0NHVccAXZc
FYgZndZCeXxjuca7pJJ20LLUnXtgXcjAE1vY4WvbReW0W6mkeZyNGdmpTcFs5Y+s
yy6LtE5Zocji9J9NlNnReox2RWVyEXpA1ChZ4gqN+ZpVSIQ0HBorVFbBKyhdZyEX
gZgNSNtBRwxqwIzJePJhYd4ZUhO1vk+/uP3nwDk0p95q/j7naXNCSvESnrHPypaB
WRK066nKfPRPi9m9kIOhMdYfS8giFRTcdgL24Ycilj7ecAK9Trh0VbjwouJ4WH+x
bt47u68ZFCD/ac55I0DNHkCpaPruj6e9Rmr7K46wZDAYXuEAqB7tGG/jd6JAA+H2
O44CV98NRsU213f1kScIZntNAgMBAAGjggGBMIIBfTAfBgNVHSMEGDAWgBRWc1hk
lfmSGrASKgRieaFAFYghSTAdBgNVHQ4EFgQU42Z0u3BojSxdTg6mSo+bNyKcgpIw
DgYDVR0PAQH/BAQDAgGGMBIGA1UdEwEB/wQIMAYBAf8CAQAwHQYDVR0lBBYwFAYI
KwYBBQUHAwEGCCsGAQUFBwMCMBsGA1UdIAQUMBIwBgYEVR0gADAIBgZngQwBAgIw
VAYDVR0fBE0wSzBJoEegRYZDaHR0cDovL2NybC5zZWN0aWdvLmNvbS9TZWN0aWdv
UHVibGljU2VydmVyQXV0aGVudGljYXRpb25Sb290UjQ2LmNybDCBhAYIKwYBBQUH
AQEEeDB2ME8GCCsGAQUFBzAChkNodHRwOi8vY3J0LnNlY3RpZ28uY29tL1NlY3Rp
Z29QdWJsaWNTZXJ2ZXJBdXRoZW50aWNhdGlvblJvb3RSNDYucDdjMCMGCCsGAQUF
BzABhhdodHRwOi8vb2NzcC5zZWN0aWdvLmNvbTANBgkqhkiG9w0BAQwFAAOCAgEA
BZXWDHWC3cubb/e1I1kzi8lPFiK/ZUoH09ufmVOrc5ObYH/XKkWUexSPqRkwKFKr
7r8OuG+p7VNB8rifX6uopqKAgsvZtZsq7iAFw04To6vNcxeBt1Eush3cQ4b8nbQR
MQLChgEAqwhuXp9P48T4QEBSksYav7+aFjNySsLYlPzNqVM3RNwvBdvp6vgDtGwc
xlKQZVuuNVIaoYyls8swhxDeSHKpRdxRauTLZ+pl+wGvy0pnrLEJGSz9mOEmfbod
e/XopR2NGqaHJ6bIjyxPu6UtyQGI26En7UAEozACrHz06Nx2jTAY9E6NeB6XuobE
wLK025ZRmvglcURG1BrV24tGHHTgxCe8M3oGlpUSMTKQ2dkgljZVYt+gKdFtWELZ
MuRdi+X3XsrR8LFz+aLUiDRfQqhmw3RxjIyVKvvu9UPYY1nsvxYmFnUSeM+2q1z/
iPUry+xDY9MC6+IhleKT094VKdFVp7LXH42+wvU+17lRolQ2mK2N/nBLVBwaIhib
QXw4VYKwB86Bc6eS6iqsc94KEgD/U4VsjmgfhK+Xp4NM+VYzTTa3QeV3p8xOM0cw
q1p8oZFA+OBcz3FYWpDIe5j0NWKlw9hXsTyPY/HeZUV59akskSOSRSmDfe8wJDPX
58uB9/7lud0G3x0pxQAcffP0ayKavNwDTw4UfJ34cEw=
-----END CERTIFICATE-----`;

const BCV_URLS = ["https://www.bcv.org.ve/", "https://bcv.org.ve/"];
const BACKUP_URL = "https://ve.dolarapi.com/v1/dolares/oficial";
const SYNC_EVERY_MS = 60 * 60 * 1000;

export type FetchedRate = {
  rate: number;
  source: string;
  detail: string;
};

let started = false;
let inFlight: Promise<FetchedRate | null> | null = null;

function parseVeNumber(raw: string): number | null {
  const s = raw.trim();
  if (!s) return null;
  const normalized = s.includes(",")
    ? s.replace(/\./g, "").replace(",", ".")
    : s;
  const n = Number(normalized);
  if (!Number.isFinite(n) || n <= 0 || n > 1_000_000) return null;
  return n;
}

export function parseBcvUsd(html: string): { rate: number; fechaValor?: string } | null {
  const block = html.match(/id=["']dolar["'][\s\S]{0,1200}?<strong[^>]*>\s*([0-9.,]+)\s*<\/strong>/i);
  const rate = block ? parseVeNumber(block[1]) : null;
  if (!rate) return null;
  const fecha = html.match(/Fecha Valor:[\s\S]{0,240}?class=["']date-display-single["'][^>]*>([^<]+)/i);
  return { rate, fechaValor: fecha?.[1]?.replace(/\s+/g, " ").trim() };
}

function httpsGet(url: string, useBcvCa: boolean): Promise<string> {
  return new Promise((resolve, reject) => {
    const u = new URL(url);
    const req = https.request(
      {
        protocol: u.protocol,
        hostname: u.hostname,
        path: `${u.pathname}${u.search}`,
        method: "GET",
        headers: {
          "User-Agent": "TuBirra/1.0",
          Accept: "text/html,application/json",
        },
        timeout: 20000,
        ca: useBcvCa ? [...tls.rootCertificates, SECTIGO_OV_R36] : undefined,
      },
      (res) => {
        const status = res.statusCode || 0;
        if (status >= 300 && status < 400 && res.headers.location) {
          res.resume();
          const next = new URL(res.headers.location, url).toString();
          httpsGet(next, useBcvCa).then(resolve, reject);
          return;
        }
        const chunks: Buffer[] = [];
        res.on("data", (c) => chunks.push(c as Buffer));
        res.on("end", () => {
          const body = Buffer.concat(chunks).toString("utf8");
          if (status < 200 || status >= 300) {
            reject(new Error(`HTTP ${status} ${url}`));
            return;
          }
          resolve(body);
        });
      }
    );
    req.on("error", reject);
    req.on("timeout", () => {
      req.destroy();
      reject(new Error(`Timeout ${url}`));
    });
    req.end();
  });
}

async function fetchFromBcv(): Promise<FetchedRate> {
  let lastError: Error | null = null;
  for (const url of BCV_URLS) {
    try {
      const html = await httpsGet(url, true);
      const parsed = parseBcvUsd(html);
      if (!parsed) throw new Error("No se encontro la tasa USD en el HTML del BCV");
      const fecha = parsed.fechaValor ? `, fecha valor ${parsed.fechaValor}` : "";
      return {
        rate: parsed.rate,
        source: "BCV",
        detail: `${url}${fecha}`,
      };
    } catch (e) {
      lastError = e as Error;
    }
  }
  throw lastError || new Error("BCV no disponible");
}

async function fetchBackup(): Promise<FetchedRate> {
  const body = await httpsGet(BACKUP_URL, false);
  const data = JSON.parse(body) as { promedio?: number; fuente?: string; fechaActualizacion?: string };
  const rate = Number(data.promedio);
  if (!Number.isFinite(rate) || rate <= 0) throw new Error("Respaldo sin tasa usable");
  return {
    rate,
    source: "BCV-respaldo",
    detail: `${BACKUP_URL} (${data.fuente || "oficial"}, ${data.fechaActualizacion || "sin fecha"})`,
  };
}

export async function fetchLatestRate(): Promise<FetchedRate> {
  try {
    return await fetchFromBcv();
  } catch (bcvError) {
    console.warn("[bcv] No se pudo leer bcv.org.ve:", (bcvError as Error).message);
    const backup = await fetchBackup();
    console.warn("[bcv] Usando respaldo:", backup.detail, backup.rate);
    return backup;
  }
}

function saveRate(fetched: FetchedRate) {
  const db = getSqlite();
  const latest = db
    .prepare(
      "SELECT id, rate_usd_to_bs AS rate, source FROM exchange_rates ORDER BY fetched_at DESC, id DESC LIMIT 1"
    )
    .get() as { id: number; rate: number; source: string } | undefined;

  if (latest && Math.abs(latest.rate - fetched.rate) < 1e-8 && latest.source === fetched.source) {
    db.prepare("UPDATE exchange_rates SET fetched_at = unixepoch() WHERE id = ?").run(latest.id);
    return;
  }

  db.prepare("INSERT INTO exchange_rates (rate_usd_to_bs, source, fetched_at) VALUES (?, ?, unixepoch())").run(
    fetched.rate,
    fetched.source
  );
}

export async function syncBcvRate(): Promise<FetchedRate | null> {
  if (inFlight) return inFlight;
  inFlight = (async () => {
    try {
      const fetched = await fetchLatestRate();
      saveRate(fetched);
      console.log(`[bcv] Tasa actualizada: ${fetched.rate} (${fetched.source}) ${fetched.detail}`);
      return fetched;
    } catch (e) {
      console.warn("[bcv] Se conserva la ultima tasa guardada:", (e as Error).message);
      return null;
    } finally {
      inFlight = null;
    }
  })();
  return inFlight;
}

export function startBcvSync() {
  if (started) return;
  started = true;
  void syncBcvRate();
  setInterval(() => {
    void syncBcvRate();
  }, SYNC_EVERY_MS).unref?.();
}
