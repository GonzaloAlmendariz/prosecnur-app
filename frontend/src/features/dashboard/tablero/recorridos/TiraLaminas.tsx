/**
 * Tira de láminas del recorrido, a la izquierda del escenario (prototipo aprobado,
 * `recorridos.js`, `tiraHtml`; captura `22-v16-rec-editor`): cada lámina con su número
 * y su miniatura real, duplicar y borrar la elegida, lámina nueva al pie.
 *
 * Se reordena arrastrando (puntero, 4 px de umbral) o con el teclado (Espacio para tomar,
 * flechas para mover, Espacio para soltar) con `@dnd-kit`. Las posiciones se miden sin
 * los transforms en curso (`getClientRect` con `ignoreTransform`), así un desplazamiento a
 * medias no se toma como el lugar de la lámina.
 *
 * Una lámina con avisos de la revisión del motor lo marca en su miniatura y lo dice en su
 * nombre accesible.
 */

import { useMemo, type CSSProperties, type KeyboardEvent } from "react";
import {
  closestCenter,
  DndContext,
  getClientRect,
  KeyboardSensor,
  MeasuringStrategy,
  PointerSensor,
  useSensor,
  useSensors,
  type DragEndEvent,
} from "@dnd-kit/core";
import { SortableContext, sortableKeyboardCoordinates, useSortable, verticalListSortingStrategy } from "@dnd-kit/sortable";
import { CSS } from "@dnd-kit/utilities";

import { PulsoButton } from "../../../../components/PulsoButton";
import { conModificador, nombreDeAtajo } from "../../../../lib/teclado";
import { Copy, Plus, Trash2, TriangleAlert } from "../../../../vendor/lucide-react";
import { MAQUETAS_DE_LAMINA } from "../modelo/maquetas";
import { avisosDelPaso, textoDelAviso } from "../modelo/revisionDeRecorridos";
import type { Paso, Recorrido } from "../modelo/tipos";
import { useContextoDeRecorridos } from "./contextoDeRecorridos";
import { LaminaConCifras } from "./LaminaConCifras";

export type TiraLaminasProps = {
  recorrido: Recorrido;
  elegida: Paso;
  alElegir: (id: string) => void;
  alMover: (id: string, hacia: number) => void;
  alDuplicar: () => void;
  alBorrar: () => void;
  alNueva: () => void;
};

/** Medida sin los transforms en curso: el lugar de la lámina, no dónde está a mitad de desplazarse. */
const sinTransform = (el: HTMLElement) => getClientRect(el, { ignoreTransform: true });

const MEDICION = {
  droppable: { strategy: MeasuringStrategy.WhileDragging, measure: sinTransform },
  draggable: { measure: sinTransform },
};

function ItemDeTira({ recorrido, paso, indice, activa, alElegir }: { recorrido: Recorrido; paso: Paso; indice: number; activa: boolean; alElegir: () => void }) {
  const c = useContextoDeRecorridos();
  const { attributes, listeners, setNodeRef, transform, transition, isDragging } = useSortable({ id: paso.id });
  const avisos = avisosDelPaso(c.revision, recorrido.id, paso.id);
  const motivo = avisos.map((a) => textoDelAviso(a, c.rotulo)).join(" ");
  const titular = paso.titular.trim() || MAQUETAS_DE_LAMINA[paso.maqueta].nombre;
  const estilo: CSSProperties = { transform: CSS.Translate.toString(transform), transition };
  return (
    <li
      ref={setNodeRef}
      style={estilo}
      className={`tablero-rec-tira-item${activa ? " is-activa" : ""}${isDragging ? " is-arrastrando" : ""}${avisos.length ? " con-aviso" : ""}`}
      data-qa-geometry-member
    >
      {/* El botón cubre el renglón entero (número y miniatura): la miniatura no lleva controles anidados. */}
      <button
        type="button"
        className="tablero-rec-tira-boton"
        aria-current={activa ? "true" : undefined}
        aria-label={`Lámina ${indice + 1}: ${titular}${motivo ? `. ${motivo}` : ""}`}
        title={motivo || undefined}
        onClick={alElegir}
        {...attributes}
        {...listeners}
      />
      <span className="tablero-rec-tira-num" aria-hidden="true">{indice + 1}</span>
      <span className="tablero-rec-tira-mini">
        <LaminaConCifras recorrido={recorrido} paso={paso} indice={indice} modo="mini" />
        {avisos.length ? (
          <span className="tablero-rec-tira-aviso" aria-hidden="true">
            <TriangleAlert size={12} />
          </span>
        ) : null}
      </span>
    </li>
  );
}

export function TiraLaminas({ recorrido, elegida, alElegir, alMover, alDuplicar, alBorrar, alNueva }: TiraLaminasProps) {
  const sensores = useSensors(
    useSensor(PointerSensor, { activationConstraint: { distance: 4 } }),
    useSensor(KeyboardSensor, { coordinateGetter: sortableKeyboardCoordinates }),
  );
  const ids = useMemo(() => recorrido.pasos.map((p) => p.id), [recorrido.pasos]);
  const alSoltar = (e: DragEndEvent) => {
    const destino = e.over ? ids.indexOf(String(e.over.id)) : -1;
    if (destino >= 0 && e.active.id !== e.over?.id) alMover(String(e.active.id), destino);
  };
  // Atajos de la tira (prototipo, editor de recorridos): Cmd D o Ctrl D duplica la lámina elegida y Supr la borra.
  // Solo con el foco en la tira, que no se roba el teclado del panel ni del escenario.
  const alTeclear = (e: KeyboardEvent<HTMLElement>) => {
    const t = e.target instanceof HTMLElement ? e.target : null;
    if (t && (t.isContentEditable || t.tagName === "INPUT" || t.tagName === "TEXTAREA")) return;
    if ((e.key === "d" || e.key === "D") && conModificador(e) && !e.shiftKey && !e.altKey) {
      e.preventDefault();
      alDuplicar();
    } else if ((e.key === "Delete" || e.key === "Backspace") && !conModificador(e) && recorrido.pasos.length > 1) {
      e.preventDefault();
      alBorrar();
    }
  };
  return (
    <nav className="tablero-rec-tira" aria-label="Láminas" onKeyDown={alTeclear}>
      <div className="tablero-rec-tira-cab">
        <b>Láminas</b>
        <span>
          <PulsoButton variant="icon" size="sm" aria-label="Duplicar la lámina" ayuda="Duplicar la lámina" atajo={nombreDeAtajo("D")} onClick={alDuplicar}>
            <Copy size={15} aria-hidden="true" />
          </PulsoButton>
          <PulsoButton variant="icon" size="sm" aria-label="Borrar la lámina" ayuda="Borrar la lámina" atajo="Supr" disabled={recorrido.pasos.length < 2} onClick={alBorrar}>
            <Trash2 size={15} aria-hidden="true" />
          </PulsoButton>
        </span>
      </div>
      <div className="tablero-rec-tira-scroll">
        <DndContext sensors={sensores} collisionDetection={closestCenter} measuring={MEDICION} onDragEnd={alSoltar}>
          <SortableContext items={ids} strategy={verticalListSortingStrategy}>
            <ol className="tablero-rec-tira-lista" data-qa-geometry-group="tablero/recorridos-tira" data-qa-geometry-contract="equal">
              {recorrido.pasos.map((p, i) => (
                <ItemDeTira key={p.id} recorrido={recorrido} paso={p} indice={i} activa={p.id === elegida.id} alElegir={() => alElegir(p.id)} />
              ))}
            </ol>
          </SortableContext>
        </DndContext>
        <button type="button" className="tablero-rec-tira-nueva" onClick={alNueva}>
          <Plus size={16} aria-hidden="true" />
          Nueva lámina
        </button>
      </div>
    </nav>
  );
}
