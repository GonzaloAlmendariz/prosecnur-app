import type { ReactNode } from "react";

import { GlidingTabList } from "../../../../components/GlidingTabList";
import type { Pagina, Tablero } from "../modelo/tipos";

export type EditorDisenoProps = {
  tablero: Tablero;
  pagina: Pagina;
  /** La dirección pedía una página que ya no existe y se abrió la primera. */
  retirada: boolean;
  onPagina: (id: string) => void;
  /** La página dibujada: el lienzo en Diseño, la vista del lector en Vista previa. */
  children: ReactNode;
  /** Lo que va sobre la página y debajo de las pestañas (la barra de filtros en Vista previa). */
  sobreLaPagina?: ReactNode;
  /** Lo que va encima de las pestañas (la cabecera del lector en Vista previa). */
  cabecera?: ReactNode;
};

export const ID_PANEL_PAGINA = "tablero-pagina";

/**
 * Diseño: las páginas del tablero como pestañas (ADR 0151 §9, `pestana=<id>`) y la
 * página activa. Con una sola página no hay lista de pestañas, solo su nombre.
 * Sin arrastre todavía: llega en la etapa E2.
 */
export function EditorDiseno({ tablero, pagina, retirada, onPagina, children, sobreLaPagina, cabecera }: EditorDisenoProps) {
  const variasPaginas = tablero.paginas.length > 1;
  return (
    <div className="tablero-diseno">
      {cabecera}
      <div className="tablero-diseno-paginas">
        {variasPaginas ? (
          <GlidingTabList
            className="tablero-diseno-pestanas"
            role="tablist"
            aria-label="Páginas del tablero"
            activeKey={pagina.id}
            onRovingKeyChange={onPagina}
          >
            {tablero.paginas.map((p) => (
              <button
                key={p.id}
                type="button"
                role="tab"
                id={`tablero-pestana-${p.id}`}
                data-gliding-key={p.id}
                aria-selected={p.id === pagina.id}
                aria-controls={ID_PANEL_PAGINA}
                tabIndex={p.id === pagina.id ? 0 : -1}
                className={`tablero-diseno-pestana${p.id === pagina.id ? " is-activa" : ""}`}
                onClick={() => onPagina(p.id)}
              >
                {p.nombre || "Página sin nombre"}
              </button>
            ))}
          </GlidingTabList>
        ) : (
          <h2 className="tablero-diseno-nombre">{pagina.nombre || "Página sin nombre"}</h2>
        )}
      </div>
      {retirada ? (
        <p className="tablero-diseno-aviso" role="status">
          La página del enlace ya no existe en el tablero; se abrió la primera.
        </p>
      ) : null}
      {sobreLaPagina}
      <div
        id={ID_PANEL_PAGINA}
        className="tablero-diseno-lienzo"
        role={variasPaginas ? "tabpanel" : undefined}
        aria-labelledby={variasPaginas ? `tablero-pestana-${pagina.id}` : undefined}
      >
        {children}
      </div>
    </div>
  );
}
