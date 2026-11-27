/**
 * Detalle del puntero y marcas del lector en los bloques (plan, etapa E5;
 * prototipo `detalle.js`, `22-v18-lec-hab-detalle-claro`).
 *
 * Cada marca de un bloque (una barra, un arco, un tramo, una celda del mapa de
 * calor, un vértice o un punto) recibe sus manejadores de este hook:
 * - al pasar el puntero o enfocarla, avisa la categoría (`alResaltar`) y, en el
 *   lector, monta el `DetallePuntero` junto a ella, enlazado con
 *   `aria-describedby`. El detalle lleva la clase `tb-detalle`, que la imagen
 *   exportada deja fuera;
 * - con Enter o Espacio hace lo mismo que el clic: fija la categoría
 *   (`useClicDelLector` escucha el clic en la celda del bloque).
 *
 * Las marcas que viven dentro de un dibujo oculto al lector de pantalla (mapa
 * de calor, radar, líneas, tramos) solo responden al puntero: su equivalente
 * accesible es la tabla o la lista del bloque, que ya tiene las mismas cifras.
 *
 * Ninguna cifra se calcula aquí: el contenido sale de `contenidoDelDetalle`, con
 * la celda tal como la publicó R. Sin store: lo comparten la app y el visor.
 */

import { useCallback, useId, useState, type FocusEvent, type KeyboardEvent, type PointerEvent, type ReactNode } from "react";
import type { ContextoDeBloque, Resaltado } from "../modelo/contratoVista";
import type { Bloque, Celda, Resultado } from "../modelo/tipos";
import { contenidoDelDetalle, DetallePuntero, leerDetalle } from "../lector/publicado/DetallePuntero";

/** Una marca del bloque: la celda que dibuja, su resultado y la categoría que resalta (o `null`). */
export type MarcaDelDetalle = { celda: Celda; resultado: Resultado; categoria: Resaltado };

type Activa = { clave: string; celda: Celda; resultado: Resultado; x: number; y: number };

/** Identidad de una marca: la celda puede llegar como objeto nuevo en cada render (rótulo compuesto del cruce). */
const claveDe = (c: Celda, r: Resultado) => `${r.variables.join(",")}\u0001${c.codigo ?? ""}\u0001${c.segmento_codigo ?? ""}\u0001${c.etiqueta}`;

/** Ancho y alto con que se reserva el detalle para no salir del bloque. */
const ANCHO = 252;
const ALTO = 150;
const HOLGURA = 14;

/**
 * Dónde va el detalle, relativo al bloque: junto al puntero (o a la derecha de
 * la marca enfocada) y, si no cabe, hacia el otro lado. Geometría, no cifras.
 */
export function posicionDelDetalle(
  bloque: { left: number; top: number; width: number; height: number },
  punto: { x: number; y: number },
  evitar?: { left: number; top: number; right: number; bottom: number } | null,
): { x: number; y: number } {
  if (evitar) return posicionAlCostado(bloque, punto, evitar);
  let x = punto.x - bloque.left + HOLGURA;
  let y = punto.y - bloque.top + HOLGURA;
  if (x + ANCHO > bloque.width) x = Math.max(8, punto.x - bloque.left - ANCHO - HOLGURA);
  if (y + ALTO > bloque.height) y = Math.max(8, punto.y - bloque.top - ALTO - HOLGURA);
  return { x: Math.round(x), y: Math.round(y) };
}

type Rect = { left: number; top: number; right: number; bottom: number };

/**
 * Junto a una marca que no se debe tapar (un área del mapa y su rótulo): al costado derecho de lo que se evita, a la
 * altura del puntero; si no cabe, al izquierdo; si tampoco, abajo y luego arriba. Siempre dentro del bloque.
 */
function posicionAlCostado(bloque: { left: number; top: number; width: number; height: number }, punto: { x: number; y: number }, evitar: Rect): { x: number; y: number } {
  const dentroY = (y: number) => Math.max(8, Math.min(bloque.height - ALTO - 8, y));
  const dentroX = (x: number) => Math.max(8, Math.min(bloque.width - ANCHO - 8, x));
  const e = { left: evitar.left - bloque.left, right: evitar.right - bloque.left, top: evitar.top - bloque.top, bottom: evitar.bottom - bloque.top };
  const yMedio = dentroY(punto.y - bloque.top - ALTO / 2);
  const xMedio = dentroX(punto.x - bloque.left - ANCHO / 2);
  const lugares = [
    { x: e.right + HOLGURA, y: yMedio },
    { x: e.left - HOLGURA - ANCHO, y: yMedio },
    { x: xMedio, y: e.bottom + HOLGURA },
    { x: xMedio, y: e.top - HOLGURA - ALTO },
  ];
  const cabe = (l: { x: number; y: number }) => l.x >= 8 && l.x + ANCHO <= bloque.width - 8 && l.y >= 8 && l.y + ALTO <= bloque.height - 8;
  const l = lugares.find(cabe) ?? { x: dentroX(lugares[0].x), y: yMedio };
  return { x: Math.round(l.x), y: Math.round(l.y) };
}

/** Lo que el detalle no tapa: en un mapa, el área señalada y su rótulo (los dos llevan `data-ancla`). */
function aEvitar(el: Element): Rect | null {
  const ancla = el.getAttribute("data-ancla");
  const mapa = el.closest(".tb-mapa");
  if (!ancla || !mapa) return null;
  const cajas = [el, ...mapa.querySelectorAll(`.tb-mapa-rot[data-ancla="${CSS.escape(ancla)}"]`)].map((x) => x.getBoundingClientRect());
  return {
    left: Math.min(...cajas.map((c) => c.left)),
    top: Math.min(...cajas.map((c) => c.top)),
    right: Math.max(...cajas.map((c) => c.right)),
    bottom: Math.max(...cajas.map((c) => c.bottom)),
  };
}

function puntoDe(el: Element, cx?: number, cy?: number): { left: number; top: number; width: number; height: number; px: number; py: number; evitar: Rect | null } | null {
  const caja = el.closest(".tb-bloque")?.getBoundingClientRect();
  if (!caja) return null;
  const m = el.getBoundingClientRect();
  return { left: caja.left, top: caja.top, width: caja.width, height: caja.height, px: cx ?? m.right, py: cy ?? m.top + m.height / 2, evitar: aEvitar(el) };
}

export type PropsDeMarca = {
  onPointerEnter: (e: PointerEvent<Element>) => void;
  onPointerMove?: (e: PointerEvent<Element>) => void;
  onPointerLeave: () => void;
  onPointerDown?: () => void;
  tabIndex?: number;
  onFocus?: (e: FocusEvent<Element>) => void;
  onBlur?: () => void;
  onKeyDown?: (e: KeyboardEvent<Element>) => void;
  "aria-describedby"?: string;
  "data-marca": "si";
};

/** ¿La categoría resaltada es de esta pregunta y no de esta marca? Entonces la marca se atenúa. */
export function atenuada(resaltado: Resaltado, variable: string | null, codigo: string | null): boolean {
  return !!resaltado && !!variable && resaltado.variable === variable && resaltado.codigo !== codigo;
}

/** ¿La marca es la categoría resaltada? */
export function resaltada(resaltado: Resaltado, variable: string | null, codigo: string | null): boolean {
  return !!resaltado && !!variable && resaltado.variable === variable && resaltado.codigo === codigo;
}

export function useDetalleDelBloque(bloque: Bloque, contexto: ContextoDeBloque, alResaltar?: (r: Resaltado, celda?: Celda) => void, decimales = 1) {
  const id = useId();
  const [activa, setActiva] = useState<Activa | null>(null);
  const lector = contexto.modo === "lector";

  const props = useCallback(
    (m: MarcaDelDetalle, teclado = true): PropsDeMarca => {
      const entrar = (el: Element, cx?: number, cy?: number) => {
        if (lector) {
          const p = puntoDe(el, cx, cy);
          if (p) setActiva({ clave: claveDe(m.celda, m.resultado), celda: m.celda, resultado: m.resultado, ...posicionDelDetalle(p, { x: p.px, y: p.py }, p.evitar) });
        }
        if (m.categoria && alResaltar) alResaltar(m.categoria, m.celda);
      };
      const salir = () => {
        setActiva((a) => (a && a.clave === claveDe(m.celda, m.resultado) ? null : a));
        if (m.categoria && alResaltar) alResaltar(null);
      };
      const base: PropsDeMarca = {
        onPointerEnter: (e) => entrar(e.currentTarget, e.clientX, e.clientY),
        onPointerLeave: salir,
        "data-marca": "si",
      };
      // En una lámina la opción se toma de la marca tocada: en una pantalla táctil el puntero ya salió de ella cuando llega
      // el clic, y la opción "encima" quedaba vacía (la segunda vez que se tocaba la misma, o en una burbuja del mapa).
      if (contexto.modo === "lamina" && m.categoria && alResaltar) base.onPointerDown = () => alResaltar(m.categoria, m.celda);
      if (lector) {
        base.onPointerMove = (e) => {
          const p = puntoDe(e.currentTarget, e.clientX, e.clientY);
          if (!p) return;
          const pos = posicionDelDetalle(p, { x: p.px, y: p.py }, p.evitar);
          setActiva((a) => (a && a.clave === claveDe(m.celda, m.resultado) ? { ...a, ...pos } : a));
        };
      }
      if (!teclado) return base;
      return {
        ...base,
        tabIndex: 0,
        onFocus: (e) => entrar(e.currentTarget),
        onBlur: salir,
        onKeyDown: (e) => {
          if (e.key !== "Enter" && e.key !== " ") return;
          e.preventDefault();
          if (m.categoria && alResaltar) alResaltar(m.categoria, m.celda);
          // El mismo camino que el clic: el lector lo escucha en la celda del bloque.
          // Un evento de clic y no `click()`: las áreas de un mapa son SVG, que no tiene ese método.
          e.currentTarget.dispatchEvent(new MouseEvent("click", { bubbles: true, cancelable: true }));
        },
        "aria-describedby": lector && activa?.clave === claveDe(m.celda, m.resultado) ? id : undefined,
      };
    },
    [lector, contexto.modo, alResaltar, activa, id],
  );

  const detalle: ReactNode =
    lector && activa ? (
      <DetallePuntero
        id={id}
        x={activa.x}
        y={activa.y}
        contenido={contenidoDelDetalle(activa.celda, leerDetalle(bloque.aspecto), {
          resultado: activa.resultado,
          conFiltro: activa.resultado.corte.length > 0,
          minimo: contexto.minimo,
          mostrarCasos: contexto.mostrarCasos ?? false,
          decimales,
        })}
      />
    ) : null;

  return { props, detalle };
}
