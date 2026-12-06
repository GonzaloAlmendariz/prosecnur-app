// Opciones de una pregunta que elige a un miembro de un listado (`select_one ${nombre}`, C4, 2026-12-06): una por
// cada vuelta de la repetición que contiene `nombre` con esa respuesta dada, en orden. Como en la plataforma, el
// código y el texto de la opción son la respuesta misma.

import { evaluateExpr, UnsupportedExpressionError, type SimAnswers } from "../../logic/evaluate";
import { parseExpressionLectura } from "../../logic/parse";
import type { BuilderStructure, ChoiceItem } from "../../types";
import { claveInstancia, rutasDe, vistaDeRuta, type ContextoPrueba } from "./repeticionesPrueba";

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
  rutasDe(ctx, rep).forEach((ruta, i) => {
    const v = ctx.valores[claveInstancia(pregunta, ruta)];
    const texto = typeof v === "string" ? v.trim() : "";
    if (!texto || vistas.has(texto)) return;
    vistas.add(texto);
    out.push({ rowIndex: -(i + 1), name: texto, label: texto });
  });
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

/**
 * El filtro de una pregunta que elige de un listado (B11, 2026-12-06): `choice_filter` se evalúa en cada vuelta del
 * listado, con las preguntas de la vuelta en esa vuelta y las de fuera como están (pyxform lo escribe así:
 * `/data/miembros[ ./edad >= 18]`). Devuelve, por fila de la pregunta, las respuestas que quedan; y las filas cuyo
 * filtro Probar no sabe evaluar, para avisarlo en vez de mostrar el listado entero sin decirlo.
 */
export function filtrosDeListado(
  structure: Pick<BuilderStructure, "outline"> | null,
  ctx: ContextoPrueba,
  contexto: SimAnswers,
): { visibles: Map<number, ReadonlySet<string>>; sinAplicar: Set<number> } {
  const visibles = new Map<number, ReadonlySet<string>>();
  const sinAplicar = new Set<number>();
  for (const n of structure?.outline ?? []) {
    const pregunta = preguntaDelListado(n.typeInfo.listName ?? "");
    const raw = n.choiceFilter?.trim();
    if (!pregunta || !raw) continue;
    const rep = [...ctx.repeticiones.values()].find((r) => r.hijos.has(pregunta));
    const ast = parseExpressionLectura(raw);
    if (!rep || !ast || ast.kind === "raw") { sinAplicar.add(n.rowIndex); continue; }
    try {
      const quedan = new Set<string>();
      for (const ruta of rutasDe(ctx, rep)) {
        const vista = vistaDeRuta(contexto, ctx.repeticiones, rep, ruta);
        const v = evaluateExpr(ctx.preparar(rep.id, ruta)(ast, vista), vista);
        const texto = vista[pregunta];
        if ((v === true || (typeof v === "number" && v !== 0)) && typeof texto === "string" && texto.trim()) quedan.add(texto.trim());
      }
      visibles.set(n.rowIndex, quedan);
    } catch (e) {
      if (!(e instanceof UnsupportedExpressionError)) throw e;
      sinAplicar.add(n.rowIndex);
    }
  }
  return { visibles, sinAplicar };
}
