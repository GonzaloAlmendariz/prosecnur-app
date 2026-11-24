/**
 * Guion del recorrido, a la izquierda del escenario (prototipo aprobado, `armar.js`, `pintarGuion`; capturas
 * `armar-*`): una miniatura por escena con su número, duplicar y borrar la elegida arriba, "Nueva escena" al pie.
 *
 * Se reordena arrastrando (puntero, 4 px de umbral) o con el teclado (Espacio para tomar, flechas para mover,
 * Espacio para soltar) con `@dnd-kit`, midiendo sin los transforms en curso. Con el foco en el guion, Cmd D o
 * Ctrl D duplica la escena elegida y Supr la borra (con deshacer). Una escena con avisos lo marca en su miniatura y
 * lo dice en su nombre accesible.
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
import { Copy, GripVertical, Plus, Trash2, TriangleAlert } from "../../../../vendor/lucide-react";
import { escenasDelRecorrido } from "../escenas/entradas";
import { useRecorridosStore } from "../estado/useRecorridosStore";
import { nombreDeEscena } from "../modelo/operacionesDeEscenas";
import { avisosDelPaso, textoDelAviso } from "../modelo/revisionDeRecorridos";
import type { Escena } from "../modelo/tipos";
import { useArmado } from "./armado";
import { useContextoDeRecorridos } from "./contextoDeRecorridos";
import { MiniaturaDeEscena } from "./MiniaturaDeEscena";

export type GuionDeEscenasProps = {
  alElegir: (id: string) => void;
  alMover: (id: string, hacia: number) => void;
  alDuplicar: () => void;
  alBorrar: () => void;
  alNueva: () => void;
};

const sinTransform = (el: HTMLElement) => getClientRect(el, { ignoreTransform: true });
const MEDICION = {
  droppable: { strategy: MeasuringStrategy.WhileDragging, measure: sinTransform },
  draggable: { measure: sinTransform },
};

function ItemDelGuion({ escena, indice, activa, pedir, alElegir }: { escena: Escena; indice: number; activa: boolean; pedir: boolean; alElegir: () => void }) {
  const a = useArmado();
  const c = useContextoDeRecorridos();
  const { attributes, listeners, setNodeRef, transform, transition, isDragging } = useSortable({ id: escena.id });
  const avisos = avisosDelPaso(c.revision, a.recorrido.id, escena.id);
  const motivo = avisos.map((x) => textoDelAviso(x, c.rotulo)).join(" ");
  const titular = escena.titular.trim() || nombreDeEscena(escena);
  const estilo: CSSProperties = { transform: CSS.Translate.toString(transform), transition };
  return (
    <li ref={setNodeRef} style={estilo} className={`tablero-arm-guion-item${activa ? " is-activa" : ""}${isDragging ? " is-arrastrando" : ""}`} data-qa-geometry-member>
      <button
        type="button"
        className="tablero-arm-guion-boton"
        aria-current={activa ? "true" : undefined}
        aria-label={`Escena ${indice + 1}: ${titular}${motivo ? `. ${motivo}` : ""}`}
        title={motivo || undefined}
        onClick={alElegir}
        {...attributes}
        {...listeners}
      />
      <span className="tablero-arm-guion-num" aria-hidden="true">
        {indice + 1}
      </span>
      <span className="tablero-arm-guion-mini">
        <MiniaturaDeEscena fuente={a.fuente} escena={escena} indice={indice} pedir={pedir} />
        {avisos.length ? (
          <span className="tablero-arm-guion-aviso" aria-hidden="true">
            <TriangleAlert size={12} />
          </span>
        ) : null}
        <span className="tablero-arm-guion-agarre" aria-hidden="true">
          <GripVertical size={14} />
        </span>
      </span>
    </li>
  );
}

export function GuionDeEscenas({ alElegir, alMover, alDuplicar, alBorrar, alNueva }: GuionDeEscenasProps) {
  const a = useArmado();
  const calculando = useRecorridosStore((s) => s.calculando);
  const sensores = useSensors(useSensor(PointerSensor, { activationConstraint: { distance: 4 } }), useSensor(KeyboardSensor, { coordinateGetter: sortableKeyboardCoordinates }));
  // Las miniaturas dibujan las escenas guardadas (no el texto que se escribe).
  const escenas = useMemo(() => escenasDelRecorrido(a.tablero, a.recorrido), [a.tablero, a.recorrido]);
  const ids = useMemo(() => escenas.map((e) => e.id), [escenas]);
  const alSoltar = (e: DragEndEvent) => {
    const destino = e.over ? ids.indexOf(String(e.over.id)) : -1;
    if (destino >= 0 && e.active.id !== e.over?.id) alMover(String(e.active.id), destino);
  };
  const unaSola = escenas.length < 2;
  const alTeclear = (e: KeyboardEvent<HTMLElement>) => {
    const t = e.target instanceof HTMLElement ? e.target : null;
    if (t && (t.isContentEditable || t.tagName === "INPUT" || t.tagName === "TEXTAREA")) return;
    if ((e.key === "d" || e.key === "D") && conModificador(e) && !e.shiftKey && !e.altKey) {
      e.preventDefault();
      alDuplicar();
    } else if ((e.key === "Delete" || e.key === "Backspace") && !conModificador(e) && !unaSola) {
      e.preventDefault();
      alBorrar();
    }
  };
  return (
    <nav className="tablero-arm-guion" aria-label="Guion" onKeyDown={alTeclear}>
      <div className="tablero-arm-guion-cab">
        <b>Guion</b>
        <span>
          <PulsoButton variant="icon" size="sm" aria-label="Duplicar la escena" ayuda="Duplicar la escena" atajo={nombreDeAtajo("D")} onClick={alDuplicar}>
            <Copy size={15} aria-hidden="true" />
          </PulsoButton>
          <PulsoButton variant="icon" size="sm" aria-label="Borrar la escena" ayuda={unaSola ? "Es la única escena del recorrido" : "Borrar la escena"} atajo={unaSola ? undefined : "Supr"} aria-disabled={unaSola || undefined} onClick={() => !unaSola && alBorrar()}>
            <Trash2 size={15} aria-hidden="true" />
          </PulsoButton>
        </span>
      </div>
      <div className="tablero-arm-guion-scroll" data-guion-scroll>
        <DndContext sensors={sensores} collisionDetection={closestCenter} measuring={MEDICION} onDragEnd={alSoltar}>
          <SortableContext items={ids} strategy={verticalListSortingStrategy}>
            <ol className="tablero-arm-guion-lista" data-qa-geometry-group="tablero/armado-guion" data-qa-geometry-contract="equal">
              {escenas.map((e, i) => (
                <ItemDelGuion key={e.id} escena={e} indice={i} activa={e.id === a.paso.id} pedir={!calculando} alElegir={() => alElegir(e.id)} />
              ))}
            </ol>
          </SortableContext>
        </DndContext>
      </div>
      <div className="tablero-arm-guion-pie">
        <button type="button" className="tablero-arm-guion-nueva" onClick={alNueva}>
          <Plus size={15} aria-hidden="true" />
          Nueva escena
        </button>
      </div>
    </nav>
  );
}
