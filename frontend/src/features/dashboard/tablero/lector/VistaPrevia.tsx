import type { ReactNode } from "react";
import { formatoConteoDe } from "../../../../lib/formatoNumero";
import type { FiltroActivo } from "../modelo/contratoVista";
import type { FuenteDelTablero, Tablero } from "../modelo/tipos";
import { BarraFiltros, type FiltroDeLaBarra } from "../vista/BarraFiltros";
import { baseDeLaFuente, baseDelFiltro, fuenteDeBase, rotuloPropioDelFiltro } from "../modelo/bases";
import { enLaBase } from "./publicado/nombreDeLaBase";

export type VistaPreviaProps = {
  tablero: Tablero;
  fuente: FuenteDelTablero | null;
  filtro: FiltroActivo;
  onFiltro: (filtro: FiltroActivo) => void;
  /** La ficha de lo fijado con un clic (`FichaDelResaltado`), junto a la barra. La franja es la de la envoltura. */
  resaltado?: ReactNode;
  /** "Comparar por" del lector, al final de la fila de filtros. */
  comparar?: ReactNode;
};

/**
 * Los filtros que el tablero declara (`cortes.variables`), como los ve el lector:
 * rótulo del documento, forma declarada y categorías de la fuente. Sin el número
 * de casos de cada categoría: el lector publicado no lo ve (ADR 0151 §7, deuda de
 * las categorías chicas) y la Vista previa muestra lo mismo. Cuántos se combinan
 * lo decide `BarraFiltros` con `cruzar_dos`.
 */
export function filtrosDeLaBarra(tablero: Tablero, fuente: FuenteDelTablero | null, activa: string | null = null): FiltroDeLaBarra[] {
  // Cada filtro se busca en la fuente de su base: un mismo nombre es otra pregunta en otra base.
  const predeterminada = activa ?? (fuente ? baseDeLaFuente(fuente) : null);
  return tablero.cortes.variables.map((variable) => {
    const deSuBase = fuenteDeBase(fuente, baseDelFiltro(tablero, variable, predeterminada)) ?? fuente;
    const deFuente = deSuBase?.variables.find((v) => v.variable === variable);
    return {
      variable,
      rotulo: rotuloPropioDelFiltro(tablero, variable, activa) ?? deFuente?.etiqueta ?? variable,
      forma: tablero.cortes.formas[variable],
      // Con la regla de partida toda categoría se puede elegir (sus cifras llevan la nota de base pequeña); en modo
      // estricto, una con menos casos que el mínimo no (sin mostrar su número de casos).
      categorias: (deFuente?.categorias ?? []).map((c) => ({
        codigo: c.codigo,
        etiqueta: c.etiqueta ?? c.codigo,
        elegible: tablero.proteccion === "aviso" || !c.menos_del_minimo,
      })),
    };
  });
}

/** "1,283 casos en el estudio": el contador no cambia con el filtro y lo dice (QA E1, hallazgo 7). */
export function textoCasosDelEstudio(cuentan: number, base: string | null = null): string {
  // Con varias bases, los casos son los de la base de la página y lo dicen.
  return base ? `${formatoConteoDe(cuentan, "caso")} ${enLaBase(base)}` : `${formatoConteoDe(cuentan, "caso")} en el estudio`;
}

/** Una sola línea, sin hueco antes de la coma: "1,283 casos en el estudio, 597 casos con el filtro". */
export function textoDeCasos(cuentan: number, conFiltro: number | null, base: string | null = null): string {
  return conFiltro === null ? textoCasosDelEstudio(cuentan, base) : `${textoCasosDelEstudio(cuentan, base)}, ${textoCasosDelFiltro(conFiltro)}`;
}

/** "640 con el filtro": solo cuando la página trae los casos del filtro. */
export function textoCasosDelFiltro(n: number): string {
  return `${formatoConteoDe(n, "caso")} con el filtro`;
}

export function VistaPrevia({ tablero, fuente, filtro, onFiltro, resaltado, comparar }: VistaPreviaProps) {
  // Sin la fuente todavía, la barra no tiene los rótulos ni las categorías: mostraría el nombre interno de cada
  // filtro con solo "Todos". Espera a la fuente (la vista no se declara lista mientras tanto).
  if (!fuente && tablero.cortes.variables.length) return <div className="tb-env-filtros" aria-busy="true">{resaltado}</div>;
  // Sin filtros declarados no hay barra: el lector no lee una nota de autor.
  if (!tablero.cortes.variables.length) return resaltado ? <div className="tb-env-filtros">{resaltado}</div> : null;
  return (
    <div className="tb-env-filtros">
      <BarraFiltros
        filtros={filtrosDeLaBarra(tablero, fuente)}
        activo={filtro}
        cruzarDos={tablero.cortes.cruzar_dos}
        alCambiar={onFiltro}
        minimo={tablero.minimo_casos.suprimir}
        proteccion={tablero.proteccion}
        resaltado={resaltado}
        comparar={comparar}
      />
    </div>
  );
}
