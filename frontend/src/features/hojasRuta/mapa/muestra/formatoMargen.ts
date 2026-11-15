import type { HojasRutaSampleSizeConfig } from "../../../../api/hojasRuta";
import { SIN_CIFRA } from "../../../../lib/formatoNumero";

/**
 * Z11: el margen de error es la semiamplitud del intervalo de una proporción, así que se escribe en
 * puntos porcentuales ("±2.8 pp") en todo Hojas de ruta, desde aquí. Antes Ajustes decía "pp" y Muestra
 * "%" para la misma cifra.
 */
const fijos = new Map<number, Intl.NumberFormat>();
function conDecimales(d: number): Intl.NumberFormat {
  const clave = Math.max(0, Math.min(3, Math.trunc(d)));
  let f = fijos.get(clave);
  if (!f) {
    f = new Intl.NumberFormat("es-PE", { minimumFractionDigits: clave, maximumFractionDigits: clave });
    fijos.set(clave, f);
  }
  return f;
}

/** Margen como fracción (0.028) a "±2.8 pp"; sin dato, la marca de cifra ausente de la app. */
export function formatoMargen(m: number | null | undefined, decimales = 1): string {
  if (m == null || !Number.isFinite(m)) return SIN_CIFRA;
  return `±${conDecimales(decimales).format(m * 100)} pp`;
}

/** `sinCorregir`: el DEFF no pasa de 1 con rutas de varias entrevistas (el margen ignora el conglomerado). */
export type OrigenDeff = { valor: string; origen: string; supuesto: boolean; sinCorregir: boolean };

/**
 * El DEFF con el que se calcula el margen y de dónde sale. Un DEFF 1 sin declarar con rutas de varias
 * entrevistas no corrige por el conglomerado: el margen sale más estrecho de lo que será, y se dice.
 */
export function origenDelDeff(s: Pick<HojasRutaSampleSizeConfig, "design_effect" | "design_effect_fuente" | "icc_aplicado">, porRuta: number): OrigenDeff {
  const d = s.design_effect;
  const valor = conDecimales(Math.abs(d * 10 - Math.round(d * 10)) < 1e-9 ? 1 : 2).format(d);
  const fuente = s.design_effect_fuente ?? "por_declarar";
  const sinCorregir = d <= 1 && porRuta > 1;
  if (fuente === "icc_biblioteca" && s.icc_aplicado) return { valor, origen: `ICC de ${s.icc_aplicado.estudio || s.icc_aplicado.id}`, supuesto: false, sinCorregir };
  if (fuente === "manual") return { valor, origen: "escrito a mano", supuesto: false, sinCorregir };
  // Heredado sin fuente o sin declarar: nadie lo midió, así que es un supuesto.
  return { valor, origen: fuente === "legado" ? "heredado sin fuente" : "sin declarar", supuesto: true, sinCorregir };
}

/** La frase completa: "DEFF 1.0, heredado sin fuente, no corrige por rutas de 8". */
export const frasesDeff = (o: OrigenDeff, porRuta: number) => `DEFF ${o.valor}, ${o.origen}${o.sinCorregir ? `, no corrige por rutas de ${porRuta}` : ""}`;
