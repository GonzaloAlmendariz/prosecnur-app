import type { ReactNode } from "react";

import { useSeleccionStore } from "../estado/useSeleccionStore";
import type { CargaDeBloque } from "../modelo/contratoVista";
import type { FuenteDelTablero, Pagina, Tablero } from "../modelo/tipos";
import Biblioteca from "./biblioteca/Biblioteca";
import Inspector from "./inspector/Inspector";
import { Lienzo } from "./Lienzo";
import { ID_PANEL_PAGINA, idDePestana, PestanasDePagina } from "./PestanasDePagina";

export { ID_PANEL_PAGINA };

/**
 * Lo que reciben la biblioteca y el inspector (carril B) en sus zonas de Diseño. La selección y el documento
 * vivo los leen de `useSeleccionStore` y `useTableroStore`.
 */
export type ZonaDelEditorProps = {
  tablero: Tablero;
  pagina: Pagina;
  fuente: FuenteDelTablero | null;
};

export type EditorDisenoProps = {
  tablero: Tablero;
  pagina: Pagina;
  fuente: FuenteDelTablero | null;
  /** La dirección pedía una página que ya no existe y se abrió la primera. */
  retirada: boolean;
  onPagina: (id: string) => void;
  /** Cargas de los bloques de la página (resultados de R). */
  cargas: Readonly<Record<string, CargaDeBloque>>;
  movimientoReducido: boolean;
  /** Vista previa: la página como la ve el lector (`children`), sin lienzo ni zonas de edición. */
  vistaPrevia: boolean;
  /** La página dibujada para el lector, en Vista previa. */
  children?: ReactNode;
  /** Lo que va sobre la página y debajo de las pestañas (la barra de filtros en Vista previa). */
  sobreLaPagina?: ReactNode;
  /** Lo que va encima de las pestañas (la cabecera del lector en Vista previa). */
  cabecera?: ReactNode;
};

/**
 * Diseño: las páginas como pestañas (ADR 0151 §9) y, debajo, las zonas de trabajo del
 * prototipo aprobado: la biblioteca a la izquierda (se abre desde la barra), el lienzo
 * al centro y el inspector a la derecha. En Vista previa queda la página del lector.
 */
export function EditorDiseno(props: EditorDisenoProps) {
  const { tablero, pagina, fuente, retirada, onPagina, vistaPrevia } = props;
  const bibliotecaAbierta = useSeleccionStore((s) => s.bibliotecaAbierta);
  const variasPaginas = tablero.paginas.length > 1;
  const panel = {
    id: ID_PANEL_PAGINA,
    role: variasPaginas ? "tabpanel" : undefined,
    "aria-labelledby": variasPaginas ? idDePestana(pagina.id) : undefined,
  } as const;

  return (
    <div className="tablero-diseno" data-vista={vistaPrevia ? "previa" : "edicion"}>
      {props.cabecera}
      <PestanasDePagina tablero={tablero} pagina={pagina} fuente={fuente} editable={!vistaPrevia} onPagina={onPagina} />
      {retirada ? (
        <p className="tablero-diseno-aviso" role="status">
          La página del enlace ya no existe en el tablero; se abrió la primera.
        </p>
      ) : null}
      {props.sobreLaPagina}
      {vistaPrevia ? (
        <div {...panel} className="tablero-diseno-lienzo">
          {props.children}
        </div>
      ) : (
        <div className="tablero-zonas" data-biblioteca={bibliotecaAbierta ? "abierta" : "cerrada"}>
          {bibliotecaAbierta ? (
            <aside className="tablero-zona tablero-zona-biblioteca" aria-label="Biblioteca">
              <Biblioteca tablero={tablero} pagina={pagina} fuente={fuente} />
            </aside>
          ) : null}
          <div {...panel} className="tablero-zona tablero-zona-lienzo">
            <Lienzo tablero={tablero} pagina={pagina} cargas={props.cargas} movimientoReducido={props.movimientoReducido} />
          </div>
          <aside className="tablero-zona tablero-zona-inspector" aria-label="Inspector">
            <Inspector tablero={tablero} pagina={pagina} fuente={fuente} cargas={props.cargas} />
          </aside>
        </div>
      )}
    </div>
  );
}
