// Opciones de una pregunta que elige a un miembro de un listado (`select_one ${nombre}`, C4, 2026-12-06): una por
// cada vuelta de la repetición que contiene `nombre` con esa respuesta dada, en orden. Como en la plataforma, el
// código y el texto de la opción son la respuesta misma.

import type { ChoiceItem } from "../../types";
import { claveInstancia, type ContextoPrueba } from "./repeticionesPrueba";

const REFERENCIA = /^\$\{\s*([A-Za-z_][\w.-]*)\s*\}$/;

/** La pregunta del listado que da las opciones, o null si la lista es una de choices. */
export const preguntaDelListado = (lista: string): string | null => REFERENCIA.exec(lista.trim())?.[1] ?? null;

export function opcionesDeListado(lista: string, ctx: Pick<ContextoPrueba, "valores" | "instancias" | "repeticiones">): ChoiceItem[] | null {
  const pregunta = preguntaDelListado(lista);
  if (!pregunta) return null;
  const rep = [...ctx.repeticiones.values()].find((r) => r.hijos.has(pregunta));
  if (!rep) return [];
  const vistas = new Set<string>();
  const out: ChoiceItem[] = [];
  for (let k = 1; k <= (ctx.instancias.get(rep.nombre) ?? 0); k += 1) {
    const v = ctx.valores[claveInstancia(pregunta, k)];
    const texto = typeof v === "string" ? v.trim() : "";
    if (!texto || vistas.has(texto)) continue;
    vistas.add(texto);
    out.push({ rowIndex: -k, name: texto, label: texto });
  }
  return out;
}

/** Las listas del formulario más las que salen de un listado, con las respuestas de la prueba en curso. */
export function listasConListados(
  choicesByList: ReadonlyMap<string, ChoiceItem[]>,
  listas: Iterable<string>,
  ctx: Pick<ContextoPrueba, "valores" | "instancias" | "repeticiones">,
): Map<string, ChoiceItem[]> {
  const out = new Map(choicesByList);
  for (const lista of listas) {
    const ops = opcionesDeListado(lista, ctx);
    if (ops) out.set(lista, ops);
  }
  return out;
}
