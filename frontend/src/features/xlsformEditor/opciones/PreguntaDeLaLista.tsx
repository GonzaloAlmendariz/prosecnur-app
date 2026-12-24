// Franja de la pestaña Listas cuando se llega desde una pregunta: cuál es, la vuelta y el paso a la siguiente.

import { PulsoButton } from "../../../components/PulsoButton";
import { stripMarkdown } from "../helpers/markdown";
import { QuestionToken } from "../kit";
import type { BuilderNode, BuilderStructure } from "../types";

/** La pregunta que sigue en el cuestionario, sin notas, cálculos ni secciones. */
export function preguntaSiguiente(structure: BuilderStructure | null, codigo: string): BuilderNode | null {
  const nodos = structure?.outline ?? [];
  const i = nodos.findIndex((n) => n.name === codigo);
  return i < 0 ? null : nodos.slice(i + 1).find((n) => n.kind === "question") ?? null;
}

export function PreguntaDeLaLista({ pregunta, siguiente, onIrAPregunta }: {
  pregunta: BuilderNode;
  siguiente: BuilderNode | null;
  onIrAPregunta: (codigo: string) => void;
}) {
  return (
    <div className="xfo-origen" role="group" aria-label="Pregunta de esta lista">
      <QuestionToken baseType={pregunta.typeInfo.base} label={pregunta.paperNumber || pregunta.name} hint={stripMarkdown(pregunta.label)} variable={pregunta.name} />
      <span className="xfo-origen__acciones">
        <PulsoButton variant="secondary" size="sm" onClick={() => onIrAPregunta(pregunta.name)}>Volver a la pregunta</PulsoButton>
        {siguiente ? (
          <PulsoButton variant="secondary" size="sm" title={stripMarkdown(siguiente.label) || siguiente.name} onClick={() => onIrAPregunta(siguiente.name)}>
            Siguiente pregunta
          </PulsoButton>
        ) : null}
      </span>
    </div>
  );
}
