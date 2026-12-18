/**
 * Opciones de un filtro o de "Comparar por" en la barra del lector (checklist-tablero-armado-real-2026-11-26, ítem 15).
 *
 * La misma conducta que el selector plegable de capas de Hojas de ruta (`hojasRuta/mapa/lienzo/SelectorPlegable.tsx`):
 * cada opción vive en una celda cuya columna pasa de 0fr a 1fr. Con la barra reducida solo se ve la elegida; al
 * ampliarla se abren las demás desde ella, con el mismo rebote corto del grupo. Aquí no se abre al pasar el puntero:
 * la amplía el botón "Filtros" de la barra (`aria-expanded`) o un clic en la opción elegida.
 *
 * Un grupo de radios: "Todos" (o "Sin comparar") y las opciones. Las flechas recorren las opciones que se pueden
 * elegir. Sin store.
 *
 * Con `varias` (un filtro que admite más de una opción a la vez), el grupo es de botones que se marcan y se sueltan
 * (`aria-pressed`, con su tilde): las flechas mueven el foco sin elegir, y Espacio o Intro marcan. Reducida, con dos o
 * más opciones marcadas, en lugar de ellas se ve su resumen ("Arequipa y Puno"); con una, la opción como siempre.
 */

import { createContext, useContext, useRef, useState, type KeyboardEvent } from "react";
import { Check } from "../../../../vendor/lucide-react";

/** Estado de la barra que contiene el grupo: si está ampliada y cómo ampliarla. Fuera de una barra, siempre ampliado. */
export const BarraAmpliada = createContext<{ ampliada: boolean; ampliar: () => void }>({ ampliada: true, ampliar: () => undefined });

export type OpcionPlegable = {
  /** `""` es la opción de partida ("Todos", "Sin comparar"). */
  valor: string;
  etiqueta: string;
  /** No se puede elegir; la causa va en `title` y para el lector de pantalla. */
  apagada?: boolean;
  causa?: string | null;
  /** Se ve tachada (una categoría bajo el mínimo de casos). */
  tachada?: boolean;
};

export type OpcionesPlegablesProps = {
  idRotulo: string;
  opciones: readonly OpcionPlegable[];
  elegida: string;
  alElegir: (valor: string) => void;
  /** Descripción del grupo (la causa de un control apagado). */
  describe?: string;
  /**
   * Varias opciones a la vez: las marcadas (vacío es la de partida) y su resumen para la barra reducida. `alElegir`
   * recibe la opción pulsada ("" es "Todos") y quien monta decide si la suma o la suelta.
   */
  varias?: { marcadas: readonly string[]; resumen: string };
};

export function OpcionesPlegables(props: OpcionesPlegablesProps) {
  return props.varias ? <OpcionesVarias {...props} varias={props.varias} /> : <OpcionesDeUna {...props} />;
}

function OpcionesDeUna({ idRotulo, opciones, elegida, alElegir, describe }: OpcionesPlegablesProps) {
  const { ampliada, ampliar } = useContext(BarraAmpliada);
  const grupo = useRef<HTMLDivElement>(null);
  const actual = Math.max(0, opciones.findIndex((o) => o.valor === elegida));
  const enfocar = (i: number) => grupo.current?.querySelectorAll<HTMLButtonElement>("button")[i]?.focus();
  const mover = (e: KeyboardEvent<HTMLButtonElement>) => {
    const paso = e.key === "ArrowRight" || e.key === "ArrowDown" ? 1 : e.key === "ArrowLeft" || e.key === "ArrowUp" ? -1 : 0;
    if (!paso) return;
    e.preventDefault();
    for (let k = 1; k < opciones.length; k += 1) {
      const i = (actual + paso * k + opciones.length * k) % opciones.length;
      if (opciones[i].apagada) continue;
      if (!ampliada) ampliar();
      alElegir(opciones[i].valor);
      enfocar(i);
      return;
    }
  };
  return (
    <div className="tb-opciones" role="radiogroup" aria-labelledby={idRotulo} aria-describedby={describe} ref={grupo}>
      {opciones.map((o, i) => {
        const marcada = i === actual;
        return (
          <span key={o.valor || "todos"} className="tb-op-celda" data-activa={marcada || undefined}>
            <button
              type="button"
              className={`tb-opcion${marcada ? " is-activo" : ""}${o.tachada ? " no-elegible" : ""}`}
              role="radio"
              aria-checked={marcada}
              tabIndex={marcada ? 0 : -1}
              disabled={o.apagada}
              title={o.causa ?? undefined}
              onClick={() => {
                // Reducida, la opción elegida es la única a la vista: un clic amplía la barra para elegir otra.
                if (!ampliada && marcada) {
                  ampliar();
                  return;
                }
                // Otra vez sobre la elegida, vuelve a la de partida (como una ficha que se suelta).
                alElegir(marcada && o.valor ? "" : o.valor);
              }}
              onKeyDown={mover}
            >
              <span>
                {o.etiqueta}
                {o.causa && o.apagada ? <span className="tb-solo-lector">{`, ${o.causa}`}</span> : null}
              </span>
            </button>
          </span>
        );
      })}
    </div>
  );
}

/** El grupo de un filtro que admite varias opciones a la vez (ver la cabecera). */
function OpcionesVarias({ idRotulo, opciones, alElegir, describe, varias }: OpcionesPlegablesProps & { varias: NonNullable<OpcionesPlegablesProps["varias"]> }) {
  const { ampliada, ampliar } = useContext(BarraAmpliada);
  const grupo = useRef<HTMLDivElement>(null);
  const { marcadas, resumen } = varias;
  const conResumen = marcadas.length > 1;
  const marcada = (o: OpcionPlegable) => (o.valor ? marcadas.includes(o.valor) : marcadas.length === 0);
  // Foco itinerante: una sola parada de Tab en el grupo, en la primera marcada; las flechas lo mueven sin elegir.
  const primera = Math.max(0, opciones.findIndex(marcada));
  const [foco, setFoco] = useState<number | null>(null);
  const enFoco = foco ?? primera;
  const botones = () => [...(grupo.current?.querySelectorAll<HTMLButtonElement>("button[data-opcion]") ?? [])];
  const mover = (e: KeyboardEvent<HTMLButtonElement>, i: number) => {
    const paso = e.key === "ArrowRight" || e.key === "ArrowDown" ? 1 : e.key === "ArrowLeft" || e.key === "ArrowUp" ? -1 : 0;
    if (!paso) return;
    e.preventDefault();
    if (!ampliada) ampliar();
    for (let k = 1; k < opciones.length; k += 1) {
      const j = (i + paso * k + opciones.length * k) % opciones.length;
      if (opciones[j].apagada) continue;
      setFoco(j);
      // Ampliar la barra abre las celdas en el mismo cuadro: el foco va cuando el botón ya se ve.
      window.requestAnimationFrame(() => botones()[j]?.focus());
      return;
    }
  };
  return (
    <div className="tb-opciones" role="group" aria-labelledby={idRotulo} aria-describedby={describe} ref={grupo} data-varias="">
      {conResumen ? (
        <span className="tb-op-celda tb-op-resumen" data-activa={!ampliada || undefined}>
          <button type="button" className="tb-opcion is-activo" tabIndex={ampliada ? -1 : 0} aria-expanded={false} onClick={ampliar} title={resumen}>
            <span>
              {resumen}
              <span className="tb-op-cuenta" aria-hidden="true">
                {marcadas.length}
              </span>
              <span className="tb-solo-lector">{`, ${marcadas.length} opciones elegidas. Ampliar los filtros`}</span>
            </span>
          </button>
        </span>
      ) : null}
      {opciones.map((o, i) => {
        const si = marcada(o);
        // Reducida, se ve la opción elegida sola; con varias, el resumen las reemplaza.
        const activa = si && !conResumen;
        return (
          <span key={o.valor || "todos"} className="tb-op-celda" data-activa={activa || undefined} data-marcada={si || undefined}>
            <button
              type="button"
              data-opcion=""
              className={`tb-opcion${si ? " is-activo" : ""}${o.tachada ? " no-elegible" : ""}${o.valor ? " con-tilde" : ""}`}
              aria-pressed={si}
              tabIndex={(ampliada || activa) && i === enFoco ? 0 : -1}
              disabled={o.apagada}
              title={o.causa ?? undefined}
              onFocus={() => setFoco(i)}
              onClick={() => {
                if (!ampliada && activa) {
                  ampliar();
                  return;
                }
                alElegir(o.valor);
              }}
              onKeyDown={(e) => mover(e, i)}
            >
              <span>
                {o.valor ? (
                  <span className="tb-op-tilde" aria-hidden="true">
                    <Check size={12} strokeWidth={2.75} />
                  </span>
                ) : null}
                {o.etiqueta}
                {o.causa && o.apagada ? <span className="tb-solo-lector">{`, ${o.causa}`}</span> : null}
              </span>
            </button>
          </span>
        );
      })}
    </div>
  );
}
