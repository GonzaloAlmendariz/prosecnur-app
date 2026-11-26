/**
 * Lo que dibujan Total y línea por nivel y Cobertura y participación (diseño de gráficos de resumen; motor
 * `dashboard_tablero_lineas_nivel.R` y `dashboard_tablero_cobertura.R`), armado desde lo que publica el motor:
 *
 * - Línea por nivel: los niveles con su base, una serie por opción o agrupación con su total y un punto por nivel. Un
 *   punto sin valor (nivel con menos casos que el mínimo, celda que no se publica) corta la línea; uno de grupo chico
 *   se dibuja con trama.
 * - Cobertura: un público por base con sus casos, su padrón, su tasa y su meta; el motivo cuando no hay tasa.
 *
 * Aquí no se calcula ninguna cifra: totales, porcentajes, tasas y metas llegan del motor ya redondeados. Las marcas del
 * eje vertical son geometría del dibujo (`marcasDelEje`, la de Líneas), no se publican.
 *
 * Archivo puro: lo prueba `resumen.test.tsx`.
 */

import { ESPACIO_PORCENTAJE, formatoDecimal, formatoEntero } from "../../modelo/formato";
import type { CoberturaDelResultado, EstadoDePuntoDeNivel, PublicoDeCobertura, Resultado } from "../../modelo/tipos";
import { marcasDelEje } from "../Lineas";

export type NivelParaDibujar = { codigo: string; etiqueta: string; base: number | null };

export type SerieParaDibujar = {
  codigo: string;
  etiqueta: string;
  total: number | null;
  /** Un valor de 0 a 100 por nivel, en el orden de `niveles`; `null` donde no se publica. */
  valores: (number | null)[];
  /** Por nivel: el punto va con trama (base de `suprimir` a `insuficiente` - 1). */
  chicos: boolean[];
  estados: EstadoDePuntoDeNivel[];
};

export type LineasNivelParaDibujar = {
  niveles: NivelParaDibujar[];
  series: SerieParaDibujar[];
  /** Marcas del eje vertical, de 0 a 100. */
  eje: { lo: number; hi: number; marcas: number[] };
  /** Alguna serie tiene un nivel sin cifra: la línea se corta y se dice por qué. */
  huecos: boolean;
  chicos: boolean;
};

/** `null` si el resultado no trae la línea por nivel (un paquete anterior al motor). */
export function armarLineasNivel(r: Resultado): LineasNivelParaDibujar | null {
  const x = r.lineas_nivel;
  if (!x) return null;
  const niveles = x.niveles.map((n) => ({ codigo: n.codigo, etiqueta: n.etiqueta, base: n.base }));
  const series = x.series.map((s): SerieParaDibujar => {
    const porNivel = new Map(s.puntos.map((p) => [p.nivel, p]));
    const puntos = niveles.map((n) => porNivel.get(n.codigo) ?? null);
    return {
      codigo: s.codigo,
      etiqueta: s.etiqueta,
      total: s.total,
      valores: puntos.map((p) => p?.valor ?? null),
      chicos: puntos.map((p) => p?.estado === "grupo_chico" && p.valor !== null),
      estados: puntos.map((p) => p?.estado ?? "error"),
    };
  });
  const valores = series.flatMap((s) => s.valores.filter((v): v is number => v !== null));
  const e = marcasDelEje(valores.map((v) => v / 100), { tipo: "proporcion", min: 0, max: 1 });
  return {
    niveles,
    series,
    eje: { lo: e.lo * 100, hi: e.hi * 100, marcas: e.marcas.map((m) => Math.round(m * 100)) },
    huecos: series.some((s) => s.valores.some((v) => v === null)),
    chicos: series.some((s) => s.chicos.some(Boolean)),
  };
}

/** Un porcentaje del motor (de 0 a 100, ya redondeado), escrito con un decimal. */
export const textoDePorcentaje = (v: number | null): string | null => (v === null ? null : `${formatoDecimal(v, 1)}${ESPACIO_PORCENTAJE}%`);

/** Por qué un nivel no tiene cifra en la tabla equivalente, en una frase corta. */
export function causaDePuntoDeNivel(e: EstadoDePuntoDeNivel, suprimir: number, insuficiente: number): string {
  if (e === "base_pequena_grupo") return `Menos de ${suprimir} casos`;
  if (e === "base_insuficiente") return `Menos de ${insuficiente} casos`;
  if (e === "sin_casos") return "Sin casos";
  return "No se publica";
}

export type CoberturaParaDibujar = {
  publicos: PublicoDeCobertura[];
  conTasa: boolean;
  conMeta: boolean;
};

/** `null` si el resultado no trae la cobertura (un paquete anterior al motor). */
export function armarCobertura(r: Resultado): CoberturaParaDibujar | null {
  const c: CoberturaDelResultado | undefined = r.cobertura;
  if (!c) return null;
  return { publicos: c.publicos, conTasa: c.con_tasa, conMeta: c.con_meta };
}

/** "52 de 80" con padrón; "52" sin él; "Sin cifra" si los casos no se publican. */
export function textoDeCasos(p: PublicoDeCobertura): string {
  if (p.casos === null) return "Sin cifra";
  return p.padron !== null ? `${formatoEntero(p.casos)} de ${formatoEntero(p.padron)}` : formatoEntero(p.casos);
}

/** Por qué un público no tiene tasa, en una frase corta; `null` si la tiene. */
export function causaSinTasa(p: PublicoDeCobertura, suprimir: number): string | null {
  if (p.tasa !== null) return null;
  if (p.estado === "suprimida") return `Menos de ${suprimir} casos`;
  if (p.estado === "sobre_padron") return "Más casos que padrón";
  if (p.estado === "sin_padron") return "Sin padrón";
  return "Sin tasa";
}
