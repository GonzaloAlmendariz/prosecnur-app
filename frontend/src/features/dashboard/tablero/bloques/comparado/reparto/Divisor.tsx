/**
 * Divisor entre el gráfico y su tabla (prototipo `reparto.js`, `manija`): una raya con su manija. Se arrastra uno a
 * uno (el divisor queda bajo el puntero aunque la lámina esté escalada), al soltar va a su imán, el doble toque lo
 * lleva a Ambos y las flechas, Inicio y Fin lo mueven de imán en imán. El blanco mide 44 px de ancho.
 *
 * Es un `separator` con su valor (0 Gráfico, 50 Ambos, 100 Tabla) y su nombre accesible.
 */

import { useRef, type CSSProperties, type KeyboardEvent, type PointerEvent } from "react";
import { NOMBRE_DEL_REPARTO, repartoDeLaTecla, repartoMasCercano, tDesdeX, valorDelDivisor, type Imanes, type Reparto } from "./reparto";
import "./reparto.css";

export type DivisorProps = {
  /** Posición del divisor en x, desde el borde izquierdo de su caja. */
  x: number;
  t: number;
  imanes: Imanes;
  arrastrando: boolean;
  /** `y`: alto del puntero desde el borde de arriba de la caja, para saber qué fila tiene más cerca. */
  alArrastrar: (t: number, y: number | null) => void;
  alSoltar: () => void;
  alPoner: (r: Reparto) => void;
  /** Dónde empieza y dónde termina la raya, desde arriba de la caja. */
  arriba: number;
  alto: number;
  /** Lo que se reparte, para el nombre accesible. */
  nombre?: string;
};

type Arrastre = { id: number; x0: number; desde: number; escala: number; arriba: number };

/** Cuánto está escalada la caja en pantalla (una lámina de Presentar): ancho visto entre ancho propio. */
function escalaDe(el: HTMLElement | null): number {
  const caja = el?.offsetParent instanceof HTMLElement ? el.offsetParent : el?.parentElement;
  if (!caja || !caja.offsetWidth) return 1;
  const e = caja.getBoundingClientRect().width / caja.offsetWidth;
  return Number.isFinite(e) && e > 0 ? e : 1;
}

export function Divisor({ x, t, imanes, arrastrando, alArrastrar, alSoltar, alPoner, arriba, alto, nombre = "Reparto entre gráfico y tabla" }: DivisorProps) {
  const el = useRef<HTMLDivElement | null>(null);
  const arrastre = useRef<Arrastre | null>(null);

  const yDe = (e: PointerEvent<HTMLDivElement>, a: Arrastre): number | null => {
    const caja = el.current?.parentElement;
    if (!caja) return null;
    return (e.clientY - caja.getBoundingClientRect().top) / a.escala;
  };

  const alBajar = (e: PointerEvent<HTMLDivElement>) => {
    if (e.button) return;
    e.preventDefault();
    e.stopPropagation();
    el.current?.setPointerCapture?.(e.pointerId);
    el.current?.focus({ preventScroll: true });
    arrastre.current = { id: e.pointerId, x0: e.clientX, desde: x, escala: escalaDe(el.current), arriba };
    alArrastrar(t, yDe(e, arrastre.current));
  };
  const alMover = (e: PointerEvent<HTMLDivElement>) => {
    const a = arrastre.current;
    if (!a || a.id !== e.pointerId) return;
    alArrastrar(tDesdeX(imanes, a.desde + (e.clientX - a.x0) / a.escala), yDe(e, a));
  };
  const alLevantar = (e: PointerEvent<HTMLDivElement>) => {
    if (!arrastre.current || arrastre.current.id !== e.pointerId) return;
    arrastre.current = null;
    alSoltar();
  };
  const alTecla = (e: KeyboardEvent<HTMLDivElement>) => {
    const r = repartoDeLaTecla(e.key, t, imanes);
    if (!r) return;
    e.preventDefault();
    // Las flechas del divisor no pasan de lámina en Presentar.
    e.stopPropagation();
    alPoner(r);
  };

  return (
    <div
      ref={el}
      className={`tb-reparto-div${arrastrando ? " is-arrastre" : ""}`}
      role="separator"
      tabIndex={0}
      aria-orientation="vertical"
      aria-label={nombre}
      aria-valuemin={0}
      aria-valuemax={100}
      aria-valuenow={valorDelDivisor(t)}
      aria-valuetext={NOMBRE_DEL_REPARTO[repartoMasCercano(t)]}
      data-reparto={repartoMasCercano(t)}
      style={{ "--tb-reparto-x": `${x}px`, "--tb-reparto-arriba": `${arriba}px`, "--tb-reparto-alto": `${alto}px` } as CSSProperties}
      onPointerDown={alBajar}
      onPointerMove={alMover}
      onPointerUp={alLevantar}
      onPointerCancel={alLevantar}
      onLostPointerCapture={alLevantar}
      onDoubleClick={(e) => {
        e.stopPropagation();
        alPoner("ambos");
      }}
      onClick={(e) => e.stopPropagation()}
      onKeyDown={alTecla}
    >
      <i aria-hidden="true" />
    </div>
  );
}
