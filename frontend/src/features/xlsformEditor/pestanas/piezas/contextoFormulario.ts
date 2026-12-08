// Contexto del armador por piezas a partir del formulario abierto: las preguntas por su enunciado, sus listas, sus
// repeticiones y la raíz de la instancia (settings name).
import { textoPreguntaPlano, type LectorReferencias } from "../../helpers/markdownPregunta";
import { repeticionDirecta } from "../../logic/repeticiones";
import type { BuilderNode, BuilderStructure } from "../../types";
import type { ContextoArmador, ModoArmador, OpcionPregunta, PreguntaArmador } from "./tipos";

export type CatalogoOpciones = { listName: string; items: { name: string; label: string }[] }[];

const tipoDe = (n: BuilderNode): string => (n.kind === "calculate" ? "calculate" : n.typeInfo.base);

/** Un texto del formulario como lo muestran la Estructura y Probar: sin marcas y cada `${x}` como "[Etiqueta de x]" (H18). */
const plano = (texto: string | undefined, lector: LectorReferencias) => textoPreguntaPlano(texto ?? "", lector).replace(/\s+/g, " ").trim();

function preguntaDe(n: BuilderNode, structure: BuilderStructure | null, lector: LectorReferencias): PreguntaArmador {
  const enunciado = plano(n.label, lector);
  return {
    nombre: n.name,
    enunciado: enunciado || n.name,
    tipo: tipoDe(n),
    ...(n.typeInfo.listName ? { lista: n.typeInfo.listName } : {}),
    repeticion: repeticionDirecta(n, structure),
  };
}

/** Nombres de los grupos y repeticiones desde la raíz hasta la sección, unidos con "/" (`Part1/miembros`). */
function caminoDeSeccion(id: string, structure: BuilderStructure): string {
  const nombres: string[] = [];
  const vistos = new Set<string>();
  let actual: string | null = id;
  while (actual && !vistos.has(actual)) {
    vistos.add(actual);
    const meta = structure.sections.get(actual);
    if (!meta || meta.kind === "root") break;
    if (meta.name) nombres.unshift(meta.name);
    actual = meta.parentId;
  }
  return nombres.join("/");
}

export function contextoDesdeFormulario(
  structure: BuilderStructure | null,
  actual: BuilderNode,
  catalogs: CatalogoOpciones,
  modo: ModoArmador,
  raiz?: string | null,
): ContextoArmador {
  const filas = (structure?.outline ?? []).filter((n) => (n.kind === "question" || n.kind === "calculate") && n.name && n.name !== actual.name);
  const etiquetas = new Map((structure?.outline ?? []).map((n) => [n.name, n.label]));
  const lector: LectorReferencias = { etiquetaDe: (name) => etiquetas.get(name) };
  const repeticiones: Record<string, string> = {};
  const rutasRepeticion: Record<string, string> = {};
  for (const meta of structure?.sections.values() ?? []) {
    if (meta.kind === "repeat" && meta.name) {
      repeticiones[meta.name] = plano(meta.label, lector) || meta.name;
      rutasRepeticion[meta.name] = caminoDeSeccion(meta.id, structure!);
    }
  }
  const opciones = new Map(catalogs.map((c) => [c.listName, c.items.map((i): OpcionPregunta => ({ nombre: i.name, rotulo: plano(i.label, lector) || i.name }))]));
  return {
    modo,
    actual: preguntaDe(actual, structure, lector),
    preguntas: filas.map((n) => preguntaDe(n, structure, lector)),
    opcionesDe: (lista) => opciones.get(lista) ?? [],
    repeticiones,
    rutasRepeticion,
    ...(raiz?.trim() ? { raiz: raiz.trim() } : {}),
  };
}
