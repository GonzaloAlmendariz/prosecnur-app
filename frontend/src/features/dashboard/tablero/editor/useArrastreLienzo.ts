/**
 * Arrastre de bloques en el lienzo con `@dnd-kit` (plan, etapa E2; prototipo,
 * `iniciarArrastreBloque`, `moverBloque` y `soltarBloque`).
 *
 * - Sensor de puntero con 4 px de umbral (un clic sigue siendo un clic) y sensor de
 *   teclado: barra espaciadora para tomar, flechas para mover una celda, barra
 *   espaciadora o Enter para soltar, Esc para cancelar.
 * - En cada cuadro, el desplazamiento se convierte en celdas y la página se arma
 *   con `previaDeMovimiento`: el lienzo pinta esa previa y los vecinos ceden. Nada se
 *   escribe en el documento hasta soltar, y el guardado queda en pausa mientras dura.
 * - Con varios bloques seleccionados, el que se toma arrastra a los demás.
 * - Cerca del borde de arriba o de abajo, el lienzo se desplaza solo (`arrastre/desplazamientoAlBorde.ts`); el bloque baja
 *   como mucho hasta quedar bajo el último de los demás (`filasQuePuedeBajar`).
 *
 * `useVecinosQueCeden` anima a los vecinos de su sitio anterior al nuevo con
 * transform. Mide por layout (`offsetLeft` y `offsetTop`, como `useReordenAnimado`
 * de Gráficos), nunca con `getBoundingClientRect`, que incluiría la animación en curso.
 */

import {
  KeyboardSensor,
  PointerSensor,
  useSensor,
  useSensors,
  type Announcements,
  type DragEndEvent,
  type DragMoveEvent,
  type DragStartEvent,
  type KeyboardCoordinateGetter,
  type ScreenReaderInstructions,
} from "@dnd-kit/core";
import { useCallback, useLayoutEffect, useMemo, useRef, useState, type MutableRefObject } from "react";

import { posicionesIguales, previaDeMovimiento } from "../modelo/operaciones";
import { filasOcupadas } from "../modelo/rejilla";
import type { Bloque } from "../modelo/tipos";
import { filasRecorridas, type Pasos } from "./geometriaLienzo";

export type ArrastreEnCurso = {
  /** El bloque que se tomó. */
  principal: string;
  /** Todos los que se mueven (la selección, si el tomado estaba en ella). */
  ids: string[];
  /** La página antes de empezar. */
  origen: Bloque[];
  /** Cómo quedaría al soltar ahora; `null` mientras no se movió una celda. */
  previa: Bloque[] | null;
};

type Opciones = {
  bloques: readonly Bloque[];
  seleccion: readonly string[];
  /** Pasos de la rejilla en este momento (cambian si cambia el ancho). */
  pasos: () => Pasos;
  /** Altos de fila de la rejilla; se leen al empezar y valen todo el gesto. */
  filas: () => number[];
  alEmpezar: (principal: string, ids: string[]) => void;
  /** Al soltar con la página cambiada. */
  alSoltar: (previa: Bloque[], principal: string) => void;
  /** Al soltar sin cambios o al cancelar. */
  alTerminar: () => void;
};

const SENSOR_DE_PUNTERO = { activationConstraint: { distance: 4 } } as const;

/**
 * Cuántas filas puede bajar lo que se arrastra: hasta quedar justo bajo el último de los demás bloques. Sin este tope, el
 * lienzo que se desplaza solo al llegar al borde alargaba la página con cada fila que bajaba el bloque, y el bloque
 * terminaba muy lejos del resto, con la página llena de filas vacías.
 */
export function filasQuePuedeBajar(origen: readonly Bloque[], ids: readonly string[]): number {
  const moviles = origen.filter((b) => ids.includes(b.id));
  if (!moviles.length) return 0;
  const resto = origen.filter((b) => !ids.includes(b.id));
  const arriba = Math.min(...moviles.map((b) => b.posicion.fila));
  return Math.max(0, filasOcupadas(resto) - arriba);
}
const TECLAS_DEL_ARRASTRE = { start: ["Space"], cancel: ["Escape"], end: ["Space", "Enter"] };

export function useArrastreLienzo({ bloques, seleccion, pasos, filas, alEmpezar, alSoltar, alTerminar }: Opciones) {
  const [arrastre, setArrastre] = useState<ArrastreEnCurso | null>(null);
  const vigente = useRef<ArrastreEnCurso | null>(null);
  const ultimaCelda = useRef("");
  const filasAlEmpezar = useRef<number[]>([]);
  const pasosRef = useRef(pasos);
  pasosRef.current = pasos;

  const coordenadas = useCallback<KeyboardCoordinateGetter>((evento, { currentCoordinates }) => {
    const p = pasosRef.current();
    switch (evento.code) {
      case "ArrowRight": return { ...currentCoordinates, x: currentCoordinates.x + p.col };
      case "ArrowLeft": return { ...currentCoordinates, x: currentCoordinates.x - p.col };
      case "ArrowDown": return { ...currentCoordinates, y: currentCoordinates.y + p.fila };
      case "ArrowUp": return { ...currentCoordinates, y: currentCoordinates.y - p.fila };
      default: return undefined;
    }
  }, []);

  // Opciones con la misma identidad en cada render: con objetos nuevos dnd-kit rehace sus sensores y vuelve a pintar
  // todos los bloques arrastrables con cada render del lienzo.
  const deTeclado = useMemo(() => ({ coordinateGetter: coordenadas, keyboardCodes: TECLAS_DEL_ARRASTRE }), [coordenadas]);
  const sensores = useSensors(useSensor(PointerSensor, SENSOR_DE_PUNTERO), useSensor(KeyboardSensor, deTeclado));

  const poner = (siguiente: ArrastreEnCurso | null) => {
    vigente.current = siguiente;
    setArrastre(siguiente);
  };

  const alEmpezarArrastre = (e: DragStartEvent) => {
    const principal = String(e.active.id);
    const ids = seleccion.includes(principal) ? [...seleccion] : [principal];
    ultimaCelda.current = "0:0";
    filasAlEmpezar.current = filas();
    poner({ principal, ids, origen: [...bloques], previa: null });
    alEmpezar(principal, ids);
  };

  const alMover = (e: DragMoveEvent) => {
    const a = vigente.current;
    if (!a) return;
    const p = a.origen.find((b) => b.id === a.principal);
    if (!p) return;
    const paso = pasosRef.current();
    const dc = Math.round(e.delta.x / paso.col) || 0;
    // Con el teclado cada flecha es una fila; con el puntero, el límite de fila más cercano (las filas crecen con
    // su contenido y no miden todas lo mismo).
    const recorridas = e.activatorEvent instanceof KeyboardEvent
      ? Math.round(e.delta.y / paso.fila) || 0
      : filasRecorridas(e.delta.y, p.posicion.fila, filasAlEmpezar.current, paso);
    const df = Math.min(recorridas, filasQuePuedeBajar(a.origen, a.ids));
    const clave = `${dc}:${df}`;
    if (clave === ultimaCelda.current) return;
    ultimaCelda.current = clave;
    const previa = dc === 0 && df === 0
      ? null
      : previaDeMovimiento(a.origen, a.ids, a.principal, { col: p.posicion.col + dc, fila: p.posicion.fila + df });
    poner({ ...a, previa });
  };

  const alSoltarArrastre = (_e: DragEndEvent) => {
    const a = vigente.current;
    poner(null);
    if (a?.previa && !posicionesIguales(a.previa, a.origen)) alSoltar(a.previa, a.principal);
    else alTerminar();
  };

  const alCancelar = () => {
    poner(null);
    alTerminar();
  };

  return {
    arrastre,
    /** Lectura sin esperar al render (los atajos la consultan en la misma tecla). */
    arrastrando: () => vigente.current !== null,
    sensores,
    manejadores: {
      onDragStart: alEmpezarArrastre,
      onDragMove: alMover,
      onDragEnd: alSoltarArrastre,
      onDragCancel: alCancelar,
    },
  };
}

/** Lo que oye un lector de pantalla durante un arrastre, en castellano. */
export function anunciosDelArrastre(titulo: (id: string) => string): { announcements: Announcements; screenReaderInstructions: ScreenReaderInstructions } {
  return {
    screenReaderInstructions: {
      draggable:
        "Para mover el bloque, pulsa la barra espaciadora, usa las flechas y vuelve a pulsar la barra espaciadora para soltarlo. Esc cancela el movimiento.",
    },
    announcements: {
      onDragStart: ({ active }) => `Bloque ${titulo(String(active.id))} tomado.`,
      onDragMove: () => undefined,
      onDragOver: () => undefined,
      onDragEnd: ({ active }) => `Bloque ${titulo(String(active.id))} soltado.`,
      onDragCancel: ({ active }) => `Movimiento cancelado: ${titulo(String(active.id))} vuelve a su lugar.`,
    },
  };
}

/** Duración y curva de lo que se asienta, leídas de los tokens de movimiento (`--motion-dur-base`). */
function tokensDeAsentar(): { duracion: number; curva: string } {
  if (typeof document === "undefined") return { duracion: 0, curva: "linear" };
  const raiz = getComputedStyle(document.documentElement);
  const duracion = Number.parseFloat(raiz.getPropertyValue("--motion-dur-base"));
  const curva = raiz.getPropertyValue("--motion-ease-out").trim();
  return { duracion: Number.isFinite(duracion) && duracion > 0 ? duracion : 220, curva: curva || "ease-out" };
}

/**
 * Los vecinos se deslizan a su sitio nuevo cuando la previa del arrastre (o del
 * cambio de tamaño) los mueve. `firma` resume las posiciones: cambia cuando alguien
 * se movió. `excluir` son los bloques que no se animan (el tomado, que sigue al
 * puntero en su fantasma).
 */
export function useVecinosQueCeden(
  nodos: MutableRefObject<Map<string, HTMLElement>>,
  firma: string,
  excluir: ReadonlySet<string>,
  reducido: boolean,
): void {
  const antes = useRef(new Map<string, { x: number; y: number }>());
  const excluirRef = useRef(excluir);
  excluirRef.current = excluir;
  useLayoutEffect(() => {
    const ahora = new Map<string, { x: number; y: number }>();
    nodos.current.forEach((el, id) => ahora.set(id, { x: el.offsetLeft, y: el.offsetTop }));
    if (!reducido) {
      const { duracion, curva } = tokensDeAsentar();
      nodos.current.forEach((el, id) => {
        const desde = antes.current.get(id);
        const hasta = ahora.get(id);
        if (!desde || !hasta || excluirRef.current.has(id) || typeof el.animate !== "function") return;
        const dx = desde.x - hasta.x;
        const dy = desde.y - hasta.y;
        if (Math.abs(dx) < 0.5 && Math.abs(dy) < 0.5) return;
        el.animate([{ transform: `translate(${dx}px, ${dy}px)` }, { transform: "translate(0, 0)" }], { duration: duracion, easing: curva });
      });
    }
    antes.current = ahora;
  }, [firma, nodos, reducido]);
}
