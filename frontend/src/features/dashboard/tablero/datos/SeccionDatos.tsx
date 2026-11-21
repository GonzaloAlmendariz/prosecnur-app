/**
 * Sección Datos del tablero (plan de construcción, etapa E3): qué preguntas entran al
 * tablero y con qué rótulo, qué filtros ve el lector, qué opciones se agrupan y qué
 * se oculta por tener pocos casos. Cada pestaña edita el documento con una operación
 * de `modelo/operaciones.ts` (deshacer y guardado por lotes incluidos).
 *
 * Las pestañas son reales (tablist y tabpanel) y viven en la dirección (`pestana=`).
 */

import { GlidingTabList } from "../../../../components/GlidingTabList";
import { ErrorBlock, LoadingBlock } from "../../../../components/States";
import type { FuenteDelTablero, Tablero } from "../modelo/tipos";
import { PestanaAgrupaciones } from "./PestanaAgrupaciones";
import { PestanaFiltros } from "./PestanaFiltros";
import { PestanaMinimo } from "./PestanaMinimo";
import { PestanaPreguntas } from "./PestanaPreguntas";
import "./datos.css";

export const PESTANAS_DATOS = [
  { id: "preguntas", nombre: "Preguntas" },
  { id: "filtros", nombre: "Filtros" },
  { id: "agrupaciones", nombre: "Agrupaciones" },
  { id: "minimo", nombre: "Mínimo de casos" },
] as const;
export type PestanaDatos = (typeof PESTANAS_DATOS)[number]["id"];

export function pestanaDatos(pedida: string | null | undefined): PestanaDatos {
  return PESTANAS_DATOS.find((p) => p.id === pedida)?.id ?? "preguntas";
}

export type SeccionDatosProps = {
  tablero: Tablero;
  fuente: FuenteDelTablero | null;
  cargandoFuente: boolean;
  errorDeFuente: string | null;
  pestana: PestanaDatos;
  onPestana: (id: PestanaDatos) => void;
};

const ID_PANEL = "tablero-datos-panel";

export function SeccionDatos({ tablero, fuente, cargandoFuente, errorDeFuente, pestana, onPestana }: SeccionDatosProps) {
  let cuerpo;
  if (cargandoFuente) cuerpo = <LoadingBlock label="Leyendo las preguntas del estudio" />;
  else if (!fuente) cuerpo = <ErrorBlock label="No se pudieron leer las preguntas del estudio" causa={errorDeFuente ?? "El estudio no tiene base preparada."} />;
  else if (pestana === "filtros") cuerpo = <PestanaFiltros tablero={tablero} fuente={fuente} />;
  else if (pestana === "agrupaciones") cuerpo = <PestanaAgrupaciones tablero={tablero} fuente={fuente} />;
  else if (pestana === "minimo") cuerpo = <PestanaMinimo tablero={tablero} fuente={fuente} />;
  else cuerpo = <PestanaPreguntas tablero={tablero} fuente={fuente} />;
  return (
    <div className="tablero-datos">
      <div className="tablero-paginas tablero-datos-pestanas">
        <GlidingTabList className="tablero-pestanas" role="tablist" aria-label="Datos del tablero" activeKey={pestana} onRovingKeyChange={(k) => onPestana(pestanaDatos(k))}>
          {PESTANAS_DATOS.map((p) => (
            <button
              key={p.id}
              type="button"
              role="tab"
              id={`tablero-datos-${p.id}`}
              data-gliding-key={p.id}
              aria-selected={p.id === pestana}
              aria-controls={ID_PANEL}
              tabIndex={p.id === pestana ? 0 : -1}
              className={`tablero-pestana${p.id === pestana ? " is-activa" : ""}`}
              onClick={() => onPestana(p.id)}
            >
              {p.nombre}
            </button>
          ))}
        </GlidingTabList>
      </div>
      <div id={ID_PANEL} role="tabpanel" aria-labelledby={`tablero-datos-${pestana}`} className="tablero-datos-cuerpo">
        {cuerpo}
      </div>
    </div>
  );
}
