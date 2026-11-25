/**
 * Cambio de tamaño con las asas del bloque seleccionado (prototipo, `iniciarAsa`,
 * `moverAsa` y `soltarAsa`). El puntero queda capturado por el asa; en cada celda
 * recorrida la página se acomoda con `previaDeTamano` y el bloque muestra su tamaño
 * en vivo ("8 × 10"). Se escribe al soltar; Esc cancela y deja todo como estaba.
 *
 * Los límites de cada tipo salen de la tabla de capacidad (`limites/limitesDelTirador.ts`), no del catálogo: el bloque
 * se detiene en su mínimo con la frase de la tabla junto a la medida y, si el tipo tiene a qué pasar, más allá del
 * mínimo se dibuja como su alternativa ("A este tamaño pasa a ser barras."). Soltar ahí cambia el tipo con su aviso
 * de deshacer y el gráfico se transforma en el otro (`galeria/continuidadDeTipo.ts`); soltar antes conserva el gráfico.
 *
 * Con el teclado, el mismo cambio es Mayús y flechas (`atajos.ts`).
 */

import { useEffect, useRef, useState, type PointerEvent as EventoDePuntero } from "react";

import { posicionesIguales, previaDeTamano, type Asa } from "../modelo/operaciones";
import type { Bloque, TipoBloque } from "../modelo/tipos";
import { filasRecorridas, type Pasos } from "./geometriaLienzo";
import { cambiarConContinuidad } from "./galeria/continuidadDeTipo";
import { tiradorConLimites } from "./limites/limitesDelTirador";
import { pasarALaAlternativa } from "./limites/pasarALaAlternativa";
import { mostrarPista } from "./limites/pistaDelTirador";

export type RedimensionEnCurso = {
  id: string;
  asa: Asa;
  origen: Bloque[];
  previa: Bloque[] | null;
  /** El tipo al que pasa el bloque si se suelta aquí; `null` si conserva el suyo. */
  alternativa: TipoBloque | null;
  /** La frase junto a la medida; `null` mientras el tamaño cabe. */
  pista: string | null;
};

type Opciones = {
  bloques: readonly Bloque[];
  pasos: () => Pasos;
  /** Altos de fila de la rejilla; se leen al empezar y valen todo el gesto. */
  filas: () => number[];
  alEmpezar: (id: string) => void;
  alSoltar: (previa: Bloque[], id: string) => void;
  alTerminar: () => void;
};

type Interno = RedimensionEnCurso & { x0: number; y0: number; celda: string; filas: number[] };

export type PropsDeAsa = {
  onPointerDown: (e: EventoDePuntero<HTMLElement>) => void;
  onPointerMove: (e: EventoDePuntero<HTMLElement>) => void;
  onPointerUp: (e: EventoDePuntero<HTMLElement>) => void;
  onPointerCancel: (e: EventoDePuntero<HTMLElement>) => void;
};

export function useRedimensionar({ bloques, pasos, filas, alEmpezar, alSoltar, alTerminar }: Opciones) {
  const [redimension, setRedimension] = useState<RedimensionEnCurso | null>(null);
  const vigente = useRef<Interno | null>(null);

  const poner = (siguiente: Interno | null) => {
    const antes = vigente.current;
    vigente.current = siguiente;
    if (antes && (!siguiente || antes.id !== siguiente.id || antes.pista !== siguiente.pista)) mostrarPista(antes.id, null);
    if (siguiente?.pista) mostrarPista(siguiente.id, siguiente.pista);
    setRedimension(siguiente ? { id: siguiente.id, asa: siguiente.asa, origen: siguiente.origen, previa: siguiente.previa, alternativa: siguiente.alternativa, pista: siguiente.pista } : null);
  };

  const cancelar = () => {
    if (!vigente.current) return;
    poner(null);
    alTerminar();
  };

  const cancelarRef = useRef(cancelar);
  cancelarRef.current = cancelar;
  const activo = redimension !== null;

  // Esc durante el cambio de tamaño: vuelve al tamaño de partida.
  useEffect(() => {
    if (!activo) return undefined;
    const alTeclear = (e: KeyboardEvent) => {
      if (e.key !== "Escape") return;
      e.preventDefault();
      e.stopPropagation();
      cancelarRef.current();
    };
    document.addEventListener("keydown", alTeclear, true);
    return () => document.removeEventListener("keydown", alTeclear, true);
  }, [activo]);

  const propsDeAsa = (id: string, asa: Asa): PropsDeAsa => ({
    onPointerDown(e) {
      if (e.button !== 0) return;
      // El asa no inicia el arrastre del bloque (dnd-kit escucha el mismo evento en el bloque).
      e.stopPropagation();
      e.preventDefault();
      e.currentTarget.setPointerCapture?.(e.pointerId);
      poner({ id, asa, origen: [...bloques], previa: null, alternativa: null, pista: null, x0: e.clientX, y0: e.clientY, celda: "0:0", filas: filas() });
      alEmpezar(id);
    },
    onPointerMove(e) {
      const r = vigente.current;
      if (!r) return;
      const paso = pasos();
      const b = r.origen.find((x) => x.id === r.id);
      if (!b) return;
      const dc = Math.round((e.clientX - r.x0) / paso.col) || 0;
      // El borde que se mueve parte de su límite de fila: el inferior con "s", el superior con "n".
      const borde = r.asa.includes("s") ? b.posicion.fila + b.posicion.alto : b.posicion.fila;
      const df = r.asa.includes("s") || r.asa.includes("n") ? filasRecorridas(e.clientY - r.y0, borde, r.filas, paso) : 0;
      const celda = `${dc}:${df}`;
      if (celda === r.celda) return;
      if (dc === 0 && df === 0) return poner({ ...r, celda, previa: null, alternativa: null, pista: null });
      const limite = tiradorConLimites(b, r.asa, dc, df);
      // Con alternativa, la página se acomoda y se dibuja con ella: el destino ya es el gráfico que quedaría.
      const origen = limite.alternativa ? r.origen.map((x) => (x.id === r.id ? { ...x, tipo: limite.alternativa as TipoBloque } : x)) : r.origen;
      const previa = limite.dc === 0 && limite.df === 0 && !limite.alternativa ? null : previaDeTamano(origen, r.id, r.asa, limite.dc, limite.df);
      poner({ ...r, celda, previa, alternativa: limite.alternativa, pista: limite.pista });
    },
    onPointerUp(e) {
      const r = vigente.current;
      if (!r) return;
      e.currentTarget.releasePointerCapture?.(e.pointerId);
      poner(null);
      if (r.previa && r.alternativa) {
        alTerminar();
        // El gráfico se transforma en su alternativa (la metamorfosis de las escenas), no cambia de golpe.
        const { previa, id, alternativa } = r;
        cambiarConContinuidad(id, () => pasarALaAlternativa(previa, id, alternativa));
      } else if (r.previa && !posicionesIguales(r.previa, r.origen)) alSoltar(r.previa, r.id);
      else alTerminar();
    },
    onPointerCancel() {
      cancelar();
    },
  });

  return { redimension, redimensionando: () => vigente.current !== null, propsDeAsa, cancelar };
}
