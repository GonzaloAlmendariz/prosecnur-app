/**
 * Guion del recorrido, a la izquierda del escenario: una tarjeta por escena con su número, su miniatura, el titular en
 * una línea y, debajo, lo que la escena lleva (`resumenDelRecorrido.ts`, `detalleDeEscena`). Duplicar y borrar la
 * elegida arriba y, al pasar el puntero, sobre cada tarjeta; "Agregar escena" al pie abre un menú corto con lo que se
 * puede crear (`MenuNuevaEscena`).
 *
 * Se reordena arrastrando (puntero, 4 px de umbral) con `@dnd-kit`: ninguna tarjeta se mueve, una ficha con el número
 * y el titular sigue al puntero y una línea marca dónde queda la escena al soltar. Con el teclado: las flechas pasan de una escena a otra, Inicio y Fin
 * van a los extremos y Alt con una flecha mueve la escena elegida; Espacio la toma para moverla con las flechas, como
 * antes. Con el foco en el guion, Cmd D o Ctrl D duplica la escena elegida y Supr la borra (con deshacer). Una escena
 * con avisos lo marca en su miniatura y lo dice en su nombre accesible.
 */

import { useEffect, useMemo, useRef, useState, type KeyboardEvent } from "react";
import {
  closestCenter,
  DndContext,
  DragOverlay,
  getClientRect,
  KeyboardSensor,
  MeasuringStrategy,
  PointerSensor,
  useSensor,
  useSensors,
  type DragEndEvent,
  type DragOverEvent,
  type Modifier,
} from "@dnd-kit/core";
import { SortableContext, sortableKeyboardCoordinates, useSortable, verticalListSortingStrategy } from "@dnd-kit/sortable";
import { getEventCoordinates } from "@dnd-kit/utilities";

import { PulsoButton } from "../../../../components/PulsoButton";
import { conModificador, nombreDeAtajo } from "../../../../lib/teclado";
import { Copy, GripVertical, Trash2, TriangleAlert } from "../../../../vendor/lucide-react";
import { useRevisionDelGuion } from "./revisionDelGuion";
import { escenasDelRecorrido } from "../escenas/entradas";
import { useRecorridosStore } from "../estado/useRecorridosStore";
import { nombreDeEscena, type EleccionDeEscena } from "../modelo/operacionesDeEscenas";
import { avisosDelPaso, textoDelAviso } from "../modelo/revisionDeRecorridos";
import type { Escena } from "../modelo/tipos";
import { useArmado } from "./armado";
import { useContextoDeRecorridos } from "./contextoDeRecorridos";
import { MenuNuevaEscena } from "./MenuNuevaEscena";
import { MiniaturaDeEscena } from "./MiniaturaDeEscena";
import { detalleDeEscena, vecinaEnElGuion } from "./resumenDelRecorrido";

export type GuionDeEscenasProps = {
  alElegir: (id: string) => void;
  alMover: (id: string, hacia: number) => void;
  /** Duplica la escena `id`. */
  alDuplicar: (id: string) => void;
  /** Borra la escena `id`. */
  alBorrar: (id: string) => void;
  /** Agrega la escena elegida en el menú "Agregar escena", después de la elegida. */
  alNueva: (eleccion: EleccionDeEscena) => void;
};

const sinTransform = (el: HTMLElement) => getClientRect(el, { ignoreTransform: true });
const MEDICION = {
  droppable: { strategy: MeasuringStrategy.WhileDragging, measure: sinTransform },
  draggable: { measure: sinTransform },
};

/**
 * La ficha que sigue al puntero va centrada en él (con el teclado, en el lugar de la tarjeta). Así la colisión se mide
 * desde el puntero y la línea de inserción queda a la vista, sin la tarjeta entera encima.
 */
const centradaEnElPuntero: Modifier = ({ activatorEvent, draggingNodeRect, transform }) => {
  const punto = activatorEvent ? getEventCoordinates(activatorEvent) : null;
  if (!draggingNodeRect || !punto) return transform;
  return {
    ...transform,
    x: transform.x + punto.x - draggingNodeRect.left - draggingNodeRect.width / 2,
    y: transform.y + punto.y - draggingNodeRect.top - draggingNodeRect.height / 2,
  };
};
const MODIFICADORES = [centradaEnElPuntero];
const SIN_AVISOS: readonly string[] = [];

/** Teclas del teclado que toman y sueltan una escena: Intro queda para elegirla. */
const TECLAS_DE_ARRASTRE = { start: ["Space"], cancel: ["Escape"], end: ["Space", "Enter"] };

type ItemDelGuionProps = {
  escena: Escena;
  indice: number;
  activa: boolean;
  /** La única tarjeta del guion que entra en el orden de Tab: la elegida (o la primera si ninguna lo está). */
  enTab: boolean;
  pedir: boolean;
  /** Dónde queda la escena que se arrastra si se suelta ahora: antes o después de esta. */
  destino: "antes" | "despues" | null;
  unaSola: boolean;
  /** Lo que la revisión del guion avisa de esta escena (solo avisos; las sugerencias no marcan la tarjeta). */
  delGuion: readonly string[];
  alElegir: () => void;
  alDuplicar: () => void;
  alBorrar: () => void;
};

function ItemDelGuion({ escena, indice, activa, enTab, pedir, destino, unaSola, delGuion, alElegir, alDuplicar, alBorrar }: ItemDelGuionProps) {
  const a = useArmado();
  const c = useContextoDeRecorridos();
  const { attributes, listeners, setNodeRef, isDragging } = useSortable({ id: escena.id });
  const avisos = avisosDelPaso(c.revision, a.recorrido.id, escena.id);
  const motivo = [...avisos.map((x) => textoDelAviso(x, c.rotulo)), ...delGuion].join(" ");
  const titular = escena.titular.trim() || nombreDeEscena(escena);
  const detalle = detalleDeEscena(escena);
  // Ninguna tarjeta se mueve al arrastrar: la que se lleva se atenúa en su sitio, una ficha sigue al puntero
  // (`DragOverlay`) y la línea dice dónde cae.
  const clases = ["tablero-arm-guion-item", activa ? "is-activa" : "", isDragging ? "is-arrastrando" : "", destino ? `is-destino-${destino}` : ""].filter(Boolean).join(" ");
  return (
    <li ref={setNodeRef} className={clases} data-escena={escena.id} data-qa-geometry-member>
      <button
        type="button"
        className="tablero-arm-guion-boton"
        aria-current={activa ? "true" : undefined}
        aria-label={`Escena ${indice + 1}: ${titular}. ${detalle}.${motivo ? ` ${motivo}` : ""}`}
        title={motivo || undefined}
        onClick={alElegir}
        {...attributes}
        {...listeners}
        // Una sola parada de Tab para todo el guion (la escena elegida); las flechas recorren las demás.
        tabIndex={enTab ? 0 : -1}
      />
      <span className="tablero-arm-guion-num" aria-hidden="true">
        {indice + 1}
      </span>
      <span className="tablero-arm-guion-mini">
        <MiniaturaDeEscena fuente={a.fuente} escena={escena} indice={indice} pedir={pedir} />
        {avisos.length || delGuion.length ? (
          <span className="tablero-arm-guion-aviso" aria-hidden="true">
            <TriangleAlert size={12} />
          </span>
        ) : null}
        <span className="tablero-arm-guion-agarre" aria-hidden="true">
          <GripVertical size={14} />
        </span>
      </span>
      <span className="tablero-arm-guion-texto" aria-hidden="true">
        <b title={titular}>{titular}</b>
        <small title={detalle}>{detalle}</small>
      </span>
      {/* Fuera del recorrido del tabulador: con el teclado, la escena elegida se duplica y se borra desde la cabecera. */}
      <span className="tablero-arm-guion-acciones">
        <PulsoButton variant="icon" size="sm" tabIndex={-1} aria-label={`Duplicar la escena ${indice + 1}`} ayuda="Duplicar" onClick={alDuplicar}>
          <Copy size={14} aria-hidden="true" />
        </PulsoButton>
        <PulsoButton
          variant="icon"
          size="sm"
          tabIndex={-1}
          aria-label={`Borrar la escena ${indice + 1}`}
          ayuda={unaSola ? "Es la única escena del recorrido" : "Borrar"}
          aria-disabled={unaSola || undefined}
          onClick={() => !unaSola && alBorrar()}
        >
          <Trash2 size={14} aria-hidden="true" />
        </PulsoButton>
      </span>
    </li>
  );
}

export function GuionDeEscenas({ alElegir, alMover, alDuplicar, alBorrar, alNueva }: GuionDeEscenasProps) {
  const a = useArmado();
  const guion = useRevisionDelGuion();
  const delGuionPorEscena = useMemo(() => {
    const m = new Map<string, string[]>();
    for (const x of guion) if (x.escena && x.gravedad === "aviso") m.set(x.escena, [...(m.get(x.escena) ?? []), x.texto]);
    return m;
  }, [guion]);
  const calculando = useRecorridosStore((s) => s.calculando);
  const sensores = useSensors(
    useSensor(PointerSensor, { activationConstraint: { distance: 4 } }),
    useSensor(KeyboardSensor, { coordinateGetter: sortableKeyboardCoordinates, keyboardCodes: TECLAS_DE_ARRASTRE }),
  );
  // Las miniaturas dibujan las escenas guardadas (no el texto que se escribe).
  const escenas = useMemo(() => escenasDelRecorrido(a.tablero, a.recorrido), [a.tablero, a.recorrido]);
  const ids = useMemo(() => escenas.map((e) => e.id), [escenas]);
  const lista = useRef<HTMLOListElement | null>(null);
  // La escena en el aire y sobre cuál está: de ahí sale la línea de inserción.
  const [arrastre, setArrastre] = useState<{ activa: string; sobre: string | null } | null>(null);
  const alPasar = (e: DragOverEvent) => setArrastre({ activa: String(e.active.id), sobre: e.over ? String(e.over.id) : null });
  const alSoltar = (e: DragEndEvent) => {
    setArrastre(null);
    const destino = e.over ? ids.indexOf(String(e.over.id)) : -1;
    if (destino >= 0 && e.active.id !== e.over?.id) alMover(String(e.active.id), destino);
  };
  const destinoDe = (id: string): "antes" | "despues" | null => {
    if (!arrastre || arrastre.sobre !== id || arrastre.activa === id) return null;
    return ids.indexOf(id) < ids.indexOf(arrastre.activa) ? "antes" : "despues";
  };
  const enElAire = arrastre ? escenas.find((e) => e.id === arrastre.activa) ?? null : null;
  // La escena elegida queda a la vista del guion (al elegirla con las flechas, al duplicar o al llegar por un enlace).
  const elegida = a.paso.id;
  useEffect(() => {
    const item = [...(lista.current?.children ?? [])].find((el) => el instanceof HTMLElement && el.dataset.escena === elegida);
    if (item instanceof HTMLElement) item.scrollIntoView?.({ block: "nearest" });
  }, [elegida, ids]);
  // Una escena que aparece en el guion (agregada o duplicada) entra con un desliz corto: se ve dónde cayó.
  const previas = useRef<Set<string> | null>(null);
  useEffect(() => {
    const antes = previas.current;
    previas.current = new Set(ids);
    if (!antes || (typeof window !== "undefined" && window.matchMedia?.("(prefers-reduced-motion: reduce)").matches)) return;
    for (const el of lista.current?.children ?? []) {
      if (el instanceof HTMLElement && el.dataset.escena && !antes.has(el.dataset.escena)) {
        el.animate?.([{ opacity: 0, transform: "translateY(-6px)" }, { opacity: 1, transform: "none" }], { duration: 220, easing: "cubic-bezier(0.2, 0, 0, 1)" });
      }
    }
  }, [ids]);
  const unaSola = escenas.length < 2;
  const enfocar = (id: string) => {
    const item = [...(lista.current?.children ?? [])].find((el) => el instanceof HTMLElement && el.dataset.escena === id);
    item?.querySelector<HTMLButtonElement>(".tablero-arm-guion-boton")?.focus({ preventScroll: true });
  };
  const alTeclear = (e: KeyboardEvent<HTMLElement>) => {
    const t = e.target instanceof HTMLElement ? e.target : null;
    if (t && (t.isContentEditable || t.tagName === "INPUT" || t.tagName === "TEXTAREA")) return;
    if ((e.key === "d" || e.key === "D") && conModificador(e) && !e.shiftKey && !e.altKey) {
      e.preventDefault();
      alDuplicar(elegida);
    } else if ((e.key === "Delete" || e.key === "Backspace") && !conModificador(e) && !unaSola) {
      e.preventDefault();
      alBorrar(elegida);
    } else if (!arrastre && !conModificador(e) && !e.shiftKey && t?.classList.contains("tablero-arm-guion-boton")) {
      // Con una escena tomada (Espacio), las flechas son del arrastre con teclado.
      const desde = ids.indexOf(t.closest<HTMLElement>("[data-escena]")?.dataset.escena ?? "");
      if (desde < 0) return;
      const paso = e.key === "ArrowUp" ? -1 : e.key === "ArrowDown" ? 1 : null;
      const extremo = e.key === "Home" ? 0 : e.key === "End" ? ids.length - 1 : null;
      const hacia = paso !== null ? vecinaEnElGuion(ids.length, desde, paso) : e.altKey ? null : extremo;
      if (paso === null && extremo === null) return;
      e.preventDefault();
      if (hacia === null || hacia === desde) return;
      if (e.altKey) {
        alMover(ids[desde], hacia);
      } else {
        alElegir(ids[hacia]);
        enfocar(ids[hacia]);
      }
    }
  };
  return (
    <nav className="tablero-arm-guion" aria-label="Guion" onKeyDown={alTeclear}>
      <div className="tablero-arm-guion-cab">
        <b>Guion</b>
        <span>
          <PulsoButton variant="icon" size="sm" aria-label="Duplicar la escena" ayuda="Duplicar la escena" atajo={nombreDeAtajo("D")} onClick={() => alDuplicar(elegida)}>
            <Copy size={15} aria-hidden="true" />
          </PulsoButton>
          <PulsoButton variant="icon" size="sm" aria-label="Borrar la escena" ayuda={unaSola ? "Es la única escena del recorrido" : "Borrar la escena"} atajo={unaSola ? undefined : "Supr"} aria-disabled={unaSola || undefined} onClick={() => !unaSola && alBorrar(elegida)}>
            <Trash2 size={15} aria-hidden="true" />
          </PulsoButton>
        </span>
      </div>
      <div className="tablero-arm-guion-scroll" data-guion-scroll>
        <DndContext sensors={sensores} collisionDetection={closestCenter} measuring={MEDICION} onDragStart={(e) => setArrastre({ activa: String(e.active.id), sobre: null })} onDragOver={alPasar} onDragEnd={alSoltar} onDragCancel={() => setArrastre(null)}>
          <SortableContext items={ids} strategy={verticalListSortingStrategy}>
            <ol ref={lista} className="tablero-arm-guion-lista" data-qa-geometry-group="tablero/armado-guion" data-qa-geometry-contract="equal">
              {escenas.map((e, i) => (
                <ItemDelGuion
                  key={e.id}
                  escena={e}
                  indice={i}
                  activa={e.id === elegida}
                  enTab={e.id === elegida || (i === 0 && !ids.includes(elegida))}
                  pedir={!calculando}
                  destino={destinoDe(e.id)}
                  unaSola={unaSola}
                  delGuion={delGuionPorEscena.get(e.id) ?? SIN_AVISOS}
                  alElegir={() => alElegir(e.id)}
                  alDuplicar={() => alDuplicar(e.id)}
                  alBorrar={() => alBorrar(e.id)}
                />
              ))}
            </ol>
          </SortableContext>
          <DragOverlay dropAnimation={null} modifiers={MODIFICADORES}>
            {enElAire ? (
              <span className="tablero-arm-guion-vuelo">
                <span className="tablero-arm-guion-ficha">
                  <b>{ids.indexOf(enElAire.id) + 1}</b>
                  <span>{enElAire.titular.trim() || nombreDeEscena(enElAire)}</span>
                </span>
              </span>
            ) : null}
          </DragOverlay>
        </DndContext>
      </div>
      <div className="tablero-arm-guion-pie">
        <MenuNuevaEscena tablero={a.tablero} paginaDePartida={a.escena.encuadre.pagina} numeroElegida={a.indice + 1} alAgregar={alNueva} alDuplicar={() => alDuplicar(elegida)} />
      </div>
    </nav>
  );
}
