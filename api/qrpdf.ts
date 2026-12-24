import { PDFDocument, StandardFonts, rgb } from "pdf-lib";
import QRCode from "qrcode";

const MM = 72 / 25.4;
// Tarjeta de presentacion 90 x 50 mm, hoja Carta, 2 columnas x 5 filas = 10 por hoja
const CARD_W = 90 * MM;
const CARD_H = 50 * MM;
const PAGE_W = 612;
const PAGE_H = 792;
const COLS = 2;
const ROWS = 5;
export const PER_PAGE = COLS * ROWS;

export async function buildCardsPdf(codes: string[]): Promise<Uint8Array> {
  const doc = await PDFDocument.create();
  const bold = await doc.embedFont(StandardFonts.HelveticaBold);
  const font = await doc.embedFont(StandardFonts.Helvetica);
  const ox = (PAGE_W - COLS * CARD_W) / 2;
  const oy = (PAGE_H - ROWS * CARD_H) / 2;

  for (let i = 0; i < codes.length; i++) {
    const idx = i % PER_PAGE;
    let page = doc.getPages()[doc.getPageCount() - 1];
    if (idx === 0 || !page) page = doc.addPage([PAGE_W, PAGE_H]);
    const col = idx % COLS;
    const row = Math.floor(idx / COLS);
    const x = ox + col * CARD_W;
    const y = PAGE_H - oy - (row + 1) * CARD_H;

    // recuadro / linea de corte
    page.drawRectangle({ x, y, width: CARD_W, height: CARD_H, borderColor: rgb(0.6, 0.6, 0.6), borderWidth: 0.4 });

    const png = await QRCode.toBuffer(codes[i], { type: "png", margin: 1, width: 400, errorCorrectionLevel: "M" });
    const img = await doc.embedPng(png);
    const qs = CARD_H - 10 * MM;
    page.drawImage(img, { x: x + 5 * MM, y: y + 5 * MM, width: qs, height: qs });

    const tx = x + qs + 9 * MM;
    page.drawText("TU BIRRA", { x: tx, y: y + CARD_H - 16 * MM, size: 13, font: bold, color: rgb(0.85, 0.55, 0.05) });
    page.drawText(codes[i], { x: tx, y: y + CARD_H / 2 - 6, size: 16, font: bold, color: rgb(0.05, 0.09, 0.16) });
    page.drawText("Presenta esta tarjeta", { x: tx, y: y + 11 * MM, size: 7.5, font, color: rgb(0.35, 0.4, 0.45) });
    page.drawText("en caja y en barra", { x: tx, y: y + 7.5 * MM, size: 7.5, font, color: rgb(0.35, 0.4, 0.45) });
  }
  return doc.save();
}
