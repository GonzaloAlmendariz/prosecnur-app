/**
 * "Respuestas" en Presentar (diseño del gráfico en foco, sección 2, N1): lo respondido en todas las escenas. En el panel se
 * reabre una y se ancla; en la pantalla final se eligen las que se guardan en el guion.
 *
 * La fila entera es el botón que reabre (o elige). Solo dibuja: lo que hace cada cosa lo da quien lo monta. Superficie
 * publicada: sin store, sin `src/lib`, `src/api` ni `src/components` (el visor no lo carga).
 */

import { useEffect, useRef, useState } from "react";
import { Bookmark, Pin, X } from "../../../../../vendor/lucide-react";
import type { RespuestaVista } from "../../escenas/fuente";
import "./respuestas.css";

function Texto({ r }: { r: RespuestaVista }) {
  return (
    <>
      <span className="tb-resp-num">{r.escena}</span>
      <span className="tb-resp-txt">
        <b>{r.titulo}</b>
        {r.condiciones.length ? <small>{r.condiciones.join(", ")}</small> : null}
      </span>
    </>
  );
}

export type PanelDeRespuestasProps = {
  lista: readonly RespuestaVista[];
  alAbrir: (clave: string) => void;
  alAnclar: (clave: string) => void;
  alCerrar: () => void;
};

export function PanelDeRespuestas({ lista, alAbrir, alAnclar, alCerrar }: PanelDeRespuestasProps) {
  const panel = useRef<HTMLDivElement | null>(null);
  useEffect(() => {
    const previo = document.activeElement instanceof HTMLElement ? document.activeElement : null;
    panel.current?.querySelector<HTMLElement>(".tb-resp-fila")?.focus({ preventScroll: true });
    return () => {
      if (previo?.isConnected) previo.focus({ preventScroll: true });
    };
  }, []);
  const mover = (d: 1 | -1) => {
    const filas = [...(panel.current?.querySelectorAll<HTMLElement>(".tb-resp-fila") ?? [])];
    const i = filas.findIndex((f) => f === document.activeElement || f.parentElement?.contains(document.activeElement));
    filas[(i + d + filas.length) % filas.length]?.focus({ preventScroll: false });
  };
  // Región con nombre, como la rejilla de escenas: no es modal (la barra sigue activa) y la sala está en pantalla completa,
  // donde un portal a `body` (`components/Popover`, `Dialog`) no se ve. Esc lo cierra por la regla única de la sala.
  return (
    <div
      ref={panel}
      className="tb-resp"
      role="region"
      aria-label="Respuestas"
      onKeyDown={(e) => {
        if (e.key !== "ArrowDown" && e.key !== "ArrowUp") return;
        e.preventDefault();
        e.stopPropagation();
        mover(e.key === "ArrowDown" ? 1 : -1);
      }}
    >
      <header className="tb-resp-cab">
        <b>Respuestas</b>
        <button type="button" className="tb-resp-b" aria-label="Cerrar las respuestas" title="Cerrar (Esc)" onClick={alCerrar}>
          <X size={16} aria-hidden="true" />
        </button>
      </header>
      <ul className="tb-resp-lista">
        {lista.map((r) => (
          <li key={r.clave}>
            <button type="button" className="tb-resp-fila" aria-current={r.actual ? "true" : undefined} aria-label={`Escena ${r.escena}: ${[r.titulo, ...r.condiciones].join(", ")}`} onClick={() => alAbrir(r.clave)}>
              <Texto r={r} />
            </button>
            <button type="button" className="tb-resp-b" aria-pressed={r.anclada} aria-label={`Anclar: ${r.titulo}`} title={r.anclada ? "Anclada" : "Anclar"} onClick={() => alAnclar(r.clave)}>
              <Pin size={15} aria-hidden="true" />
            </button>
          </li>
        ))}
      </ul>
    </div>
  );
}

export type RespuestasFinalesProps = {
  lista: readonly RespuestaVista[];
  /** Guarda las elegidas; `true` si quedaron guardadas. */
  alGuardar: (claves: readonly string[]) => boolean;
  alAbrir: (clave: string) => void;
};

export function RespuestasFinales({ lista, alGuardar, alAbrir }: RespuestasFinalesProps) {
  const [fuera, setFuera] = useState<ReadonlySet<string>>(new Set());
  const [guardadas, setGuardadas] = useState<ReadonlySet<string>>(new Set());
  const sirve = (r: RespuestaVista) => r.causaSinGuardar === null && !guardadas.has(r.clave);
  const elegidas = lista.filter((r) => sirve(r) && !fuera.has(r.clave)).map((r) => r.clave);
  return (
    <section className="tb-resp is-final" aria-label="Respuestas de la presentación">
      <header className="tb-resp-cab">
        <b>Respuestas</b>
        <button
          type="button"
          className="tb-pres-b is-texto tb-resp-guardar"
          disabled={!elegidas.length}
          onClick={() => {
            if (alGuardar(elegidas)) setGuardadas((g) => new Set([...g, ...elegidas]));
          }}
        >
          <Bookmark size={15} aria-hidden="true" />
          {elegidas.length === 1 ? "Guardar 1 en el guion" : `Guardar ${elegidas.length} en el guion`}
        </button>
      </header>
      <ul className="tb-resp-lista">
        {lista.map((r) => {
          const elegida = elegidas.includes(r.clave);
          return (
            <li key={r.clave}>
              <button type="button" className="tb-resp-fila" aria-label={`Abrir escena ${r.escena}: ${[r.titulo, ...r.condiciones].join(", ")}`} onClick={() => alAbrir(r.clave)}>
                <Texto r={r} />
              </button>
              {sirve(r) ? (
                <button
                  type="button"
                  role="switch"
                  className="tb-resp-sw"
                  aria-checked={elegida}
                  aria-label={`Guardar: ${r.titulo}`}
                  onClick={() =>
                    setFuera((f) => {
                      const n = new Set(f);
                      if (n.has(r.clave)) n.delete(r.clave);
                      else n.add(r.clave);
                      return n;
                    })
                  }
                >
                  <i aria-hidden="true" />
                </button>
              ) : (
                <small className="tb-resp-causa">{guardadas.has(r.clave) ? "Guardada" : r.causaSinGuardar}</small>
              )}
            </li>
          );
        })}
      </ul>
    </section>
  );
}
