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
 */

import { createContext, useContext, useRef, type KeyboardEvent } from "react";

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
};

export function OpcionesPlegables({ idRotulo, opciones, elegida, alElegir, describe }: OpcionesPlegablesProps) {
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
