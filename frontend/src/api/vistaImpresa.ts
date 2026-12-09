// Vista impresa de la campaña territorial: una cara del PDF real de una pieza, en PNG
// (`POST /api/recopiladores/campaigns/territorial/vista-impresa`, collection_territorial_vista_impresa.R).

import { apiFetch, handle, headers } from "./core";

export type PiezaImpresa = "ficha" | "zona" | "ruteo" | "consolidados" | "conteo" | "credenciales" | "carta";

export type CaraImpresa = {
  pieza: PiezaImpresa;
  unidad: string;
  /** La cara devuelta, desde 1. */
  cara: number;
  /** Cuántas caras tiene la pieza impresa. */
  caras: number;
  anchoPt: number;
  altoPt: number;
  /** data URL de la imagen de la cara. */
  imagen: string;
};

export type PedidoDeCara = { campaignId: string; pieza: PiezaImpresa; unidad: string; cara: number; dimColumnas?: string };

function numero(v: unknown, porDefecto: number): number {
  const n = typeof v === "number" ? v : Number(v);
  return Number.isFinite(n) && n > 0 ? n : porDefecto;
}

/** Normalizador defensivo: sin imagen no hay cara que mostrar. */
export function normalizarCaraImpresa(crudo: unknown, pedido: PedidoDeCara): CaraImpresa {
  const o = crudo && typeof crudo === "object" ? (crudo as Record<string, unknown>) : {};
  const imagen = typeof o.imagen === "string" && o.imagen.startsWith("data:image/") ? o.imagen : "";
  if (!imagen) throw new Error("El backend no devolvió la hoja.");
  const cara = numero(o.cara, pedido.cara);
  return {
    pieza: pedido.pieza,
    unidad: pedido.unidad,
    cara,
    caras: Math.max(cara, numero(o.caras, 1)),
    anchoPt: numero(o.ancho_pt, 595),
    altoPt: numero(o.alto_pt, 842),
    imagen,
  };
}

export async function apiVistaImpresa(pedido: PedidoDeCara): Promise<CaraImpresa> {
  const r = await handle<unknown>(
    await apiFetch("/api/recopiladores/campaigns/territorial/vista-impresa", {
      method: "POST",
      headers: headers({ "Content-Type": "application/json" }),
      body: JSON.stringify({
        id: pedido.campaignId,
        pieza: pedido.pieza,
        unidad: pedido.unidad,
        cara: pedido.cara,
        ...(pedido.dimColumnas ? { dim_columnas: pedido.dimColumnas } : {}),
      }),
    }),
  );
  return normalizarCaraImpresa(r, pedido);
}
