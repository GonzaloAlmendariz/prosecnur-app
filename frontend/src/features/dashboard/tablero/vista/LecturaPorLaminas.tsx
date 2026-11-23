/**
 * Lectura de un recorrido, para quien lo abre solo.
 *
 * - Con `escenas` (ADR 0151, recorridos por escenas; prototipo aprobado, `leer.js` y
 *   `3-vistas.css`, `.leer*`): el escenario queda fijo a un lado y el texto avanza al desplazarse;
 *   cuando un apartado cruza la franja central de la ventana, la escena cambia con el mismo viaje
 *   que en la presentación. Cada apartado lleva su número, el titular, el párrafo de lectura (o el
 *   texto de apoyo) y el filtro de la escena. En pantallas angostas el escenario va arriba.
 * - Sin `escenas` (`dibujar`): una columna de láminas, cada una con su número (prototipo,
 *   `R.lecturaHtml`).
 *
 * En los dos casos, si quien monta lo ofrece, "Explorar el tablero" desde cada paso. Cada paso
 * es un `.tb-lectura-rec-item`: el visor sigue con ellos la escena que está a la vista.
 *
 * Superficie publicada: sin store, sin `src/lib`, `src/api` ni `src/components`.
 */

import { useEffect, useMemo, useRef, useState, type ReactNode } from "react";
import { MousePointer2 } from "../../../../vendor/lucide-react";
import { escenasDelRecorrido } from "../escenas/entradas";
import { Escenario } from "../escenas/Escenario";
import type { FuenteDeEscenas } from "../escenas/fuente";
import type { Recorrido } from "../modelo/tipos";
import { rotuloDeFiltroDe } from "./Lamina";
import "./lectura.css";

export type LecturaPorLaminasProps = {
  recorrido: Recorrido;
  /** La lámina `indice`. Sin `escenas`. */
  dibujar?: (indice: number) => ReactNode;
  /** Las escenas del recorrido con su origen de cifras: la lectura usa el escenario fijo. */
  escenas?: FuenteDeEscenas;
  movimientoReducido?: boolean;
  /** "Explorar el tablero" desde una lámina. Sin él, no se ofrece. */
  alExplorar?: (indice: number) => void;
  /** Escena a la vista al abrir. */
  desde?: number;
  /** La escena a la vista tiene todas sus cifras (la readiness). */
  alListo?: (listo: boolean) => void;
};

/** Franja central de la ventana en que un apartado pasa a ser el activo (prototipo: 42 % arriba y abajo). */
const FRANJA_CENTRAL = "-42% 0px -42% 0px";

function LecturaDeEscenas({ recorrido, fuente, movimientoReducido, alExplorar, desde = 0, alListo }: { recorrido: Recorrido; fuente: FuenteDeEscenas; movimientoReducido: boolean; alExplorar?: (i: number) => void; desde?: number; alListo?: (listo: boolean) => void }) {
  const escenas = useMemo(() => escenasDelRecorrido(fuente.tablero, fuente.recorrido), [fuente]);
  const n = escenas.length;
  const [activa, setActiva] = useState(Math.max(0, Math.min(n - 1, desde)));
  const texto = useRef<HTMLOListElement | null>(null);
  const rotuloDeFiltro = useMemo(() => rotuloDeFiltroDe(fuente.tablero, fuente.categorias), [fuente.tablero, fuente.categorias]);

  // Activo es el apartado que cruza la franja central de la ventana.
  useEffect(() => {
    const raiz = texto.current;
    if (!raiz || typeof IntersectionObserver === "undefined") return undefined;
    const items = [...raiz.querySelectorAll<HTMLElement>(".tb-lectura-rec-item")];
    const obs = new IntersectionObserver(
      (entradas) => {
        const dentro = entradas.filter((x) => x.isIntersecting).sort((a, b) => b.intersectionRatio - a.intersectionRatio)[0];
        const i = dentro ? items.indexOf(dentro.target as HTMLElement) : -1;
        if (i >= 0) setActiva(i);
      },
      { rootMargin: FRANJA_CENTRAL, threshold: [0, 0.5, 1] },
    );
    items.forEach((it) => obs.observe(it));
    return () => obs.disconnect();
  }, [n]);

  return (
    <section className="tb-lectura-rec is-escenas" aria-label={`Lectura de ${recorrido.nombre}`}>
      <header className="tb-lectura-rec-cab">
        <b>{recorrido.nombre.trim() || "Recorrido sin nombre"}</b>
        <small>{`${n} ${n === 1 ? "escena" : "escenas"}`}</small>
      </header>
      <div className="tb-leer" data-estilo={fuente.recorrido.estilo}>
        <ol ref={texto} className="tb-leer-texto tb-lectura-rec-lista" data-qa-geometry-group="tablero/recorridos-lectura" data-qa-geometry-contract="intrinsic">
          {escenas.map((e, i) => {
            const parrafo = (e.lectura.trim() || e.apoyo.trim());
            const filtro = e.estado.filtro.map(rotuloDeFiltro).join(" y ");
            return (
              <li key={e.id} className={`tb-lectura-rec-item tb-leer-apartado${i === activa ? " is-activo" : ""}`} data-i={i} aria-current={i === activa ? "step" : undefined}>
                <span className="tb-leer-num">{String(i + 1).padStart(2, "0")}</span>
                {e.titular.trim() ? <h3>{e.titular.trim()}</h3> : null}
                {parrafo ? <p>{parrafo}</p> : null}
                {filtro ? <p className="tb-leer-nota">{filtro}</p> : null}
                {alExplorar ? (
                  <button type="button" className="tb-lectura-rec-explorar" onClick={() => alExplorar(i)}>
                    <MousePointer2 size={14} aria-hidden="true" />
                    Explorar el tablero
                  </button>
                ) : null}
              </li>
            );
          })}
        </ol>
        <div className="tb-leer-fijo">
          <Escenario fuente={fuente} escenas={escenas} indice={activa} movimientoReducido={movimientoReducido} alListo={alListo} />
          <span className="tb-leer-cuenta" aria-live="polite">{`Escena ${activa + 1} de ${n}`}</span>
        </div>
      </div>
    </section>
  );
}

export function LecturaPorLaminas({ recorrido, dibujar, escenas, movimientoReducido = false, alExplorar, desde, alListo }: LecturaPorLaminasProps) {
  if (escenas) return <LecturaDeEscenas recorrido={recorrido} fuente={escenas} movimientoReducido={movimientoReducido} alExplorar={alExplorar} desde={desde} alListo={alListo} />;
  const n = recorrido.pasos.length;
  return (
    <section className="tb-lectura-rec" aria-label={`Lectura de ${recorrido.nombre}`}>
      <header className="tb-lectura-rec-cab">
        <b>{recorrido.nombre.trim() || "Recorrido sin nombre"}</b>
        <small>{`${n} ${n === 1 ? "lámina" : "láminas"}`}</small>
      </header>
      <ol className="tb-lectura-rec-lista" data-qa-geometry-group="tablero/recorridos-lectura" data-qa-geometry-contract="equal">
        {recorrido.pasos.map((p, i) => (
          <li key={p.id} className="tb-lectura-rec-item" data-qa-geometry-member>
            <div className="tb-lectura-rec-caja">{dibujar?.(i)}</div>
            <div className="tb-lectura-rec-pie">
              <span>{`Lámina ${i + 1} de ${n}`}</span>
              {alExplorar ? (
                <button type="button" className="tb-lectura-rec-explorar" onClick={() => alExplorar(i)}>
                  <MousePointer2 size={14} aria-hidden="true" />
                  Explorar el tablero
                </button>
              ) : null}
            </div>
          </li>
        ))}
      </ol>
    </section>
  );
}
