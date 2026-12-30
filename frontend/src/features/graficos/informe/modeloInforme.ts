// Pestaña Informe de Gráficos (GI1, revamp aprobado el 2026-12-19): lo que se declara una vez para todo el informe.
// Puro: qué partes tiene, cómo se lee la parte del `foco` (también los focos viejos de Reglas) y qué dice cada una.

import { formatoConteo, formatoDecimal } from "../../../lib/formatoNumero";
import type { ReglaDiferencias } from "../../../api/graficosDiferencias";
import { nombrePrueba, rotuloAlfa } from "../laminas/diferencias/modeloDiferencias";

export type ParteInforme = "compara" | "mediciones" | "ficha" | "reglas" | "estilo-cliente" | "llevar";

export const PARTES_INFORME: readonly { clave: ParteInforme; rotulo: string }[] = [
  { clave: "compara", rotulo: "Comparaciones" },
  { clave: "mediciones", rotulo: "Mediciones anteriores" },
  { clave: "ficha", rotulo: "Ficha técnica" },
  { clave: "reglas", rotulo: "Reglas" },
  { clave: "estilo-cliente", rotulo: "Estilo de cliente" },
  { clave: "llevar", rotulo: "Llevar a otro proyecto" },
];

/** Los `foco` de la pestaña Reglas de antes (`?pestana=reglas&foco=otros`): abren la parte Reglas y su regla. */
const FOCOS_DE_REGLAS = new Set(["calculos", "redondeo", "casos", "base", "otros"]);

export function parteDeInforme(foco: string | null | undefined): ParteInforme {
  const f = (foco ?? "").trim().toLowerCase();
  const directa = PARTES_INFORME.find((p) => p.clave === f)?.clave;
  if (directa) return directa;
  if (FOCOS_DE_REGLAS.has(f)) return "reglas";
  return "compara";
}

/** La regla de diferencias en una línea: prueba, nivel, diferencia mínima y casos por grupo. */
export function reglaEnPalabras(r: Pick<ReglaDiferencias, "prueba" | "conglomerado" | "alfa" | "umbral_puntos" | "base_minima">): string {
  const minimo = r.umbral_puntos > 0 ? `diferencia de al menos ${formatoDecimal(r.umbral_puntos)} puntos` : "sin diferencia mínima";
  const casos = `${formatoConteo(r.base_minima)} casos o más por grupo`;
  const prueba = nombrePrueba(r);
  return (r.prueba === "umbral" ? [prueba, minimo, casos] : [prueba, rotuloAlfa(r.alfa), minimo, casos]).join(", ");
}

export type PublicosDelInforme = {
  /** "3 bases", "Una base". */
  rotulo: string;
  /** Lo que el informe compara hoy, dicho en una frase. */
  texto: string;
  nombres: string[];
};

/**
 * Qué compara el informe (G12: un público es el grupo que el informe compara, venga de otra base o de una variable de
 * la misma base). Con varias bases, cada base es un público; con una, los públicos salen de partir cada gráfico por una
 * variable.
 */
export function publicosDelInforme(bases: readonly string[], porBase: boolean): PublicosDelInforme {
  if (bases.length >= 2) {
    return {
      rotulo: `${formatoConteo(bases.length)} bases`,
      texto: porBase
        ? "Cada base tiene su propio informe; el informe compartido las junta en un solo PowerPoint."
        : "Cada base es un público del informe. Un gráfico los compara cuando se parte por públicos.",
      nombres: [...bases],
    };
  }
  return {
    rotulo: "Una base",
    texto: "El estudio tiene una base. Los grupos se comparan partiendo cada gráfico por una variable, como el sexo o la carrera.",
    nombres: [],
  };
}

/** "Del 3 al 21 de noviembre de 2026", "Desde el 3 de noviembre de 2026" o vacío. */
export function textoVentana(inicio: string, fin: string): string {
  const fecha = (iso: string) => {
    const m = /^(\d{4})-(\d{2})-(\d{2})$/.exec(iso);
    if (!m) return "";
    const meses = ["enero", "febrero", "marzo", "abril", "mayo", "junio", "julio", "agosto", "setiembre", "octubre", "noviembre", "diciembre"];
    return `${Number(m[3])} de ${meses[Number(m[2]) - 1]} de ${m[1]}`;
  };
  const a = fecha(inicio);
  const b = fecha(fin);
  if (a && b) return `Del ${a} al ${b}`;
  if (a) return `Desde el ${a}`;
  if (b) return `Hasta el ${b}`;
  return "";
}
