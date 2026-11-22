/**
 * Páginas del tablero publicado como pestañas (plan de construcción, E8; prototipo aprobado,
 * `22-v18-lec-hab-final`). Son pestañas reales: cada una controla el panel de la página
 * (`ID_PANEL_DEL_VISOR`) y se recorren con las flechas, Inicio y Fin. Con una sola página no hay
 * lista de pestañas: el nombre de la página basta.
 *
 * No usa `GlidingTabList` del kit: el visor no importa `src/components` (ADR 0151 §11). La pestaña
 * activa se marca con su propio subrayado.
 */

import { useRef, type KeyboardEvent } from "react";
import type { Pagina } from "../features/dashboard/tablero/modelo/tipos";

export const ID_PANEL_DEL_VISOR = "visor-pagina";

export const idDePestana = (pagina: string) => `visor-pestana-${pagina}`;

/** Índice de la pestaña a la que lleva una tecla, o `null` si la tecla no mueve. */
export function destinoDeTecla(tecla: string, actual: number, total: number): number | null {
  if (total < 1) return null;
  if (tecla === "ArrowRight") return (actual + 1) % total;
  if (tecla === "ArrowLeft") return (actual - 1 + total) % total;
  if (tecla === "Home") return 0;
  if (tecla === "End") return total - 1;
  return null;
}

export function PestanasDelVisor({ paginas, activa, alElegir }: { paginas: readonly Pagina[]; activa: string; alElegir: (id: string) => void }) {
  const lista = useRef<HTMLDivElement>(null);
  if (paginas.length < 2) return null;
  const actual = Math.max(0, paginas.findIndex((p) => p.id === activa));
  const alTeclear = (e: KeyboardEvent<HTMLDivElement>) => {
    const destino = destinoDeTecla(e.key, actual, paginas.length);
    if (destino === null) return;
    e.preventDefault();
    const id = paginas[destino].id;
    alElegir(id);
    lista.current?.querySelector<HTMLButtonElement>(`#${CSS.escape(idDePestana(id))}`)?.focus();
  };
  return (
    <div
      ref={lista}
      className="visor-pestanas"
      role="tablist"
      aria-label="Páginas del tablero"
      onKeyDown={alTeclear}
      data-gliding-opt-out="Pestañas de página del tablero publicado: el visor es un programa aparte que no importa el kit de la app (ADR 0151 §11) y marca la activa con su propio subrayado."
    >
      {paginas.map((p) => {
        const esActiva = p.id === activa;
        return (
          <button
            key={p.id}
            type="button"
            role="tab"
            id={idDePestana(p.id)}
            aria-selected={esActiva}
            aria-controls={ID_PANEL_DEL_VISOR}
            tabIndex={esActiva ? 0 : -1}
            className={`visor-pestana${esActiva ? " is-activa" : ""}`}
            onClick={() => alElegir(p.id)}
            data-gliding-opt-out="Pestaña de página del tablero publicado; ver su lista."
          >
            {p.nombre || "Página sin nombre"}
          </button>
        );
      })}
    </div>
  );
}
