import type { ExplorarUnivariadoResult } from "../../../../api/validacion";
import { cifrasClave, resolverBase, type Cifra } from "./explorarModelo";

/** Una medida de la pregunta en las dos bases. */
export type FilaDeMedida = { medida: string; recibida: string; limpia: string; cambia: boolean };

type Lectura = Pick<ExplorarUnivariadoResult, "kpis" | "tipo" | "dist" | "n_total" | "n_tras_filtro">;

/** El rótulo concuerda con su cifra; aquí la fila es una sola para las dos bases, así que va en plural. */
const EN_PLURAL: Record<string, string> = { "atípico": "atípicos", "día con casos": "días con casos" };

const mayuscula = (t: string) => t.charAt(0).toLocaleUpperCase("es") + t.slice(1);

function cifrasDe(uni: Lectura): Map<string, string> {
  const base = resolverBase(uni as ExplorarUnivariadoResult, uni.dist ?? null, null);
  const filas = new Map<string, string>();
  cifrasClave(uni, uni.dist, null, base).forEach((c: Cifra, i) => {
    // "responden, de 420": la base va con la cifra, porque las dos pueden tener casos distintos.
    if (i === 0 && base.responden !== null) filas.set("Responden", `${c.valor} de ${base.nCasos.toLocaleString("en-US")}`);
    else if (!/^(veces|día con más casos)/u.test(c.rotulo)) filas.set(mayuscula(EN_PLURAL[c.rotulo] ?? c.rotulo), c.valor);
  });
  return filas;
}

/** Porcentajes de cada opción, con su conteo, en las dos bases. */
function opcionesDe(uni: Lectura): Map<string, string> {
  return new Map((uni.dist?.filas ?? []).map((f) => [f.etiqueta || f.codigo, `${f.n.toLocaleString("en-US")} (${f.pct.toFixed(1)} %)`]));
}

/** Las medidas de la pregunta en la base recibida y en la limpia, una por fila. */
export function filasDeMedidas(recibida: Lectura, limpia: Lectura): FilaDeMedida[] {
  const unir = (a: Map<string, string>, b: Map<string, string>, vacio: string): FilaDeMedida[] =>
    [...new Set([...a.keys(), ...b.keys()])].map((medida) => {
      const r = a.get(medida) ?? vacio;
      const l = b.get(medida) ?? vacio;
      return { medida, recibida: r, limpia: l, cambia: r !== l };
    });
  const deOpciones = Boolean(recibida.dist?.filas?.length || limpia.dist?.filas?.length);
  const cifras = unir(cifrasDe(recibida), cifrasDe(limpia), "Sin dato");
  // En una pregunta de opciones las medidas son sus opciones: "opciones usadas" repetiría esa lista.
  return deOpciones
    ? [...cifras.filter((f) => f.medida === "Responden" || f.medida === "Sin respuesta"), ...unir(opcionesDe(recibida), opcionesDe(limpia), "0 (0.0 %)")]
    : cifras;
}

/** Qué pasó con los casos y los valores de la pregunta, en una oración. */
export function resumenDeDiferencias(d: { n_cambios: number; n_excluidos: number }): string {
  const n = (x: number, uno: string, varios: string) => `${x.toLocaleString("en-US")} ${x === 1 ? uno : varios}`;
  const valores = d.n_cambios ? `${n(d.n_cambios, "valor cambiado", "valores cambiados")} en esta pregunta.` : "Sin valores cambiados en esta pregunta.";
  const excluidos = d.n_excluidos ? ` ${n(d.n_excluidos, "caso excluido", "casos excluidos")} de la base limpia.` : "";
  return valores + excluidos;
}
