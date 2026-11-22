import type { ReactNode } from "react";
import { formatoConteoDe } from "../../../../lib/formatoNumero";
import { Users } from "../../../../vendor/lucide-react";
import type { FiltroActivo } from "../modelo/contratoVista";
import type { FuenteDelTablero, Tablero } from "../modelo/tipos";
import { BarraFiltros, type FiltroDeLaBarra } from "../vista/BarraFiltros";
import { baseDeLaFuente, baseDelFiltro, fuenteDeBase, rotuloPropioDelFiltro } from "../modelo/bases";

export type VistaPreviaProps = {
  tablero: Tablero;
  fuente: FuenteDelTablero | null;
  filtro: FiltroActivo;
  onFiltro: (filtro: FiltroActivo) => void;
  /** La ficha de lo fijado con un clic (`FichaDelResaltado`), junto a la barra. */
  resaltado?: ReactNode;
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

export type CabeceraDelLectorProps = Pick<VistaPreviaProps, "tablero" | "fuente"> & {
  /**
   * Casos del filtro activo si la página ya los trae (`casosDelFiltro`, en `casosDelLector.ts`). `null` o
   * ausente: sin filtro, o ningún bloque los trae; la cabecera no los calcula.
   */
  casosConFiltro?: number | null;
  /** Vistas, Imagen de la página y Pantalla completa, a la derecha del título. */
  acciones?: ReactNode;
  /** Rótulo de la base de la página, en un estudio con varias: los casos son los de esa base. */
  base?: string | null;
};

/** "1,283 casos en el estudio": el contador no cambia con el filtro y lo dice (QA E1, hallazgo 7). */
export function textoCasosDelEstudio(cuentan: number, base: string | null = null): string {
  // Con varias bases, los casos son los de la base de la página y lo dicen.
  return base ? `${formatoConteoDe(cuentan, "caso")} en la base ${base}` : `${formatoConteoDe(cuentan, "caso")} en el estudio`;
}

/** Una sola línea, sin hueco antes de la coma: "1,283 casos en el estudio, 597 casos con el filtro". */
export function textoDeCasos(cuentan: number, conFiltro: number | null, base: string | null = null): string {
  return conFiltro === null ? textoCasosDelEstudio(cuentan, base) : `${textoCasosDelEstudio(cuentan, base)}, ${textoCasosDelFiltro(conFiltro)}`;
}

/** "640 con el filtro": solo cuando la página trae los casos del filtro. */
export function textoCasosDelFiltro(n: number): string {
  return `${formatoConteoDe(n, "caso")} con el filtro`;
}

/**
 * Lo que ve el lector arriba de la página, como en el prototipo aprobado: el nombre del estudio (si está
 * declarado) y los casos del estudio, rotulados como tales porque no cambian con el filtro; con un filtro
 * activo, los casos del filtro si la página ya los trae. La base de cada cifra la dice su bloque.
 */
export function CabeceraDelLector({ tablero, fuente, casosConFiltro = null, acciones, base = null }: CabeceraDelLectorProps) {
  const titulo = tablero.identidad.titulo.trim();
  return (
    <header className="tablero-lector-cabecera">
      <div className="tablero-lector-cabecera-textos">
        {titulo ? <h2 className="tablero-lector-titulo">{titulo}</h2> : null}
        {fuente ? (
          <span className="tablero-lector-casos">
            <Users size={14} aria-hidden="true" />
            <span>{textoDeCasos(fuente.casos.cuentan, casosConFiltro, base)}</span>
          </span>
        ) : null}
      </div>
      {acciones}
    </header>
  );
}

export function VistaPrevia({ tablero, fuente, filtro, onFiltro, resaltado }: VistaPreviaProps) {
  // Sin la fuente todavía, la barra no tiene los rótulos ni las categorías: mostraría el nombre interno de cada
  // filtro con solo "Todos". Espera a la fuente (la vista no se declara lista mientras tanto).
  if (!fuente && tablero.cortes.variables.length) return <div className="tablero-lector-filtros" aria-busy="true">{resaltado}</div>;
  return (
    <div className="tablero-lector-filtros">
      {tablero.cortes.variables.length ? (
        <BarraFiltros
          filtros={filtrosDeLaBarra(tablero, fuente)}
          activo={filtro}
          cruzarDos={tablero.cortes.cruzar_dos}
          alCambiar={onFiltro}
          minimo={tablero.minimo_casos.suprimir}
          proteccion={tablero.proteccion}
          resaltado={resaltado}
        />
      ) : (
        <>
          {resaltado}
          <p className="tablero-filtros-sin">El tablero no declara filtros.</p>
        </>
      )}
    </div>
  );
}
