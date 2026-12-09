// "Responder la sección" de Probar (2026-12-09): una respuesta de ejemplo para cada pregunta visible sin responder,
// para recorrer los saltos sin escribir a mano. La respuesta respeta las opciones que el filtro deja ver y la
// restricción de la pregunta; si ningún valor de ejemplo la cumple, la pregunta queda sin responder y se dice.

import type { BuilderNode } from "../../types";
import { rangeParamsForNode } from "../../canvas/previewInputs";
import { restriccionIncumplida } from "./modeloFinalizar";
import type { SimValue } from "./modeloRecorrido";

/** Números que se prueban, en orden al azar, hasta dar con uno que la restricción acepte. */
const NUMEROS = [1, 2, 3, 4, 5, 6, 8, 10, 12, 15, 18, 20, 25, 30, 40, 50, 60, 100, 0];

export const TEXTO_DE_EJEMPLO = "Respuesta de ejemplo";

export type NodoParaEjemplo = Pick<BuilderNode, "name" | "constraint" | "constraint_message" | "relevant" | "calculation" | "choiceFilter"> & {
  typeInfo: Pick<BuilderNode["typeInfo"], "base">;
  parameters?: string;
};

/** Los valores del riel de un rango (start, end y step), sin pasar de 200. */
function valoresDelRango(node: NodoParaEjemplo): string[] {
  const { start, end, step } = rangeParamsForNode(node);
  const out: string[] = [];
  for (let v = start; v <= end + 1e-9 && out.length < 200; v += step) out.push(String(Math.round(v * 1e6) / 1e6));
  return out;
}

function barajar<T>(xs: readonly T[], azar: () => number): T[] {
  const out = [...xs];
  for (let i = out.length - 1; i > 0; i--) {
    const j = Math.floor(azar() * (i + 1));
    [out[i], out[j]] = [out[j], out[i]];
  }
  return out;
}

/** El ejemplo que da el mensaje de la regla ("Use 3 letras y 4 dígitos, por ejemplo ABC1234"), si lo da. */
export function ejemploDelMensaje(mensaje: string | undefined): string | null {
  const m = /por ejemplo:?\s*"?([^\s",;]+?)"?(?:[\s,;.]|$)/i.exec(mensaje ?? "");
  return m ? m[1]! : null;
}

/**
 * Las opciones de `name` que alguna condición pide para abrir algo: `${name} = 'x'` o `selected(${name}, 'x')`.
 * "Responder todo" las prefiere, para llegar al final en vez de cortar en el consentimiento.
 */
export function opcionesQueAbren(name: string, condiciones: readonly string[]): Set<string> {
  const out = new Set<string>();
  if (!name) return out;
  const n = name.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
  const igual = new RegExp(`\\$\\{${n}\\}\\s*=\\s*['"]([^'"]+)['"]`, "g");
  const marcada = new RegExp(`selected\\(\\s*\\$\\{${n}\\}\\s*,\\s*['"]([^'"]+)['"]`, "g");
  for (const c of condiciones) {
    for (const m of c.matchAll(igual)) out.add(m[1]!);
    for (const m of c.matchAll(marcada)) out.add(m[1]!);
  }
  return out;
}

function fechaLocal(d: Date): string {
  const dd = (n: number) => String(n).padStart(2, "0");
  return `${d.getFullYear()}-${dd(d.getMonth() + 1)}-${dd(d.getDate())}`;
}

/**
 * Una respuesta de ejemplo para `node`, o null si el tipo no se llena solo (hora, rango, código de barras) o si
 * ningún valor de ejemplo cumple su restricción. `opciones` son los códigos que la pregunta muestra ahora.
 */
export function respuestaDeEjemplo(
  node: NodoParaEjemplo,
  opciones: readonly string[] | null,
  respuestas: Readonly<Record<string, SimValue>>,
  azar: () => number = Math.random,
  hoy: Date = new Date(),
  preferidas: ReadonlySet<string> = new Set(),
): SimValue | null {
  const pasa = (v: SimValue) => restriccionIncumplida(node, v, { ...respuestas, [node.name]: v }) === null;
  const primera = (candidatas: readonly SimValue[]) => candidatas.find(pasa) ?? null;
  switch (node.typeInfo.base) {
    case "select_one": {
      // "Otro" abre un campo de texto que no se llena: se elige entre las opciones propias de la lista.
      const propias = barajar((opciones ?? []).filter((o) => o !== "other"), azar);
      return primera([...propias.filter((o) => preferidas.has(o)), ...propias.filter((o) => !preferidas.has(o))]);
    }
    case "select_multiple":
      return primera(barajar((opciones ?? []).filter((o) => o !== "other"), azar).map((o) => [o]));
    case "integer":
    case "decimal":
      return primera(barajar(NUMEROS, azar).map(String));
    case "text": {
      const delMensaje = ejemploDelMensaje(node.constraint_message);
      return primera(delMensaje ? [TEXTO_DE_EJEMPLO, delMensaje] : [TEXTO_DE_EJEMPLO]);
    }
    case "range":
      return primera(barajar(valoresDelRango(node), azar));
    case "date":
      return primera([fechaLocal(hoy)]);
    case "acknowledge":
      return primera(["OK"]);
    default:
      return null;
  }
}
