/**
 * Escenario de la vista de armado (prototipo aprobado, `armar.js` y `escenario.js` con `editable`): la escena
 * elegida dibujada con el escenario real (`escenas/Escenario`) a 16:9, tan grande como cabe en su zona, con la capa
 * de edición encima. Al pasar de una escena a otra viaja como al presentar. Al pie, su número y "Explorar el
 * tablero".
 *
 * Mide si el titular cabe: el escenario baja su letra por escalones y, si ni el menor cabe, marca la escena
 * (`is-titular-largo`); el panel lo avisa.
 */

import { useCallback, useEffect, useRef, type RefObject } from "react";

import { PulsoButton } from "../../../../components/PulsoButton";
import { MousePointer2 } from "../../../../vendor/lucide-react";
import { Escenario } from "../escenas/Escenario";
import { useRecorridosStore } from "../estado/useRecorridosStore";
import { useArmado } from "./armado";
import { CapaDeEdicion } from "./CapaDeEdicion";
import { useContextoDeRecorridos } from "./contextoDeRecorridos";

export type EscenarioDeArmadoProps = {
  alExplorar: () => void;
};

/** Avisa al store si el titular de la escena dibujada no cabe ni con el escalón menor. */
function useTitularLargo(marco: RefObject<HTMLDivElement | null>, paso: string) {
  useEffect(() => {
    const el = marco.current;
    if (!el) return undefined;
    const mirar = () => {
      const largo = el.querySelector(".tb-esc-capa:not(.is-saliendo) .tb-esc.is-titular-largo") !== null;
      useRecorridosStore.getState().marcarTitularLargo(paso, largo);
    };
    mirar();
    if (typeof MutationObserver === "undefined") return undefined;
    const mo = new MutationObserver(mirar);
    mo.observe(el, { subtree: true, attributes: true, attributeFilter: ["class"], childList: true });
    return () => mo.disconnect();
  }, [marco, paso]);
}

export function EscenarioDeArmado({ alExplorar }: EscenarioDeArmadoProps) {
  const a = useArmado();
  const c = useContextoDeRecorridos();
  const marco = useRef<HTMLDivElement | null>(null);
  const alListo = useCallback((listo: boolean) => useRecorridosStore.getState().ponerCalculando(!listo), []);
  useTitularLargo(marco, a.paso.id);
  return (
    <section className="tablero-arm-escenario" aria-label={`Escena ${a.indice + 1} en edición`}>
      <div className="tablero-arm-escenario-caja" data-qa-geometry-group="tablero/armado-escenario" data-qa-geometry-contract="intrinsic" data-qa-geometry-capacity="owned">
        <div ref={marco} className="tablero-arm-escenario-marco">
          <Escenario fuente={a.fuenteDelEscenario} escenas={a.escenas} indice={a.indice} movimientoReducido={c.movimientoReducido} alListo={alListo} />
          <CapaDeEdicion marco={marco} />
        </div>
      </div>
      <div className="tablero-arm-escenario-pie">
        <span>{`Escena ${a.indice + 1} de ${a.recorrido.pasos.length}`}</span>
        <span className="tablero-rec-escenario-acciones">
          <PulsoButton variant="ghost" size="sm" onClick={alExplorar}>
            <MousePointer2 size={14} aria-hidden="true" />
            Explorar el tablero
          </PulsoButton>
        </span>
      </div>
    </section>
  );
}
