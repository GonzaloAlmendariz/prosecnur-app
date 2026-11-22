/**
 * Presentar un recorrido (prototipo aprobado, `recorridos.js`, `R.presentar`; capturas
 * `22-v14-rec-pres-*`, `22-v14-rec-transicion-*`, `22-v16-rec-transicion-*`).
 *
 * Ocupa la ventana entera sobre la app y pide pantalla completa al abrirse (Fullscreen
 * API, con el gesto que la abrió). Avanza y retrocede con el teclado, con los botones y
 * con un clic en la lámina; tras la última lámina muestra el fin del recorrido (X14).
 *
 * Transiciones entre láminas solo con `transform` y `opacity`; con movimiento reducido,
 * un cambio inmediato. En Transformar lo que sale se va antes de que entre lo nuevo: los
 * dos titulares nunca se ven a la vez (V10).
 *
 * Quien monta dibuja cada lámina (`dibujar`): la app con sus cifras de R y el visor con
 * las del paquete. La nota del expositor no se dibuja aquí.
 *
 * Superficie publicada: sin store, sin `src/lib`, `src/api` ni `src/components`.
 */

import { useEffect, useRef, type CSSProperties, type ReactNode } from "react";
import { ChevronLeft, ChevronRight, Maximize2, Undo2, X } from "../../../../vendor/lucide-react";
import type { Recorrido } from "../modelo/tipos";
import { usePresentacion } from "./usePresentacion";
import "./presentacion.css";

export type PresentacionProps = {
  recorrido: Recorrido;
  desde: number;
  movimientoReducido: boolean;
  /** La lámina `indice` con sus cifras, en modo presentar. */
  dibujar: (indice: number) => ReactNode;
  alSalir: (indiceFinal: number) => void;
  alCambiar?: (indice: number) => void;
};

export function Presentacion({ recorrido, desde, movimientoReducido, dibujar, alSalir, alCambiar }: PresentacionProps) {
  const raiz = useRef<HTMLElement | null>(null);
  const total = recorrido.pasos.length;
  const indiceVigente = useRef(desde);
  const pres = usePresentacion({
    total,
    desde,
    raiz,
    movimientoReducido,
    alSalir: () => alSalir(indiceVigente.current),
    alCambiar,
  });
  indiceVigente.current = pres.indice;

  // Un clic en la lámina avanza, como en una presentación; un clic en un control de la lámina o del fin, no.
  const caja = useRef<HTMLDivElement | null>(null);
  const siguiente = useRef(pres.siguiente);
  siguiente.current = pres.siguiente;
  useEffect(() => {
    const el = caja.current;
    if (!el) return undefined;
    const alClic = (e: MouseEvent) => {
      const t = e.target instanceof Element ? e.target : null;
      if (!t || t.closest("button, a, input, select, textarea, .tb-pres-final")) return;
      if (t.closest(".tb-pres-lamina:not(.is-saliendo)")) siguiente.current();
    };
    el.addEventListener("click", alClic);
    return () => el.removeEventListener("click", alClic);
  }, []);

  // Al abrir: foco dentro y pantalla completa (si el navegador la concede). Al cerrar, el foco vuelve.
  useEffect(() => {
    const previo = document.activeElement instanceof HTMLElement ? document.activeElement : null;
    raiz.current?.focus();
    if (typeof navigator === "undefined" || !navigator.webdriver) void raiz.current?.requestFullscreen?.().catch(() => undefined);
    const cuerpo = document.body;
    cuerpo.classList.add("tb-pres-abierta");
    return () => {
      cuerpo.classList.remove("tb-pres-abierta");
      if (previo?.isConnected) previo.focus();
    };
  }, []);

  const paso = recorrido.pasos[pres.indice];
  const saliente = pres.saliente !== null ? recorrido.pasos[pres.saliente] : null;
  // Hacia adelante manda la transición de la lámina que entra; hacia atrás, la de la que sale.
  const transicion = (pres.sentido < 0 ? saliente?.transicion : paso?.transicion) ?? "transformar";
  const efectiva = pres.sentido === 0 ? "fundido" : transicion;
  const progreso = total ? ((pres.indice + 1) / total) * 100 : 0;

  return (
    <section
      ref={raiz}
      className="tb-pres"
      aria-label={`Presentación: ${recorrido.nombre}`}
      aria-roledescription="presentación"
      tabIndex={-1}
      data-movimiento={movimientoReducido ? "reducido" : undefined}
    >
      <div className="tb-pres-progreso" aria-hidden="true">
        <i style={{ transform: `scaleX(${progreso / 100})` }} />
      </div>
      <div className="tb-pres-cuerpo">
        <div ref={caja} className="tb-pres-caja" data-transicion={efectiva} data-sentido={pres.sentido}>
          {saliente && pres.saliente !== null ? (
            <div key={`s-${pres.vuelta}`} className="tb-pres-lamina is-saliendo" aria-hidden="true">
              {dibujar(pres.saliente)}
            </div>
          ) : null}
          {paso ? (
            <div
              key={`e-${pres.vuelta}`}
              className={`tb-pres-lamina${pres.saliente !== null ? " is-entrando" : ""}`}
              style={{ "--tb-pres-dx": `${pres.sentido}` } as CSSProperties}
            >
              {dibujar(pres.indice)}
            </div>
          ) : null}
          {pres.fin ? (
            <div className="tb-pres-final" role="status">
              <b>Fin del recorrido</b>
              <span>{`${recorrido.nombre}, ${total} ${total === 1 ? "lámina" : "láminas"}`}</span>
              <div className="tb-pres-final-acciones">
                <button type="button" className="tb-pres-b is-texto" onClick={pres.volverAlInicio}>
                  <Undo2 size={15} aria-hidden="true" />
                  Volver al inicio
                </button>
                <button type="button" className="tb-pres-b is-texto" onClick={() => alSalir(pres.indice)}>
                  <X size={15} aria-hidden="true" />
                  Terminar
                </button>
              </div>
            </div>
          ) : null}
        </div>
      </div>
      <div className="tb-pres-ctl" role="toolbar" aria-label="Controles de la presentación">
        <button type="button" className="tb-pres-b" aria-label="Lámina anterior" disabled={pres.indice === 0 && !pres.fin} onClick={pres.anterior}>
          <ChevronLeft size={18} aria-hidden="true" />
        </button>
        <span className="tb-pres-cuenta" aria-live="polite">{`${pres.indice + 1} de ${total}`}</span>
        <button type="button" className="tb-pres-b" aria-label="Lámina siguiente" disabled={pres.fin} onClick={pres.siguiente}>
          <ChevronRight size={18} aria-hidden="true" />
        </button>
        <span className="tb-pres-sep" aria-hidden="true" />
        <button type="button" className="tb-pres-b" aria-label="Pantalla completa" title="Pantalla completa (F)" onClick={pres.alternarPantallaCompleta}>
          <Maximize2 size={16} aria-hidden="true" />
        </button>
        <button type="button" className="tb-pres-b" aria-label="Terminar la presentación" title="Terminar (Esc)" onClick={() => alSalir(pres.indice)}>
          <X size={18} aria-hidden="true" />
        </button>
      </div>
      <p className="tb-pres-anuncio" aria-live="polite">{paso ? `Lámina ${pres.indice + 1} de ${total}: ${paso.titular}` : ""}</p>
    </section>
  );
}
