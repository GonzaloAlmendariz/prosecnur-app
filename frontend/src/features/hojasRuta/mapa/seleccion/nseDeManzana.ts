import { NSE } from "../territorio/TerritorioGraficos";

/**
 * NSE de una manzana sorteada (Z8, 2026-11-15). La tabla de la selección leía `nse_nivel` del bloque, que el sorteo
 * no trae, y salía "S/D" en las 150 filas mientras "¿Se parece al marco?" repartía las mismas titulares por NSE
 * leyendo la manzana del marco. Las dos superficies leen ahora la misma fuente: la manzana del marco cargado,
 * cruzada por `id_manzana`. Si el distrito ya está cargado y la manzana no aparece, se dice; no se pone un sin dato.
 */

export type CruceNse = "marco" | "fuera-del-marco" | "marco-sin-cargar";

export type NseDeBloque = {
  /** Nivel del marco: 1 alto a 5 bajo, 0 sin dato; null si no se pudo cruzar. */
  nivel: number | null;
  texto: string;
  cruce: CruceNse;
};

type ManzanaDelMarco = { nse: number };
type BloqueSorteado = { id_manzana: string; ubigeo?: string | null };

const ROTULO = new Map(NSE.map(([nivel, rotulo]) => [nivel, rotulo] as const));

export const TEXTO_FUERA_DEL_MARCO = "No está en el marco";
export const TEXTO_MARCO_SIN_CARGAR = "Cargando";

export function rotuloNse(nivel: number): string {
  return ROTULO.get(nivel) ?? ROTULO.get(0) ?? "Sin dato";
}

/**
 * Lector de NSE por bloque. `manzanaPorId` es el mismo índice del marco que alimenta "¿Se parece al marco?";
 * `ubigeosCargados` distingue la manzana que falta en un distrito ya cargado de la que todavía no llegó.
 */
export function lectorNseDelMarco(
  manzanaPorId: ReadonlyMap<string, ManzanaDelMarco>,
  ubigeosCargados: ReadonlySet<string>,
): (bloque: BloqueSorteado) => NseDeBloque {
  return (bloque) => {
    const manzana = manzanaPorId.get(String(bloque.id_manzana));
    if (manzana) {
      const nivel = Number.isFinite(manzana.nse) ? manzana.nse : 0;
      return { nivel, texto: rotuloNse(nivel), cruce: "marco" };
    }
    const ubigeo = String(bloque.ubigeo ?? "") || String(bloque.id_manzana).slice(0, 6);
    if (ubigeosCargados.has(ubigeo)) return { nivel: null, texto: TEXTO_FUERA_DEL_MARCO, cruce: "fuera-del-marco" };
    return { nivel: null, texto: TEXTO_MARCO_SIN_CARGAR, cruce: "marco-sin-cargar" };
  };
}

/** Orden de la columna: de alto a bajo, luego sin dato y al final lo que no cruzó. */
export function ordenNse(dato: NseDeBloque): number {
  if (dato.nivel === null) return dato.cruce === "fuera-del-marco" ? 7 : 8;
  return dato.nivel === 0 ? 6 : dato.nivel;
}
