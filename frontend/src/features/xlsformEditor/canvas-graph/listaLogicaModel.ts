// Lista de la lógica del formulario (revamp 2026-10-16): cada sección con la regla que vale para TODA la
// sección (relevant del begin_group/begin_repeat) y, debajo, las preguntas con reglas propias. Distingue lo
// que la pregunta hereda de lo que decide ella (pedido de Gonzalo: «lógica aplicada a toda una sección /
// lógica aplicada a una pregunta en particular»). Modelo puro: no muta ni conoce React.

import { filasTecnicasDeRanking } from "../shell/editorMetrics";
import { resumenDeVueltas } from "../canvas/ficha/resumenVueltas";
import { esMetadato } from "../kit/tiposPregunta";
import type { BuilderNode, BuilderStructure } from "../types";

export type TipoRegla = "aparece" | "opciones";

export type ItemLogica = {
  node: BuilderNode;
  tipos: TipoRegla[];
};

export type SeccionLogica = {
  id: string;
  /** Letra correlativa (A, B, … AA) para ubicarse sin leer el nombre. */
  letra: string;
  nombre: string;
  /** Fila del begin_group (null para el nivel principal). */
  rowIndex: number | null;
  esRepeticion: boolean;
  /** Cuántas veces se repite, en corto ("3 veces", "según ..."); vacío si lo decide el encuestador. */
  vueltas: string;
  preguntas: number;
  /** relevant de la sección: lo heredan todas sus preguntas. */
  regla: string;
  items: ItemLogica[];
};

export type ListaLogica = {
  secciones: SeccionLogica[];
  deSeccion: number;
  dePregunta: number;
};

function letra(i: number): string {
  let s = "";
  let n = i;
  do {
    s = String.fromCharCode(65 + (n % 26)) + s;
    n = Math.floor(n / 26) - 1;
  } while (n >= 0);
  return s;
}

export function listaLogica(structure: BuilderStructure | null): ListaLogica {
  if (!structure) return { secciones: [], deSeccion: 0, dePregunta: 0 };
  const porId = new Map<string, SeccionLogica>();
  const orden: string[] = [];
  const asegurar = (id: string): SeccionLogica => {
    const prev = porId.get(id);
    if (prev) return prev;
    const meta = structure.sections.get(id);
    const nodo = meta?.rowIndex != null ? structure.byRow.get(meta.rowIndex) : undefined;
    const sec: SeccionLogica = {
      id,
      letra: "",
      nombre: id === "root" || !meta ? "Nivel principal" : meta.label || meta.name || "Sección sin nombre",
      rowIndex: meta?.rowIndex ?? null,
      esRepeticion: meta?.kind === "repeat",
      vueltas: meta?.kind === "repeat" ? resumenDeVueltas(nodo?.repeat_count, structure) : "",
      preguntas: 0,
      regla: nodo?.relevant.trim() ?? "",
      items: [],
    };
    porId.set(id, sec);
    orden.push(id);
    return sec;
  };
  // Un ranking escrito fila por fila es una pregunta: su grilla y sus puestos no son reglas aparte.
  const tecnicas = filasTecnicasDeRanking(structure.outline);
  for (const node of structure.outline) {
    if (tecnicas.has(node.rowIndex)) continue;
    if (node.kind === "section" || node.kind === "repeat") {
      // La sección aparece en su lugar aunque todavía no tenga preguntas con lógica.
      const id = [...structure.sections.values()].find((m) => m.rowIndex === node.rowIndex)?.id;
      if (id) asegurar(id);
      continue;
    }
    const sec = asegurar(structure.rowToSectionId.get(node.rowIndex) ?? node.sectionId ?? "root");
    // Se cuentan como en Vista del cuestionario y Resumen: preguntas que se hacen, sin notas ni automáticos.
    if (node.kind === "question" && !esMetadato(node.typeInfo.base) && node.typeInfo.base !== "hidden") sec.preguntas++;
    const tipos: TipoRegla[] = [];
    if (node.relevant.trim()) tipos.push("aparece");
    if (node.choiceFilter.trim()) tipos.push("opciones");
    if (tipos.length) sec.items.push({ node, tipos });
  }
  const secciones = orden
    .map((id) => porId.get(id)!)
    .filter((s) => s.regla || s.items.length || s.id !== "root")
    .map((s, i) => ({ ...s, letra: letra(i) }));
  return {
    secciones,
    deSeccion: secciones.filter((s) => s.regla).length,
    dePregunta: secciones.reduce((n, s) => n + s.items.length, 0),
  };
}

/** M2 (2026-10-17): las secciones sin regla propia ni preguntas con regla ocupaban una tarjeta cada una con «Ninguna
 * pregunta tiene lógica propia» (6 de 8 en pantalla en el tipo 1). Se separan para listarlas juntas, compactas. */
export function dividirPorLogica(secciones: readonly SeccionLogica[]): { conLogica: SeccionLogica[]; sinLogica: SeccionLogica[] } {
  const tiene = (s: SeccionLogica) => Boolean(s.regla) || s.items.length > 0;
  return { conLogica: secciones.filter(tiene), sinLogica: secciones.filter((s) => !tiene(s)) };
}

/** ¿El `foco` de la dirección corresponde a una fila de la lista? «seccion:<fila>» o el nombre de una pregunta con regla.
 *  Uno desconocido se avisa, como en Restricciones, Cálculos y Filtros (S18), en vez de caer en silencio. */
export function focoEnLista(lista: ListaLogica, foco: string | null): boolean {
  if (!foco) return true;
  if (foco.startsWith("seccion:")) return lista.secciones.some((s) => s.rowIndex != null && `seccion:${s.rowIndex}` === foco);
  return lista.secciones.some((s) => s.items.some((it) => it.node.name === foco));
}

/**
 * Variables que una regla nombra con ${x} y que no están en el formulario (F15 de la auditoría, 2026-12-09): la lista
 * las marca en el color de error, porque "acepta_no_existe es 1" se leía como una regla cualquiera.
 */
export function variablesQueNoExisten(expr: string | null | undefined, nombres: ReadonlySet<string>): string[] {
  if (!expr) return [];
  const out = new Set<string>();
  for (const m of expr.matchAll(/\$\{\s*([^}\s]+)\s*\}/g)) if (!nombres.has(m[1]!)) out.add(m[1]!);
  return [...out];
}

/** "Usa \"x\", que no existe" para una o varias variables. */
export function rotuloReglaRota(faltan: readonly string[]): string {
  const citadas = faltan.map((n) => `"${n}"`).join(", ");
  return faltan.length === 1 ? `Usa ${citadas}, que no existe` : `Usa ${citadas}, que no existen`;
}
