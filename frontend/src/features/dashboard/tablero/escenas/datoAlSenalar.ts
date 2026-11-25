/**
 * Dato al señalar (prototipo aprobado de comparar, `acciones.js`, `senalar`): al pasar el puntero o el foco de teclado por
 * una marca del gráfico en foco, junto a ella van su cifra, su opción, su grupo y su base, tal como llegaron en la celda que
 * el bloque dibuja. Es donde se lee un tramo angosto o un punto chico.
 *
 * Nada se calcula: la cifra es la de la celda; la base, su denominador; la diferencia frente al total, la que el motor
 * envió para esa celda (`diferencia`), y si no viaja no se muestra. Una celda sin cifra dice su causa, como en el bloque
 * (`bloques/causas.ts`); un grupo con menos casos que el mínimo lleva su marca de base pequeña, la misma regla de la trama
 * del dibujo. Archivo puro: lo prueba `datoAlSenalar.test.ts`.
 */

import { createContext } from "react";
import { causaCortaDeFila, notaDeConteo } from "../bloques/causas";
import { formatoCasos, formatoDecimal, formatoDiferencia, formatoPorcentaje } from "../modelo/formato";
import type { Celda, MinimoCasos, Resultado } from "../modelo/tipos";

/** La marca señalada: la celda que dibuja y el resultado de su bloque. */
export type Senalado = { celda: Celda; resultado: Resultado | null; comparado: boolean; bloque: string };

/** Quien muestra el dato (la sala): el bloque le avisa qué marca se señala, o `null` al salir de ella. */
export const ContextoDelSenalar = createContext<((s: Senalado | null) => void) | null>(null);

export type DatoSenalado = {
  /** Cifra tal como llegó, o `null` si la celda no la tiene. */
  cifra: string | null;
  /** La opción, y el tramo de la escala si lo hay. */
  opcion: string;
  /** "Mujer, 655 casos" en un comparado; "Total, 1,283 casos" en su total; "Base: 1,283 casos" sin comparar. */
  grupo: string | null;
  /** Por qué no hay cifra, o la marca de protección (base pequeña, conteo). */
  proteccion: string | null;
  /** "+3.2 puntos frente al total", solo si el motor la envió. */
  diferencia: string | null;
};

const cifraDe = (x: number, escala: Resultado["escala"]): string => (escala === "proporcion" ? formatoPorcentaje(x, 1) : escala === "conteo" ? formatoCasos(x) : formatoDecimal(x, 1));

export function datoSenalado(s: Senalado, minimo: MinimoCasos): DatoSenalado | null {
  const { celda, resultado: r, comparado } = s;
  // En un comparado el grupo va en su línea: la opción se dice sin él. La celda de un cruce lo trae en su rótulo, detrás
  // ("Empleo formal, Mujer") o delante (las apiladas por grupo: "Villa Aurora, Empleo formal").
  const seg = celda.segmento_etiqueta?.trim() ?? "";
  const sinElGrupo = (t: string) => (t.endsWith(`, ${seg}`) ? t.slice(0, -(seg.length + 2)) : t.startsWith(`${seg}, `) ? t.slice(seg.length + 2) : t);
  const propia = comparado && seg ? sinElGrupo(celda.etiqueta) : celda.etiqueta;
  const opcion = [propia, comparado ? null : seg].filter((x): x is string => !!x && !!x.trim()).join(": ") || celda.etiqueta;
  if (!opcion.trim()) return null;
  const base = celda.denominador ?? (comparado ? null : (r?.base ?? null));
  const casosDeLaBase = base !== null ? formatoCasos(base) : "";
  const grupo = comparado
    ? [celda.segmento_etiqueta?.trim() || "Total", casosDeLaBase].filter(Boolean).join(", ")
    : casosDeLaBase
      ? `Base: ${casosDeLaBase}`
      : null;
  if (celda.estado === "base_insuficiente") {
    return { cifra: celda.n !== null ? formatoCasos(celda.n) : null, opcion, grupo, proteccion: notaDeConteo(minimo), diferencia: null };
  }
  if (celda.estado !== "publicable" || celda.valor === null || !r || r.escala === "ficha") {
    return { cifra: null, opcion, grupo, proteccion: r ? causaCortaDeFila(celda, r, minimo) : "Sin cifra", diferencia: null };
  }
  const chica = comparado && base !== null && base > 0 && base < minimo.insuficiente;
  const diferencia = celda.diferencia !== null && Number.isFinite(celda.diferencia) ? `${formatoDiferencia(celda.diferencia, r.escala, 1)} frente al total` : null;
  return { cifra: cifraDe(celda.valor, r.escala), opcion, grupo, proteccion: chica ? "Base pequeña" : null, diferencia };
}
