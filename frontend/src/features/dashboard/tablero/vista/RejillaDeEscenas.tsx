/**
 * Rejilla de escenas de Presentar (diseño, "Cómo se presenta y se lee": "Todas las escenas a la vista para saltar a
 * una"; prototipo aprobado, `rejilla-1440.png`): la miniatura de cada escena con su número y su titular, la actual
 * marcada. Elegir una salta a ella y cierra la rejilla; Esc o la tecla G la cierran sin moverse.
 *
 * Las miniaturas se dibujan con el escenario quieto y entran una tras otra: cada una pide sus cifras cuando la
 * anterior ya las tiene, así lo que comparten no se pide dos veces y el motor no recibe todas las escenas a la vez. Si
 * la anterior no las tiene en `ESPERA_POR_MINIATURA_MS`, entra igual (`escenas/esperaDeMiniaturas.ts`): una escena
 * atascada no deja a las demás sin dibujar. Mientras espera, una miniatura guarda su lugar con la misma caja (C2).
 *
 * Superficie publicada: sin store, sin `src/lib`, `src/api` ni `src/components`.
 */

import { useCallback, useEffect, useRef, useState, type KeyboardEvent } from "react";
import { dosCifras } from "../modelo/maquetas";
import type { Escena } from "../modelo/tipos";
import { Escenario } from "../escenas/Escenario";
import { ESPERA_POR_MINIATURA_MS, miniaturasMontadas } from "../escenas/esperaDeMiniaturas";
import type { FuenteDeEscenas } from "../escenas/fuente";

export type RejillaDeEscenasProps = {
  fuente: FuenteDeEscenas;
  escenas: readonly Escena[];
  actual: number;
  alElegir: (indice: number) => void;
  alCerrar: () => void;
  /** El nombre del recorrido: la rejilla lo dice arriba, con la cuenta de escenas. Sin él, no lleva cabecera. */
  nombre?: string;
};

export function RejillaDeEscenas({ fuente, escenas, actual, alElegir, alCerrar, nombre }: RejillaDeEscenasProps) {
  const [cargadas, setCargadas] = useState(1);
  const raiz = useRef<HTMLDivElement | null>(null);
  const cerrar = useRef(alCerrar);
  cerrar.current = alCerrar;
  const elegir = useRef(alElegir);
  elegir.current = alElegir;
  const inicial = useRef(actual);

  // Al abrir, el foco en la escena actual; al cerrar, de vuelta a quien la abrió.
  useEffect(() => {
    const previo = document.activeElement instanceof HTMLElement ? document.activeElement : null;
    raiz.current?.querySelector<HTMLElement>(`[data-i="${inicial.current}"]`)?.focus({ preventScroll: false });
    return () => {
      if (previo?.isConnected) previo.focus({ preventScroll: true });
    };
  }, []);

  // Esc cierra la rejilla antes que la presentación; las flechas se mueven entre miniaturas, no entre escenas.
  useEffect(() => {
    const alTeclear = (e: globalThis.KeyboardEvent) => {
      if (e.defaultPrevented || e.metaKey || e.ctrlKey || e.altKey) return;
      if (e.key === "Escape" || e.key === "g" || e.key === "G") {
        e.preventDefault();
        cerrar.current();
        return;
      }
      // Intro y Espacio sobre una miniatura saltan a esa escena y cierran la rejilla (nunca avanzan una escena).
      const enfocada = document.activeElement instanceof HTMLElement ? document.activeElement.closest<HTMLElement>("button[data-i]") : null;
      if ((e.key === "Enter" || e.key === " ") && enfocada && raiz.current?.contains(enfocada)) {
        e.preventDefault();
        e.stopPropagation();
        elegir.current(Number(enfocada.dataset.i));
      } else if (["ArrowRight", "ArrowLeft", "ArrowUp", "ArrowDown", "PageUp", "PageDown", "Home", "End", "Backspace"].includes(e.key) && raiz.current?.contains(document.activeElement)) {
        // La presentación no avanza mientras la rejilla está abierta; el movimiento lo hace la rejilla.
        e.preventDefault();
      }
    };
    window.addEventListener("keydown", alTeclear, true);
    return () => window.removeEventListener("keydown", alTeclear, true);
  }, []);

  const escenasRef = useRef(escenas.length);
  escenasRef.current = escenas.length;
  // Un aviso estable por miniatura: la siguiente entra cuando esta tiene sus cifras.
  const avisos = useRef(new Map<number, (listo: boolean) => void>());
  const lista = useCallback((i: number) => {
    let f = avisos.current.get(i);
    if (!f) {
      f = (listo: boolean) => {
        if (listo) setCargadas((n) => miniaturasMontadas(n, escenasRef.current, { lista: i }));
      };
      avisos.current.set(i, f);
    }
    return f;
  }, []);
  // La última que entró tiene su tiempo: si no avisa que tiene cifras, entra la siguiente igual.
  useEffect(() => {
    if (cargadas >= escenas.length) return undefined;
    const t = window.setTimeout(() => setCargadas((n) => miniaturasMontadas(n, escenasRef.current, { vencida: true })), ESPERA_POR_MINIATURA_MS);
    return () => window.clearTimeout(t);
  }, [cargadas, escenas.length]);

  const mover = (e: KeyboardEvent<HTMLOListElement>) => {
    const botones = [...(raiz.current?.querySelectorAll<HTMLButtonElement>("button[data-i]") ?? [])];
    const i = botones.findIndex((b) => b === document.activeElement);
    if (i < 0) return;
    // El foco no sale de la rejilla mientras está abierta: Tab da la vuelta.
    if (e.key === "Tab") {
      const ultimo = botones.length - 1;
      if (!e.shiftKey && i === ultimo) {
        e.preventDefault();
        botones[0]?.focus();
      } else if (e.shiftKey && i === 0) {
        e.preventDefault();
        botones[ultimo]?.focus();
      }
      return;
    }
    const columnas = Math.max(1, Math.round((raiz.current?.querySelector("ol")?.clientWidth ?? 1) / Math.max(1, botones[0]?.offsetWidth ?? 1)));
    const destino: Record<string, number> = { ArrowRight: i + 1, ArrowLeft: i - 1, ArrowDown: i + columnas, ArrowUp: i - columnas, Home: 0, End: botones.length - 1 };
    const j = destino[e.key];
    if (j === undefined) return;
    e.preventDefault();
    botones[Math.max(0, Math.min(botones.length - 1, j))]?.focus();
  };

  return (
    <div ref={raiz} className="tb-pres-rejilla" role="region" aria-label="Escenas" data-pocas={escenas.length <= 8 ? "" : undefined}>
      {nombre ? (
        <header className="tb-pres-rejilla-cab">
          <b>{nombre}</b>
          <span>{`${escenas.length} ${escenas.length === 1 ? "escena" : "escenas"}`}</span>
        </header>
      ) : null}
      <ol className="tb-pres-rejilla-lista" onKeyDown={mover} data-qa-geometry-group="rejilla-de-escenas" data-qa-geometry-contract="equal">
        {escenas.map((e, i) => (
          <li key={e.id}>
            <button
              type="button"
              data-i={i}
              className={`tb-pres-rejilla-escena${i === actual ? " is-actual" : ""}`}
              aria-current={i === actual ? "step" : undefined}
              onClick={() => alElegir(i)}
            >
              <span className="tb-pres-rejilla-mini" aria-hidden="true">
                {i < cargadas ? <Escenario fuente={fuente} escenas={escenas} indice={i} movimientoReducido quieto mini alListo={lista(i)} /> : null}
              </span>
              <span className="tb-pres-rejilla-pie">
                {/* El nombre accesible es el texto visible (número y titular), con "Escena" delante solo para el lector. */}
                <b>
                  <span className="pulso-sr-only">Escena </span>
                  {dosCifras(i + 1)}
                </b>{" "}
                <span>{e.titular.trim()}</span>
              </span>
            </button>
          </li>
        ))}
      </ol>
    </div>
  );
}
