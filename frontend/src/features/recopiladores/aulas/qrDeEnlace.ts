// El QR de un enlace, dibujado en el navegador con la librería `qrcode` (ya declarada en el frontend).
// Se pide como SVG: no necesita canvas y escala sin pixelarse en una pantalla de alta densidad.

import { useEffect, useState } from "react";
import QRCode from "qrcode";

export function qrSvg(texto: string): Promise<string> {
  return QRCode.toString(texto, { type: "svg", margin: 1, errorCorrectionLevel: "M" });
}

export async function qrSvgDataUrl(texto: string): Promise<string> {
  return `data:image/svg+xml;charset=utf-8,${encodeURIComponent(await qrSvg(texto))}`;
}

/** `null` mientras se dibuja o sin enlace. */
export function useQrDeEnlace(url: string | null): string | null {
  const [src, setSrc] = useState<{ url: string; src: string } | null>(null);
  useEffect(() => {
    if (!url) return undefined;
    let vivo = true;
    void qrSvgDataUrl(url).then((s) => { if (vivo) setSrc({ url, src: s }); }, () => undefined);
    return () => { vivo = false; };
  }, [url]);
  return url && src?.url === url ? src.src : null;
}
