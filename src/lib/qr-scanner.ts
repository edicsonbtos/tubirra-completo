import { Html5Qrcode } from "html5-qrcode";

export function cameraErrorMessage(err: unknown): string {
  const name =
    typeof err === "object" && err && "name" in err
      ? String((err as { name?: unknown }).name)
      : "";
  const msg =
    typeof err === "string"
      ? err
      : err instanceof Error
        ? err.message
        : String(err ?? "");
  const text = `${name} ${msg}`.toLowerCase();

  if (
    text.includes("notallowed") ||
    text.includes("permission") ||
    text.includes("denied")
  ) {
    return "Permiso de cámara denegado. Actívalo en el navegador o escribe el código a mano.";
  }
  if (
    text.includes("notfound") ||
    text.includes("no camera") ||
    text.includes("requested device not found")
  ) {
    return "No se encontró una cámara. Escribe el código a mano.";
  }
  if (
    text.includes("notreadable") ||
    text.includes("could not start") ||
    text.includes("track start") ||
    text.includes("in use")
  ) {
    return "No se pudo usar la cámara. Ciérrala en otras apps e inténtalo de nuevo, o escribe el código a mano.";
  }
  if (text.includes("secure") || text.includes("https") || text.includes("getusermedia")) {
    return "El navegador no permitió usar la cámara. Escribe el código a mano.";
  }
  return "No se pudo abrir la cámara. Escribe el código a mano.";
}

export function qrboxSize(viewfinderWidth: number, viewfinderHeight: number) {
  const edge = Math.min(viewfinderWidth, viewfinderHeight);
  const size = Math.max(50, Math.floor(edge * 0.86));
  return { width: size, height: size };
}

const scanConfig = {
  fps: 10,
  qrbox: qrboxSize,
  aspectRatio: 1,
};

export async function stopQrCamera(scanner: Html5Qrcode | null): Promise<void> {
  if (!scanner) return;
  try {
    if (scanner.isScanning) {
      await scanner.stop();
    }
  } catch {
    // El stop lanza si la cámara aún no arrancó o ya se detuvo.
  }
  try {
    scanner.clear();
  } catch {
    // El contenedor puede haberse desmontado.
  }
}

export async function startQrCamera(
  scanner: Html5Qrcode,
  onScan: (text: string) => void
): Promise<void> {
  try {
    await scanner.start(
      { facingMode: "environment" },
      scanConfig,
      onScan,
      () => {}
    );
    return;
  } catch (firstErr) {
    try {
      const cameras = await Html5Qrcode.getCameras();
      if (!cameras.length) throw firstErr;
      const back =
        cameras.find((c) => /back|rear|environment|trasera/i.test(c.label)) ||
        cameras[cameras.length - 1];
      await scanner.start(back.id, scanConfig, onScan, () => {});
    } catch {
      throw firstErr;
    }
  }
}
