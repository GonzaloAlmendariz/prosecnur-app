/**
 * Paneles por grupo (tanda 6 del diseño de comparar gráficos; prototipo `dibujo-plano.js`, `radarPaneles` y
 * `mapaPaneles`, capturas `01-hoja-radar`, `01-hoja-mapa`): el mismo gráfico repetido una vez por grupo, en una
 * rejilla pareja (`paneles.ts`), con el mismo eje y la misma escala en todos, y el panel del Total primero, en tenue.
 * Cada panel lleva como título el nombre del grupo y sus casos; un grupo con base pequeña, sus casos en aviso y la
 * muestra de la trama.
 *
 * Solo la rejilla y la cabecera de cada panel: lo que va dentro lo dibuja quien la usa. No calcula ninguna cifra.
 */

import type { CSSProperties, ReactNode } from "react";
import { formatoCasos } from "../../modelo/formato";
import { rejillaDePaneles } from "./paneles";
import "./comparado.css";
import "./paneles.css";

export type PanelDeGrupo = {
  clave: string;
  nombre: string;
  base: number | null;
  /** Base menor que el mínimo del tablero. */
  chica: boolean;
  /** El panel del Total (el gráfico sin comparar). */
  total?: boolean;
  contenido: ReactNode;
};

export type PanelesPorGrupoProps = {
  paneles: readonly PanelDeGrupo[];
  /** Ancho del lugar, en unidades de lámina: decide si cuatro paneles van en una fila. */
  ancho: number;
  /** Columnas fijas (los mapas, con el Total aparte); sin ellas, las de `rejillaDePaneles`. */
  columnas?: number;
  className?: string;
};

export function PanelesPorGrupo({ paneles, ancho, columnas: fijas, className = "" }: PanelesPorGrupoProps) {
  const deLaRejilla = rejillaDePaneles(paneles.length, ancho);
  const columnas = fijas ?? deLaRejilla.columnas;
  const filas = fijas ? Math.ceil(Math.max(1, paneles.length) / fijas) : deLaRejilla.filas;
  return (
    <div
      className={`tb-paneles ${className}`}
      style={{ "--tb-paneles-cols": columnas, "--tb-paneles-filas": filas } as CSSProperties}
      data-paneles={paneles.length}
      data-qa-geometry-group="comparado-paneles"
      data-qa-geometry-contract="equal"
      data-qa-geometry-member=".tb-paneles-panel"
    >
      {paneles.map((p, i) => (
        <section key={p.clave} className={`tb-paneles-panel${p.total ? " is-total" : ""}${i > 0 ? " is-copia" : ""}`} aria-label={p.base !== null ? `${p.nombre}, ${formatoCasos(p.base)}` : p.nombre} data-cmp-panel={p.total ? "total" : p.clave}>
          <header className="tb-paneles-cab">
            <b className="tb-paneles-nombre" title={p.nombre}>
              {p.nombre}
            </b>
            {p.base !== null ? (
              <small className={`tb-paneles-casos${p.chica ? " tb-comparado-chica-casos" : ""}`}>
                {p.chica ? <i className="tb-paneles-trama" aria-hidden="true" /> : null}
                {formatoCasos(p.base)}
              </small>
            ) : null}
          </header>
          <div className="tb-paneles-cuerpo" data-qa-geometry-capacity="owned">
            {p.contenido}
          </div>
        </section>
      ))}
    </div>
  );
}
