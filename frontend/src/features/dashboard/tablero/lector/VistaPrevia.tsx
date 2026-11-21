import { formatoConteoDe } from "../../../../lib/formatoNumero";
import { Users } from "../../../../vendor/lucide-react";
import type { FiltroActivo } from "../modelo/contratoVista";
import type { FuenteDelTablero, Tablero } from "../modelo/tipos";
import { BarraFiltros, type FiltroDeLaBarra } from "../vista/BarraFiltros";

export type VistaPreviaProps = {
  tablero: Tablero;
  fuente: FuenteDelTablero | null;
  filtro: FiltroActivo;
  onFiltro: (filtro: FiltroActivo) => void;
};

/**
 * Los filtros que el tablero declara (`cortes.variables`), como los ve el lector:
 * rótulo del documento, forma declarada y categorías de la fuente. Sin el número
 * de casos de cada categoría: el lector publicado no lo ve (ADR 0151 §7, deuda de
 * las categorías chicas) y la Vista previa muestra lo mismo. Cuántos se combinan
 * lo decide `BarraFiltros` con `cruzar_dos`.
 */
export function filtrosDeLaBarra(tablero: Tablero, fuente: FuenteDelTablero | null): FiltroDeLaBarra[] {
  return tablero.cortes.variables.map((variable) => {
    const deFuente = fuente?.variables.find((v) => v.variable === variable);
    return {
      variable,
      rotulo: tablero.rotulos[variable] ?? deFuente?.etiqueta ?? variable,
      forma: tablero.cortes.formas[variable],
      categorias: (deFuente?.categorias ?? []).map((c) => ({ codigo: c.codigo, etiqueta: c.etiqueta ?? c.codigo })),
    };
  });
}

/**
 * Lo que ve el lector arriba de la página, como en el prototipo aprobado: el nombre del estudio (si está
 * declarado) y los casos del estudio, que no cambian con el filtro; la base de cada cifra la dice su bloque.
 */
export function CabeceraDelLector({ tablero, fuente }: Pick<VistaPreviaProps, "tablero" | "fuente">) {
  const titulo = tablero.identidad.titulo.trim();
  return (
    <header className="tablero-lector-cabecera">
      {titulo ? <h2 className="tablero-lector-titulo">{titulo}</h2> : null}
      {fuente ? (
        <span className="tablero-lector-casos">
          <Users size={14} aria-hidden="true" />
          {formatoConteoDe(fuente.casos.cuentan, "caso")}
        </span>
      ) : null}
    </header>
  );
}

export function VistaPrevia({ tablero, fuente, filtro, onFiltro }: VistaPreviaProps) {
  return (
    <>
      {tablero.cortes.variables.length ? (
        <BarraFiltros
          filtros={filtrosDeLaBarra(tablero, fuente)}
          activo={filtro}
          cruzarDos={tablero.cortes.cruzar_dos}
          alCambiar={onFiltro}
        />
      ) : (
        <p className="tablero-filtros-sin">El tablero no declara filtros.</p>
      )}
    </>
  );
}
