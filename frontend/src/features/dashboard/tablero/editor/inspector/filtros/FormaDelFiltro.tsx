/**
 * Cómo ve el lector un filtro del tablero (prototipo aprobado, `lado/05`): Fichas, Segmentado o Desplegable, cada una
 * con su dibujo. Es un grupo de opciones del kit (`GlidingRadioGroup`): una sola elegida, flechas para recorrerlas.
 * Sin forma declarada vale la de partida de la barra del visor (`formaDe`), según cuántas categorías tiene.
 */

import { GlidingRadioGroup } from "../../../../../../components/GlidingRadioGroup";
import { FORMAS_DE_CORTE, type FormaDeCorte, type VariableDeFuente } from "../../../modelo/tipos";
import { formaDe } from "../../../vista/BarraFiltros";
import { NOMBRE_DE_FORMA } from "./modeloFiltros";

/** La forma con que el lector ve el filtro: la declarada o la de partida de la barra del visor. */
export function formaDelFiltro(formas: Readonly<Record<string, FormaDeCorte>>, variable: string, v: Pick<VariableDeFuente, "categorias"> | undefined): FormaDeCorte {
  const categorias = (v?.categorias ?? []).map((c) => ({ codigo: c.codigo, etiqueta: c.etiqueta ?? c.codigo }));
  return formaDe({ variable, rotulo: variable, forma: formas[variable], categorias });
}

/** Dibujo de cada forma en 48 por 20: los trazos toman el color de la hoja (`currentColor` y la clase de la marca). */
function DibujoDeForma({ forma }: { forma: FormaDeCorte }) {
  return (
    <svg className="tablero-forma-dibujo" viewBox="0 0 48 20" width="48" height="20" aria-hidden="true">
      {forma === "fichas" ? (
        <>
          <rect x="1" y="5" width="13" height="10" rx="5" className="tablero-forma-traza" />
          <rect x="17.5" y="5" width="13" height="10" rx="5" className="tablero-forma-marca" />
          <rect x="34" y="5" width="13" height="10" rx="5" className="tablero-forma-traza" />
        </>
      ) : forma === "segmentado" ? (
        <>
          <rect x="1" y="4" width="46" height="12" rx="3" className="tablero-forma-traza" />
          <rect x="17" y="5.5" width="14" height="9" rx="2" className="tablero-forma-marca" />
        </>
      ) : (
        <>
          <rect x="1" y="4" width="46" height="12" rx="3" className="tablero-forma-traza" />
          <rect x="5" y="9" width="22" height="2" rx="1" className="tablero-forma-linea" />
          <path d="M37 8.5 L40 11.5 L43 8.5" className="tablero-forma-flecha" />
        </>
      )}
    </svg>
  );
}

export type FormaDelFiltroProps = {
  valor: FormaDeCorte;
  /** Nombre del filtro, para el nombre accesible del grupo. */
  nombre: string;
  alCambiar: (forma: FormaDeCorte) => void;
};

export function FormaDelFiltro({ valor, nombre, alCambiar }: FormaDelFiltroProps) {
  return (
    <GlidingRadioGroup
      value={valor}
      options={FORMAS_DE_CORTE}
      getOptionValue={(f) => f}
      onValueChange={alCambiar}
      className="tablero-seg tablero-formas"
      aria-label={`Forma de ${nombre}`}
    >
      {(f) => (
        <span className="tablero-forma">
          <DibujoDeForma forma={f} />
          <span>{NOMBRE_DE_FORMA[f]}</span>
        </span>
      )}
    </GlidingRadioGroup>
  );
}
