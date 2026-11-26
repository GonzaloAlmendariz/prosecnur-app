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
import { franjaDeLectura } from "./franjaDeLectura";
import { textoDelApartado } from "./textoDeLaLectura";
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
  /** Avisa qué escena queda a la vista al leer (Presentar parte de ella). */
  alActiva?: (indice: number) => void;
};

/** Ancho bajo el que el escenario va arriba del texto (`lectura.css`). */
const ESCENARIO_ARRIBA = "(max-width: 1100px)";

/** Quien desplaza la lectura: la hoja de la app o, en el tablero publicado, el propio navegador (`null`). */
function duenoDelDesplazamiento(desde: HTMLElement): HTMLElement | null {
  for (let p = desde.parentElement; p && p !== document.body; p = p.parentElement) {
    if (/auto|scroll/.test(getComputedStyle(p).overflowY)) return p;
  }
  return null;
}

function LecturaDeEscenas({ recorrido, fuente, movimientoReducido, alExplorar, desde = 0, alListo, alActiva }: { recorrido: Recorrido; fuente: FuenteDeEscenas; movimientoReducido: boolean; alExplorar?: (i: number) => void; desde?: number; alListo?: (listo: boolean) => void; alActiva?: (i: number) => void }) {
  const escenas = useMemo(() => escenasDelRecorrido(fuente.tablero, fuente.recorrido), [fuente]);
  const n = escenas.length;
  const [activa, setActiva] = useState(Math.max(0, Math.min(n - 1, desde)));
  const texto = useRef<HTMLOListElement | null>(null);
  const fijo = useRef<HTMLDivElement | null>(null);
  const hoja = useRef<HTMLDivElement | null>(null);
  const rotuloDeFiltro = useMemo(() => rotuloDeFiltroDe(fuente.tablero, fuente.categorias), [fuente.tablero, fuente.categorias]);
  const avisar = useRef(alActiva);
  avisar.current = alActiva;
  useEffect(() => {
    avisar.current?.(activa);
  }, [activa]);

  // Alto del escenario fijo y de la ventana en que se lee: con ellos la hoja centra el escenario y, cuando va arriba
  // del texto, los apartados lo descuentan (`lectura.css`).
  useEffect(() => {
    const el = fijo.current;
    const raiz = hoja.current;
    if (!el || !raiz || typeof ResizeObserver === "undefined") return undefined;
    const dueno = duenoDelDesplazamiento(raiz);
    const medir = () => {
      raiz.style.setProperty("--leer-alto-fijo", `${Math.round(el.getBoundingClientRect().height)}px`);
      raiz.style.setProperty("--leer-ventana", `${dueno?.clientHeight ?? window.innerHeight}px`);
    };
    medir();
    const ro = new ResizeObserver(medir);
    ro.observe(el);
    if (dueno) ro.observe(dueno);
    window.addEventListener("resize", medir);
    return () => {
      ro.disconnect();
      window.removeEventListener("resize", medir);
    };
  }, []);

  // Activo es el apartado que cruza la franja de lectura de la ventana (`franjaDeLectura`): con el escenario arriba,
  // la del texto que queda bajo él (el escenario queda fijo en lo alto de quien desplaza: su borde inferior es ese borde
  // más su alto). Se vuelve a calcular al cambiar el tamaño de la ventana.
  useEffect(() => {
    const raiz = texto.current;
    if (!raiz || typeof IntersectionObserver === "undefined") return undefined;
    const items = [...raiz.querySelectorAll<HTMLElement>(".tb-lectura-rec-item")];
    let obs: IntersectionObserver | null = null;
    const observar = () => {
      obs?.disconnect();
      const arriba = typeof window.matchMedia === "function" && window.matchMedia(ESCENARIO_ARRIBA).matches;
      const fin = arriba && fijo.current ? (duenoDelDesplazamiento(raiz)?.getBoundingClientRect().top ?? 0) + fijo.current.getBoundingClientRect().height : null;
      obs = new IntersectionObserver(
        (entradas) => {
          const dentro = entradas.filter((x) => x.isIntersecting).sort((a, b) => b.intersectionRatio - a.intersectionRatio)[0];
          const i = dentro ? items.indexOf(dentro.target as HTMLElement) : -1;
          if (i >= 0) setActiva(i);
        },
        { rootMargin: franjaDeLectura(window.innerHeight, fin), threshold: [0, 0.5, 1] },
      );
      items.forEach((it) => obs?.observe(it));
    };
    observar();
    window.addEventListener("resize", observar);
    return () => {
      window.removeEventListener("resize", observar);
      obs?.disconnect();
    };
  }, [n]);

  const nombre = recorrido.nombre.trim() || "Recorrido sin nombre";
  return (
    <section className="tb-lectura-rec is-escenas" aria-label={`Lectura de ${nombre}`}>
      <div ref={hoja} className="tb-leer" data-estilo={fuente.recorrido.estilo}>
        <ol ref={texto} className="tb-leer-texto tb-lectura-rec-lista" data-qa-geometry-group="tablero/recorridos-lectura" data-qa-geometry-contract="intrinsic">
          {escenas.map((e, i) => {
            const t = textoDelApartado(e, i, nombre, fuente.estudio, rotuloDeFiltro);
            const Titular = t.cabecera ? "h2" : "h3";
            return (
              <li
                key={e.id}
                className={`tb-lectura-rec-item tb-leer-apartado${t.cabecera ? " tb-leer-cabecera" : ""}${i === activa ? " is-activo" : ""}`}
                data-i={i}
                aria-current={i === activa ? "step" : undefined}
              >
                {t.ceja ? <p className="tb-leer-ceja">{t.ceja}</p> : <span className="tb-leer-num">{String(i + 1).padStart(2, "0")}</span>}
                {t.titular ? <Titular>{t.titular}</Titular> : null}
                {t.bajada ? <p className="tb-leer-bajada">{t.bajada}</p> : null}
                {t.parrafo ? <p>{t.parrafo}</p> : null}
                {t.nota ? <p className="tb-leer-nota">{t.nota}</p> : null}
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
        <div ref={fijo} className="tb-leer-fijo">
          <Escenario fuente={fuente} escenas={escenas} indice={activa} movimientoReducido={movimientoReducido} lectura alListo={alListo} />
          <span className="tb-leer-cuenta" aria-live="polite">{`Escena ${activa + 1} de ${n}`}</span>
        </div>
      </div>
    </section>
  );
}

export function LecturaPorLaminas({ recorrido, dibujar, escenas, movimientoReducido = false, alExplorar, desde, alListo, alActiva }: LecturaPorLaminasProps) {
  if (escenas) return <LecturaDeEscenas recorrido={recorrido} fuente={escenas} movimientoReducido={movimientoReducido} alExplorar={alExplorar} desde={desde} alListo={alListo} alActiva={alActiva} />;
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
