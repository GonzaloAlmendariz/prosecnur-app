/**
 * El dato al señalar en la sala (prototipo aprobado de comparar, `senalar`, `.dato`): junto al puntero, o bajo la marca
 * con el foco del teclado, la cifra, la opción, el grupo y la base de esa marca (`escenas/datoAlSenalar.ts`). Solo con un
 * gráfico en foco o dos a la vista; nunca sobre un menú o la esfera abiertos. No toma el foco ni los clics.
 *
 * Superficie publicada: sin store, sin `src/lib`, `src/api` ni `src/components`.
 */

import { useCallback, useEffect, useLayoutEffect, useRef, useState, type ReactNode } from "react";
import { createPortal } from "react-dom";
import { ContextoDelSenalar, datoSenalado, type Senalado } from "../escenas/datoAlSenalar";
import type { MinimoCasos } from "../modelo/tipos";
import "./datoAlSenalar.css";

/** Separación del dato respecto del puntero o de la marca, y margen con el borde de la ventana. */
const HOLGURA = 14;
const BORDE = 6;

export function ProveedorDelSenalar({ activo, sala, minimo, children }: { activo: boolean; sala: HTMLElement | null; minimo: MinimoCasos; children: ReactNode }) {
  const [senalado, setSenalado] = useState<Senalado | null>(null);
  const puntero = useRef<{ x: number; y: number; teclado: boolean }>({ x: 0, y: 0, teclado: false });
  // Sin una posición del puntero ni una marca con el foco del teclado, el dato no tiene dónde ir: no se muestra (D10, el
  // dato quedaba fijo en la esquina de la sala al pasar los controles a la esfera).
  const [conLugar, setConLugar] = useState(false);
  const senaladoRef = useRef(senalado);
  senaladoRef.current = senalado;
  const caja = useRef<HTMLDivElement | null>(null);
  const colocar = useCallback(() => {
    const el = caja.current;
    if (!el) return;
    let x = puntero.current.x + HOLGURA;
    let y = puntero.current.y + HOLGURA + 2;
    const enfocada = document.activeElement instanceof Element && document.activeElement.matches('[data-marca="si"]') ? document.activeElement : null;
    if (puntero.current.teclado && enfocada) {
      const r = enfocada.getBoundingClientRect();
      x = r.left + r.width / 2 + HOLGURA;
      y = r.bottom + HOLGURA;
    }
    const w = el.offsetWidth;
    const h = el.offsetHeight;
    // Si no cabe abajo va arriba de la marca; nunca fuera de la ventana.
    if (y + h + BORDE > window.innerHeight) y = Math.max(BORDE, y - h - 2 * HOLGURA - 8);
    x = Math.max(BORDE, Math.min(window.innerWidth - w - BORDE, x));
    el.style.left = `${Math.round(x)}px`;
    el.style.top = `${Math.round(y)}px`;
  }, []);
  useEffect(() => {
    const mover = (e: PointerEvent) => {
      if (e.pointerType === "touch") return;
      puntero.current = { x: e.clientX, y: e.clientY, teclado: false };
      setConLugar(true);
      if (caja.current && senaladoRef.current) colocar();
    };
    const tecla = () => {
      puntero.current = { ...puntero.current, teclado: true };
      setConLugar(true);
    };
    // Tocar fuera de una marca (un control de la sala, la esfera) cierra el dato: la marca que lo abrió pudo irse sin
    // avisar al salir.
    const tocar = (e: PointerEvent) => {
      if (!(e.target instanceof Element) || !e.target.closest('[data-marca="si"]')) setSenalado(null);
    };
    const salir = () => setSenalado(null);
    window.addEventListener("pointermove", mover, true);
    window.addEventListener("keydown", tecla, true);
    window.addEventListener("pointerdown", tocar, true);
    window.addEventListener("blur", salir);
    return () => {
      window.removeEventListener("pointermove", mover, true);
      window.removeEventListener("keydown", tecla, true);
      window.removeEventListener("pointerdown", tocar, true);
      window.removeEventListener("blur", salir);
    };
  }, []);
  const senalar = useCallback((s: Senalado | null) => setSenalado(s), []);
  useEffect(() => {
    if (!activo) setSenalado(null);
  }, [activo]);
  const dato = activo && senalado && conLugar ? datoSenalado(senalado, minimo) : null;
  useLayoutEffect(() => {
    if (dato) colocar();
  });
  return (
    <ContextoDelSenalar.Provider value={activo ? senalar : null}>
      {children}
      {dato && sala
        ? createPortal(
            <div ref={caja} className="tb-dato" aria-hidden="true">
              {dato.cifra ? <b className="tb-dato-cifra">{dato.cifra}</b> : null}
              <span className="tb-dato-opcion">{dato.opcion}</span>
              {dato.grupo ? <small className="tb-dato-grupo">{dato.grupo}</small> : null}
              {dato.proteccion ? <small className="tb-dato-proteccion">{dato.proteccion}</small> : null}
              {dato.diferencia ? <small className="tb-dato-diferencia">{dato.diferencia}</small> : null}
            </div>,
            sala,
          )
        : null}
    </ContextoDelSenalar.Provider>
  );
}
