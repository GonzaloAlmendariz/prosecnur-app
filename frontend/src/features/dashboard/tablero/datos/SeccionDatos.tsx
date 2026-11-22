/**
 * Sección Datos del tablero (plan de construcción, etapa E3): qué preguntas entran al
 * tablero y con qué rótulo, qué filtros ve el lector, qué opciones se agrupan y qué
 * se oculta por tener pocos casos. Cada pestaña edita el documento con una operación
 * de `modelo/operaciones.ts` (deshacer y guardado por lotes incluidos).
 *
 * Las pestañas son reales (tablist y tabpanel) y viven en la dirección (`pestana=`).
 */

import { useEffect } from "react";

import { GlidingTabList } from "../../../../components/GlidingTabList";
import { conModificador, esMac } from "../../../../lib/teclado";
import { escribeTexto } from "../editor/atajos";
import { useTableroStore } from "../estado/useTableroStore";
import { ErrorBlock, LoadingBlock } from "../../../../components/States";
import { TABLERO_PESTANAS_DATOS, type TableroDatosPestanaId } from "../../../../lib/navegacion/catalogos/dashboard";
import type { FuenteDelTablero, Tablero } from "../modelo/tipos";
import { PestanaAgrupaciones } from "./PestanaAgrupaciones";
import { PestanaFiltros } from "./PestanaFiltros";
import { PestanaMinimo } from "./PestanaMinimo";
import { PestanaPreguntas } from "./PestanaPreguntas";
import { PestanaTerritorio } from "./PestanaTerritorio";
import "./datos.css";

/** Las pestañas salen del manifiesto de navegación (`TABLERO_PESTANAS_DATOS`): un solo catálogo. */
export type PestanaDatos = TableroDatosPestanaId;

export function pestanaDatos(pedida: string | null | undefined): PestanaDatos {
  return TABLERO_PESTANAS_DATOS.find((p) => p.id === pedida)?.id ?? "preguntas";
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

/**
 * Cmd o Ctrl Z deshace y Mayús Cmd o Ctrl Z (o Ctrl Y en Windows) rehace mientras Datos está abierta. En un
 * campo de texto el atajo es del campo.
 */
function useDeshacerConTeclado(): void {
  useEffect(() => {
    const alTeclear = (e: KeyboardEvent) => {
      if (e.defaultPrevented || e.isComposing || e.altKey) return;
      const objetivo = e.target instanceof Element ? e.target : null;
      // Un modal abierto encima atiende su propio teclado.
      if (escribeTexto(objetivo) || objetivo?.closest("[aria-modal='true']")) return;
      const mac = esMac();
      if (!conModificador(e, mac)) return;
      const tecla = e.key.toLowerCase();
      const rehacer = (tecla === "z" && e.shiftKey) || (tecla === "y" && !mac);
      if (tecla !== "z" && !rehacer) return;
      e.preventDefault();
      if (rehacer) useTableroStore.getState().rehacer();
      else useTableroStore.getState().deshacer();
    };
    document.addEventListener("keydown", alTeclear);
    return () => document.removeEventListener("keydown", alTeclear);
  }, []);
}

export function SeccionDatos({ tablero, fuente, cargandoFuente, errorDeFuente, pestana, onPestana }: SeccionDatosProps) {
  useDeshacerConTeclado();
  let cuerpo;
  if (cargandoFuente) cuerpo = <LoadingBlock label="Leyendo las preguntas del estudio" />;
  else if (!fuente) cuerpo = <ErrorBlock label="No se pudieron leer las preguntas del estudio" causa={errorDeFuente ?? "El estudio no tiene base preparada."} />;
  else if (pestana === "filtros") cuerpo = <PestanaFiltros tablero={tablero} fuente={fuente} />;
  else if (pestana === "agrupaciones") cuerpo = <PestanaAgrupaciones tablero={tablero} fuente={fuente} onIrAPreguntas={() => onPestana("preguntas")} />;
  else if (pestana === "minimo") cuerpo = <PestanaMinimo tablero={tablero} fuente={fuente} />;
  else if (pestana === "territorio") cuerpo = <PestanaTerritorio tablero={tablero} fuente={fuente} />;
  else cuerpo = <PestanaPreguntas tablero={tablero} fuente={fuente} />;
  return (
    <div className="tablero-datos">
      <div className="tablero-paginas tablero-datos-pestanas">
        <GlidingTabList className="tablero-pestanas" role="tablist" aria-label="Datos del tablero" activeKey={pestana} onRovingKeyChange={(k) => onPestana(pestanaDatos(k))}>
          {TABLERO_PESTANAS_DATOS.map((p) => (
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
              {p.label}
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
