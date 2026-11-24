/**
 * Estilo de presentación del recorrido (prototipo aprobado, `recorridos.js`, `estilos`;
 * capturas `22-v14-rec2-editor-estilo`, `22-v16-rec-portada-*`): cada estilo con una
 * miniatura real de la primera lámina del recorrido en ese estilo. Grupo de radio con el segmentado del módulo
 * (`.tablero-seg`).
 */

import { GlidingRadioGroup } from "../../../../components/GlidingRadioGroup";
import { NOMBRES_DE_ESTILO } from "../modelo/maquetas";
import { ESTILOS_RECORRIDO, type EstiloRecorrido, type Recorrido } from "../modelo/tipos";
import { LaminaConCifras } from "./LaminaConCifras";
import "../editor/controles/controles.css";

export function SelectorDeEstilo({ recorrido, alCambiar }: { recorrido: Recorrido; alCambiar: (e: EstiloRecorrido) => void }) {
  const primera = recorrido.pasos[0];
  return (
    <div className="tablero-rec-estilos">
      <span className="tablero-rec-estilos-rot" id={`estilo-${recorrido.id}`}>Estilo</span>
      <GlidingRadioGroup
        value={recorrido.estilo}
        options={ESTILOS_RECORRIDO}
        getOptionValue={(e: EstiloRecorrido) => e}
        onValueChange={alCambiar}
        // El nombre visible se oculta cuando la cabecera no da: el radio conserva su nombre accesible.
        getOptionProps={(e) => ({ "aria-label": NOMBRES_DE_ESTILO[e], title: NOMBRES_DE_ESTILO[e] })}
        className="tablero-seg is-compacto tablero-rec-estilos-grupo"
        aria-labelledby={`estilo-${recorrido.id}`}
      >
        {(e) => (
          <span className="tablero-rec-estilo">
            {primera ? (
              <span className="tablero-rec-estilo-mini" aria-hidden="true">
                <LaminaConCifras recorrido={recorrido} paso={primera} indice={0} modo="mini" estilo={e} />
              </span>
            ) : null}
            <b>{NOMBRES_DE_ESTILO[e]}</b>
          </span>
        )}
      </GlidingRadioGroup>
    </div>
  );
}
