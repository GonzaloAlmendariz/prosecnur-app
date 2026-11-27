/**
 * Arrastre de preguntas de la biblioteca al lienzo o a una casilla del inspector (`@dnd-kit`). Es un atajo: los
 * botones siguen ahí y hacen lo mismo, y con el teclado se usan ellos.
 *
 * - `ArrastreDePreguntas` envuelve las zonas del editor, dice dónde está el puntero mientras la pregunta vuela (para
 *   la guía de dónde caerá, `useDestinoDeArrastre`) y decide al soltar (`modeloArrastre.ts`).
 * - `useArrastreDePregunta` hace arrastrable la fila de una pregunta: el arrastre empieza al mover 8 px, así el
 *   clic de la fila sigue añadiendo.
 * - `ZonaDelLienzo` y `useCasillaQueRecibe` marcan los destinos; se resaltan mientras la pregunta está encima.
 * - Cerca del borde de arriba o de abajo del lienzo, el lienzo se desplaza solo (`desplazamientoAlBorde.ts`).
 */

import { DndContext, DragOverlay, PointerSensor, useDraggable, useDroppable, useSensor, useSensors, type DragEndEvent, type DragMoveEvent, type DragStartEvent } from "@dnd-kit/core";
import { useRef, useState, type ComponentPropsWithoutRef, type ReactNode } from "react";
import type { TipoPregunta } from "../../modelo/tipos";
import { IconoDeTipo } from "../controles/IconoDeTipo";
import { useDesplazamientoAlBorde } from "./desplazamientoAlBorde";
import { alSoltarPregunta, casillaAcepta, type DestinoDeArrastre, type SoltarEnCasilla } from "./modeloArrastre";
import "./arrastre.css";

type PreguntaArrastrada = { variable: string; rotulo: string; tipo: TipoPregunta };

const ID_LIENZO = "tablero-arrastre-lienzo";
/** El área del lienzo que desplaza: la marca `Lienzo.tsx`. */
const AREA_QUE_DESPLAZA = "[data-desplaza-al-arrastrar]";
const areaQueDesplaza = () => (typeof document === "undefined" ? null : document.querySelector<HTMLElement>(AREA_QUE_DESPLAZA));
/**
 * El arrastre empieza al mover 8 px. Constante: con un objeto nuevo en cada render dnd-kit rehace sus sensores y
 * vuelve a pintar cada tarjeta de la biblioteca.
 */
const SENSOR_DE_PUNTERO = { activationConstraint: { distance: 8 } } as const;

/** Dónde está el puntero de un arrastre: donde empezó más lo que se movió. `null` si no empezó con un puntero. */
function punteroDe(e: DragMoveEvent | DragEndEvent): { x: number; y: number } | null {
  const inicio = e.activatorEvent;
  if (!(inicio instanceof MouseEvent)) return null;
  return { x: inicio.clientX + e.delta.x, y: inicio.clientY + e.delta.y };
}

export type ArrastreDePreguntasProps = {
  alSoltarEnLienzo: (variable: string) => void;
  /** La pregunta en vuelo se movió: el puntero, o `null` si ya no está sobre el lienzo. Para la guía de dónde caerá. */
  alApuntar?: (variable: string, punto: { x: number; y: number } | null) => void;
  /** El arrastre terminó (soltado o cancelado): se quita la guía. */
  alTerminarArrastre?: () => void;
  children: ReactNode;
};

export function ArrastreDePreguntas({ alSoltarEnLienzo, alApuntar, alTerminarArrastre, children }: ArrastreDePreguntasProps) {
  const [enVuelo, setEnVuelo] = useState<PreguntaArrastrada | null>(null);
  const sensores = useSensors(useSensor(PointerSensor, SENSOR_DE_PUNTERO));
  const alEmpezar = (e: DragStartEvent) => setEnVuelo((e.active.data.current as PreguntaArrastrada | undefined) ?? null);
  // Lo último que se apuntó sobre el lienzo: al desplazarse, la guía se recalcula con el mismo puntero.
  const ultimo = useRef<{ variable: string; punto: { x: number; y: number } } | null>(null);
  const alApuntarRef = useRef(alApuntar);
  alApuntarRef.current = alApuntar;
  const desplazar = useDesplazamientoAlBorde(areaQueDesplaza, () => {
    const u = ultimo.current;
    if (u) alApuntarRef.current?.(u.variable, u.punto);
  });
  const alMover = (e: DragMoveEvent) => {
    const pregunta = e.active.data.current as PreguntaArrastrada | undefined;
    const punto = punteroDe(e);
    desplazar.apuntar(pregunta ? punto : null);
    if (!pregunta || !alApuntar) return;
    const sobreElLienzo = (e.over?.data.current as DestinoDeArrastre | undefined)?.tipo === "lienzo";
    ultimo.current = sobreElLienzo && punto ? { variable: pregunta.variable, punto } : null;
    alApuntar(pregunta.variable, sobreElLienzo ? punto : null);
  };
  const alTerminar = (e: DragEndEvent) => {
    const pregunta = e.active.data.current as PreguntaArrastrada | undefined;
    desplazar.parar();
    ultimo.current = null;
    setEnVuelo(null);
    if (pregunta) alSoltarPregunta(e.over?.data.current as DestinoDeArrastre | undefined, pregunta.variable, alSoltarEnLienzo);
    alTerminarArrastre?.();
  };
  const alCancelar = () => {
    desplazar.parar();
    ultimo.current = null;
    setEnVuelo(null);
    alTerminarArrastre?.();
  };
  return (
    <DndContext sensors={sensores} onDragStart={alEmpezar} onDragMove={alMover} onDragEnd={alTerminar} onDragCancel={alCancelar}>
      {children}
      <DragOverlay dropAnimation={null}>
        {enVuelo ? (
          <span className="tablero-arrastre-ficha">
            <IconoDeTipo tipo={enVuelo.tipo} />
            <span>{enVuelo.rotulo}</span>
          </span>
        ) : null}
      </DragOverlay>
    </DndContext>
  );
}

/** Fila de la biblioteca que se puede arrastrar: `ref` y `listeners` van en su botón. */
export function useArrastreDePregunta(pregunta: PreguntaArrastrada) {
  const { setNodeRef, listeners, isDragging } = useDraggable({ id: `pregunta:${pregunta.variable}`, data: pregunta });
  return { ref: setNodeRef, listeners, arrastrando: isDragging };
}

/** La zona del lienzo: soltar una pregunta crea su bloque en la celda de la guía. */
export function ZonaDelLienzo({ className, children, ...rest }: ComponentPropsWithoutRef<"div">) {
  const destino: DestinoDeArrastre = { tipo: "lienzo" };
  const { setNodeRef, isOver } = useDroppable({ id: ID_LIENZO, data: destino });
  return (
    <div ref={setNodeRef} className={`${className ?? ""}${isOver ? " is-destino" : ""}`} {...rest}>
      {children}
    </div>
  );
}

/** Casilla del inspector que recibe una pregunta: dice si la que está encima se puede soltar. */
export function useCasillaQueRecibe(nombre: string, soltar: SoltarEnCasilla | undefined) {
  const destino: DestinoDeArrastre | undefined = soltar ? { tipo: "casilla", soltar } : undefined;
  const { setNodeRef, isOver, active } = useDroppable({ id: `casilla:${nombre}`, data: destino, disabled: !soltar });
  const variable = (active?.data.current as PreguntaArrastrada | undefined)?.variable;
  const acepta = !!soltar && variable !== undefined && casillaAcepta(soltar, variable);
  return { ref: setNodeRef, espera: acepta, encima: isOver && acepta };
}
