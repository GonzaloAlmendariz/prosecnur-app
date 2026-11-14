// Carga › Variables (C-13 de la segunda pasada): los valores que una columna
// de la base trae, para el inspector. Salen de `GET /api/carga/codigos-observados`
// (la base pedida, conteo sin ponderar); aquí solo se ordenan y se recortan.

import type { CodigosObservados } from "../../../../api/codigosObservados";
import { TEXTO_IDENTIFICADOR, TEXTO_TIPO_DESCONOCIDO } from "../../codigosObservadosModel";
import { formatoConteo, formatoDecimal } from "../../../../lib/formatoNumero";

/** Cuántos valores se muestran; el resto se cuenta debajo. */
export const VALORES_VISIBLES = 8;

export type ValorDeColumna = {
  codigo: string;
  etiqueta: string;
  n: number;
  /** Sobre los casos con dato de la columna (`n_validos`). */
  porcentaje: number | null;
};

export type ValoresDeColumna =
  | { tipo: "lista"; filas: ValorDeColumna[]; resto: number; truncado: boolean; nValidos: number }
  | { tipo: "no-listable"; aviso: string }
  | { tipo: "sin-valores" };

/** Los valores más frecuentes primero; a igual frecuencia, el orden en que llegan. */
export function valoresDeColumna(datos: CodigosObservados, max = VALORES_VISIBLES): ValoresDeColumna {
  if (datos.tipo === "texto") return { tipo: "no-listable", aviso: "Texto libre: sus valores no se listan." };
  if (datos.tipo === "identificador") return { tipo: "no-listable", aviso: TEXTO_IDENTIFICADOR };
  if (datos.tipo === "desconocido") return { tipo: "no-listable", aviso: TEXTO_TIPO_DESCONOCIDO };
  const conCasos = datos.codigos.filter((c) => c.n > 0);
  if (conCasos.length === 0) return { tipo: "sin-valores" };
  const ordenados = conCasos
    .map((c, i) => ({ c, i }))
    .sort((a, b) => b.c.n - a.c.n || a.i - b.i)
    .map(({ c }) => c);
  const base = datos.n_validos;
  return {
    tipo: "lista",
    filas: ordenados.slice(0, max).map((c) => ({
      codigo: c.codigo,
      etiqueta: c.etiqueta,
      n: c.n,
      porcentaje: base > 0 ? (c.n / base) * 100 : null,
    })),
    resto: Math.max(0, ordenados.length - max),
    truncado: datos.truncado,
    nValidos: base,
  };
}

/** "421 (52.6 %)": conteo y porcentaje juntos. */
export function textoDeValor(v: Pick<ValorDeColumna, "n" | "porcentaje">): string {
  return v.porcentaje === null ? formatoConteo(v.n) : `${formatoConteo(v.n)} (${formatoDecimal(v.porcentaje, 1)} %)`;
}

/** La línea bajo la lista: cuántos valores más hay. */
export function textoDelResto(resto: number, truncado: boolean): string | null {
  if (resto === 0 && !truncado) return null;
  if (truncado) return resto > 0 ? `${formatoConteo(resto)} valores más y otros que no se listan` : "Hay más valores que no se listan";
  return resto === 1 ? "1 valor más" : `${formatoConteo(resto)} valores más`;
}
