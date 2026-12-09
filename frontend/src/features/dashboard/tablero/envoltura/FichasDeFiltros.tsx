/**
 * Los filtros activos del lector, a la vista bajo los casos de la cabecera: "Turno en que estudia: Noche" con su botón
 * para quitarlo y, con dos, "Quitar filtros". La franja del panel de filtros solo dice cuántos hay (en 72 px un valor
 * largo no cabe); aquí se lee qué se está mirando sin abrir el panel. La dibujan igual la Vista previa de la app y el
 * tablero publicado.
 *
 * Superficie publicada: sin `src/api`, `src/lib` ni `src/components`.
 */

import { X } from "../../../../vendor/lucide-react";
import type { FiltroActivo } from "../modelo/contratoVista";
import { rotulosDeLaBarra, type FiltroDeLaBarra } from "../vista/BarraFiltros";
import { filtrosALaVista, type FiltroALaVista } from "../vista/filtrosALaVista";

/** Las fichas de los filtros activos, con el rótulo corto de cada pregunta (el mismo de la barra) y su opción. */
export function fichasDeFiltros(declarados: readonly FiltroDeLaBarra[], activo: FiltroActivo): FiltroALaVista[] {
  if (!activo.length) return [];
  return filtrosALaVista(declarados, activo, rotulosDeLaBarra(declarados));
}

export type FichasDeFiltrosProps = {
  fichas: readonly FiltroALaVista[];
  /** Quita el filtro de una pregunta. */
  alQuitar: (variable: string) => void;
  /** Quita todos. */
  alQuitarTodos: () => void;
};

export function FichasDeFiltros({ fichas, alQuitar, alQuitarTodos }: FichasDeFiltrosProps) {
  if (!fichas.length) return null;
  return (
    <ul className="tb-env-fichas" aria-label="Filtros activos" data-exportar="no">
      {fichas.map((f) => (
        <li key={f.variable} className="tb-env-ficha">
          <span className="tb-env-ficha-texto">
            <span className="tb-env-ficha-pregunta">{f.rotulo}:</span> <strong>{f.valor}</strong>
          </span>
          <button type="button" className="tb-env-ficha-quitar" aria-label={`Quitar el filtro ${f.rotulo}: ${f.valor}`} title="Quitar el filtro" onClick={() => alQuitar(f.variable)}>
            <X size={12} aria-hidden="true" />
          </button>
        </li>
      ))}
      {fichas.length > 1 ? (
        <li>
          <button type="button" className="tb-env-fichas-todos" onClick={alQuitarTodos}>
            Quitar filtros
          </button>
        </li>
      ) : null}
    </ul>
  );
}
