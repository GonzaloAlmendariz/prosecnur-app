/**
 * Imagen o forma elegida en el escenario: se mueve arrastrándola y se agranda por su esquina, con guías (bordes y
 * centro del área segura y de las otras piezas libres) y sin salir del margen seguro (`moverCaja`,
 * `redimensionarCaja`). Con el teclado, las flechas la mueven un paso (con Mayús, cinco). La caja está en
 * fracciones del área segura de la escena (contrato de escenas, 1.5).
 */

import { useRef, useState, type KeyboardEvent, type PointerEvent } from "react";

import { AREA_SEGURA } from "../escenas/reparto";
import type { CajaDeElemento } from "../modelo/tipos";
import { moverCaja, redimensionarCaja, type Guia } from "./modeloDelArmado";

export type CajaMovibleProps = {
  nombre: string;
  caja: CajaDeElemento;
  /** Escala de la escena al marco. */
  k: number;
  otras: readonly CajaDeElemento[];
  /** `primero`: el primer cambio de un arrastre (el único que deja paso de deshacer). */
  alCambiar: (caja: CajaDeElemento, primero: boolean) => void;
};

type Arrastre = { modo: "mover" | "agrandar"; x0: number; y0: number; caja0: CajaDeElemento; primero: boolean };

const PASO = 0.01;

export function CajaMovible({ nombre, caja, k, otras, alCambiar }: CajaMovibleProps) {
  const arrastre = useRef<Arrastre | null>(null);
  const [guias, setGuias] = useState<Guia[]>([]);
  const ancho = AREA_SEGURA.w * k;
  const alto = AREA_SEGURA.h * k;
  const x0 = AREA_SEGURA.x * k;
  const y0 = AREA_SEGURA.y * k;
  const empezar = (modo: Arrastre["modo"]) => (e: PointerEvent<HTMLElement>) => {
    e.preventDefault();
    e.stopPropagation();
    e.currentTarget.setPointerCapture(e.pointerId);
    arrastre.current = { modo, x0: e.clientX, y0: e.clientY, caja0: caja, primero: true };
  };
  const mover = (e: PointerEvent<HTMLElement>) => {
    const a = arrastre.current;
    if (!a || !ancho || !alto) return;
    const dx = (e.clientX - a.x0) / ancho;
    const dy = (e.clientY - a.y0) / alto;
    if (a.modo === "mover") {
      const r = moverCaja(a.caja0, dx, dy, otras);
      setGuias(r.guias);
      alCambiar(r.caja, a.primero);
    } else {
      alCambiar(redimensionarCaja(a.caja0, dx, dy), a.primero);
    }
    a.primero = false;
  };
  const soltar = (e: PointerEvent<HTMLElement>) => {
    if (e.currentTarget.hasPointerCapture(e.pointerId)) e.currentTarget.releasePointerCapture(e.pointerId);
    arrastre.current = null;
    setGuias([]);
  };
  const teclear = (e: KeyboardEvent<HTMLElement>) => {
    const paso = e.shiftKey ? PASO * 5 : PASO;
    const d = { ArrowLeft: [-paso, 0], ArrowRight: [paso, 0], ArrowUp: [0, -paso], ArrowDown: [0, paso] }[e.key];
    if (!d) return;
    e.preventDefault();
    alCambiar(moverCaja(caja, d[0], d[1]).caja, true);
  };
  return (
    <>
      {guias.map((g) => (
        <span
          key={`${g.eje}-${g.en}`}
          className={`tablero-arm-guia is-${g.eje}`}
          style={g.eje === "x" ? { left: x0 + g.en * ancho, top: y0, height: alto } : { top: y0 + g.en * alto, left: x0, width: ancho }}
          aria-hidden="true"
        />
      ))}
      <div
        className="tablero-arm-caja"
        role="group"
        aria-label={nombre}
        aria-keyshortcuts="ArrowUp ArrowDown ArrowLeft ArrowRight"
        tabIndex={0}
        style={{ left: x0 + caja.x * ancho, top: y0 + caja.y * alto, width: Math.max(8, caja.ancho * ancho), height: Math.max(8, caja.alto * alto) }}
        onPointerDown={empezar("mover")}
        onPointerMove={mover}
        onPointerUp={soltar}
        onPointerCancel={soltar}
        onKeyDown={teclear}
      >
        <span
          className="tablero-arm-caja-esquina"
          role="presentation"
          onPointerDown={empezar("agrandar")}
          onPointerMove={mover}
          onPointerUp={soltar}
          onPointerCancel={soltar}
        />
      </div>
    </>
  );
}
