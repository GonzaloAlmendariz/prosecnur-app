/**
 * Lo que un tablero ya tiene declarado y que se perdería al aplicarle una plantilla
 * (QA de E3: la plantilla reemplaza el documento entero, también lo hecho en Datos).
 * Vacío si no hay nada que perder. Puro: lo prueba `contenidoDelTablero.test.ts`.
 */

import { formatoConteoDe } from "../../../../lib/formatoNumero";
import type { Tablero } from "../modelo/tipos";

export function contenidoQueSeReemplaza(t: Tablero): string[] {
  const partes: string[] = [];
  if (t.paginas.length) partes.push(formatoConteoDe(t.paginas.length, "página"));
  if (t.cortes.variables.length) partes.push(formatoConteoDe(t.cortes.variables.length, "filtro declarado", "filtros declarados"));
  const conGrupos = Object.keys(t.agrupaciones).length;
  if (conGrupos) partes.push(`Agrupaciones en ${formatoConteoDe(conGrupos, "pregunta")}`);
  const rotulos = Object.keys(t.rotulos).length;
  if (rotulos) partes.push(formatoConteoDe(rotulos, "rótulo"));
  if (t.excluidas.length) partes.push(formatoConteoDe(t.excluidas.length, "pregunta sacada del tablero", "preguntas sacadas del tablero"));
  return partes;
}
