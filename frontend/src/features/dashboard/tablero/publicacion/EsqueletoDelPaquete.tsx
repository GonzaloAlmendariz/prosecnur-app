/**
 * Publicación > Paquete mientras el motor calcula el resumen previo (prueba con el estudio real, D9: unos 18 s): la
 * misma hoja de dos columnas con sus secciones nombradas ("Contenido", "Efecto en el estudio", "Destino" y "Filtros
 * del lector") y las cifras y filas en gris, con las piezas del kit. Al llegar el resumen la hoja no salta: el hueco ya
 * tenía su forma. Anuncia la espera una sola vez, como región de estado.
 */

import { Skeleton } from "../../../../components/Skeleton";
import { Filter, Gauge, Globe2, Package } from "../../../../vendor/lucide-react";
import { ColumnasDeHoja, Hoja, SeccionDeHoja } from "../editor/controles/Hoja";
import "./publicacion.css";

export const ESPERA_DEL_PAQUETE = "Calculando lo que tendría el tablero publicado";

function Filas({ n }: { n: number }) {
  return (
    <ul className="tablero-paquete-esq-filas" aria-hidden="true">
      {Array.from({ length: n }, (_, i) => (
        <li key={i}>
          <Skeleton forma="texto" ancho={`${46 - i * 6}%`} />
          <Skeleton forma="texto" ancho="14%" />
        </li>
      ))}
    </ul>
  );
}

function Tarjetas({ n }: { n: number }) {
  return (
    <div className="tablero-paquete-esq-cifras" aria-hidden="true" style={{ gridTemplateColumns: `repeat(${n}, minmax(0, 1fr))` }}>
      {Array.from({ length: n }, (_, i) => (
        <Skeleton key={i} forma="kpi" />
      ))}
    </div>
  );
}

export function EsqueletoDelPaquete() {
  return (
    <Hoja className="tablero-publicacion-paquete tablero-paquete-esq" role="status" aria-busy="true" aria-label={ESPERA_DEL_PAQUETE}>
      <ColumnasDeHoja proporcion="ancha">
        <div className="tablero-hoja-col">
          <SeccionDeHoja titulo="Contenido" icono={Package}>
            <Tarjetas n={4} />
            <Filas n={3} />
          </SeccionDeHoja>
          <SeccionDeHoja titulo="Efecto en el estudio" icono={Gauge}>
            <Tarjetas n={3} />
          </SeccionDeHoja>
        </div>
        <div className="tablero-hoja-col">
          <SeccionDeHoja titulo="Destino" icono={Globe2}>
            <Filas n={3} />
          </SeccionDeHoja>
          <SeccionDeHoja titulo="Filtros del lector" icono={Filter}>
            <Filas n={2} />
          </SeccionDeHoja>
        </div>
      </ColumnasDeHoja>
    </Hoja>
  );
}
