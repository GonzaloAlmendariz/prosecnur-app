// La línea que describe un bloque contraído y la fila del gráfico: qué es cada barra y cuántas cosas compara.

import { formatoConteo } from "../../../lib/formatoNumero";
import { preguntasDeBloque, temasDe, tipoDeBloque, type Registro } from "./modeloBloques";

const cuenta = (n: number, uno: string, varios: string) => `${formatoConteo(n)} ${n === 1 ? uno : varios}`;

/** "4 enunciados, 12 barras", "6 preguntas", "1 pregunta por grupos". */
export function resumenDeBloque(b: Readonly<Registro>): string {
  const tipo = tipoDeBloque(b);
  const refs = preguntasDeBloque(b);
  if (tipo === "publico") {
    const enunciados = cuenta(temasDe(b.vars, b.titulos_grupo).length, "enunciado", "enunciados");
    return refs.length ? `${enunciados}, ${cuenta(refs.length, "barra", "barras")}` : enunciados;
  }
  if (!refs.length) return "Sin preguntas";
  return `${cuenta(refs.length, "pregunta", "preguntas")}${tipo === "grupo" ? " por grupos" : ""}`;
}
