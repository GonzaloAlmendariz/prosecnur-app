// Cómo se comporta el arrastre de Preguntas con @dnd-kit: con qué choca la pregunta levantada, dónde va
// su fantasma y qué se le dice a un lector de pantalla.

import { ESTILO_DE_LA_CAPA_DEL_FANTASMA, fantasmaDentroDeLaVentana } from "../codificar/arrastreDeRespuestas";
import {
  pointerWithin,
  rectIntersection,
  type Announcements,
  type CollisionDetection,
  type Modifier,
  type Over,
  type ScreenReaderInstructions,
} from "@dnd-kit/core";
import type { RectDelDestino } from "../animacionDeSoltado";
import { destinoDeArrastre, type Unidad } from "./modeloUnidades";

/**
 * Con el puntero, el destino es la fila que está bajo el cursor: las filas ocupan todo el ancho y medir
 * por la caja de la fila levantada marcaría a la vecina. Con el teclado no hay cursor y se mide por caja.
 */
export const colisionDePreguntas: CollisionDetection = (args) =>
  args.pointerCoordinates ? pointerWithin(args) : rectIntersection(args);

/**
 * El fantasma va junto al cursor y nunca sale de la ventana: el mismo modificador de las respuestas de Codificar
 * (abajo a la derecha del cursor y, cerca del borde, al otro lado). Antes solo sumaba 12 px al cursor y, cerca del
 * borde derecho, salía 225 px de la ventana (P15 del loop del 19/11). La capa del fantasma mide lo que el fantasma
 * (ESTILO_DE_LA_CAPA_DEL_FANTASMA en el DragOverlay), no lo que la fila arrastrada.
 */
export const fantasmaJuntoAlCursor: Modifier = fantasmaDentroDeLaVentana;
export { ESTILO_DE_LA_CAPA_DEL_FANTASMA };

/** El rectángulo de la fila sobre la que se soltó, solo si puede recibir a la levantada; si no, `null` y el fantasma vuelve a su fila. */
export function rectDelDestinoValido(unidades: readonly Unidad[], levantada: Unidad | null, over: Over | null): RectDelDestino | null {
  const destino = over ? unidades.find((u) => u.id === String(over.id)) : undefined;
  return levantada && destino && destinoDeArrastre(levantada, destino) ? over?.rect ?? null : null;
}

export const instruccionesDeArrastre: ScreenReaderInstructions = {
  draggable:
    "Para levantar la pregunta pulsa Espacio. Muévela con las flechas hasta otra pregunta suelta y pulsa Espacio para soltarla. Con Escape se cancela.",
};

// El último destino anunciado durante este arrastre. Con el teclado la pregunta pasa por su propia fila y por huecos
// entre filas a cada flecha: anunciar todo eso ("E1_age está sobre E1_age", "no está sobre ninguna pregunta" en cada
// paso) era ruido (P17 del loop del 19/11). Se anuncia solo cuando cambia el destino real.
let ultimoDestino: string | null = null;

export const anunciosDeArrastre: Announcements = {
  onDragStart: ({ active }) => {
    ultimoDestino = null;
    return `Pregunta ${active.id} levantada.`;
  },
  onDragOver: ({ active, over }) => {
    const destino = over && over.id !== active.id ? String(over.id) : null;
    if (destino === ultimoDestino) return undefined;
    ultimoDestino = destino;
    return destino ? `${active.id} está sobre ${destino}.` : `${active.id} ya no está sobre ninguna pregunta.`;
  },
  onDragEnd: ({ active, over }) =>
    over && over.id !== active.id ? `${active.id} se soltó sobre ${over.id}.` : `${active.id} se soltó sin emparejar.`,
  onDragCancel: ({ active }) => `Se canceló el arrastre de ${active.id}.`,
};
