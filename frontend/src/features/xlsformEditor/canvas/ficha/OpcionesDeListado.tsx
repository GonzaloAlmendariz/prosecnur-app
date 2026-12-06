// Elegir a un miembro de un listado desde la ficha (C4, 2026-12-06): las opciones de la pregunta son las respuestas
// de una pregunta de texto de una repetición anterior (`select_one ${nombre}`), una por vuelta.

import { useState } from "react";
import { repeticionDeSeccion } from "../../shell/simulador/repeticionesPrueba";
import type { BuilderNode, BuilderStructure } from "../../types";
import { textoPreguntaPlano } from "../../helpers/markdownPregunta";

const SIN_REFERENCIAS = { etiquetaDe: () => undefined };

export type PreguntaDeListado = { name: string; texto: string; repeticion: string };

/** Preguntas de texto dentro de una repetición, antes de la pregunta: las que pueden dar las opciones. */
export function preguntasDeListado(structure: BuilderStructure | null, antesDe: number): PreguntaDeListado[] {
  if (!structure) return [];
  const out: PreguntaDeListado[] = [];
  for (const n of structure.outline) {
    if (n.rowIndex >= antesDe || n.kind !== "question" || n.typeInfo.base !== "text" || !n.name) continue;
    const rep = repeticionDeSeccion(structure, n.sectionId);
    const meta = rep ? structure.sections.get(rep) : undefined;
    if (meta) out.push({ name: n.name, texto: textoPreguntaPlano(n.label || n.name, SIN_REFERENCIAS) || n.name, repeticion: textoPreguntaPlano(meta.label || meta.name, SIN_REFERENCIAS) || meta.name });
  }
  return out;
}

/** Cabecera de una pregunta que ya elige de un listado. */
export function ListadoComoOpciones({ node, candidatas }: { node: BuilderNode; candidatas: PreguntaDeListado[] }) {
  const nombre = node.typeInfo.listName.replace(/^\$\{\s*|\s*\}$/g, "");
  const p = candidatas.find((c) => c.name === nombre);
  return (
    <div className="xfh-lista">
      <div className="xfh-lista__cab">
        <div className="xfh-lista__nom">
          <b>Respuestas de {p ? `"${p.texto}"` : nombre}</b>
          <small>{p ? `Una opción por cada vuelta de ${p.repeticion}` : "La pregunta no está en una repetición anterior"}</small>
        </div>
      </div>
    </div>
  );
}

/** Botón y selector para tomar las opciones de un listado. */
export function ElegirListado({ candidatas, onElegir }: { candidatas: PreguntaDeListado[]; onElegir: (lista: string) => void }) {
  const [abierto, setAbierto] = useState(false);
  if (!candidatas.length) return null;
  return (
    <>
      <button type="button" className="xfh-boton" aria-expanded={abierto} onClick={() => setAbierto((v) => !v)}>Elegir de un listado</button>
      {abierto ? (
        <ul className="xfh-opciones" aria-label="Preguntas de un listado">
          {candidatas.map((c) => (
            <li key={c.name}>
              <button type="button" className="xfh-boton" onClick={() => { onElegir(`\${${c.name}}`); setAbierto(false); }}>
                {c.texto} <small>({c.repeticion})</small>
              </button>
            </li>
          ))}
        </ul>
      ) : null}
    </>
  );
}
