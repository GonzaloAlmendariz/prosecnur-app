/**
 * El panel de la derecha del armado, con dos vistas: la escena elegida (`PanelDeEscena`) y el formato del recorrido
 * (`PanelDelFormato`: estilo, patrón y lo que vale para todas las escenas). Las elige el segmentado de su cabecera; el
 * formato se enlaza con `?panel=formato` y lo abre también el botón del formato en la cabecera del escenario.
 */

import { GlidingRadioGroup } from "../../../../components/GlidingRadioGroup";
import { PANEL_FORMATO_RECORRIDO } from "../../../../lib/navegacion/catalogos/dashboard";
import { usePanelDireccionable } from "../../../../lib/navegacion/paneles";
import { useArmado } from "./armado";
import { PanelDeEscena } from "./PanelDeEscena";
import { PanelDelFormato } from "./PanelDelFormato";
import "../editor/controles/controles.css";

type Vista = "escena" | "recorrido";

export function InspectorDelArmado({ alElegir }: { alElegir: (id: string) => void }) {
  const a = useArmado();
  const formato = usePanelDireccionable(PANEL_FORMATO_RECORRIDO);
  const vista: Vista = formato.abierto ? "recorrido" : "escena";
  const opciones: readonly (readonly [Vista, string])[] = [
    ["escena", `Escena ${a.indice + 1}`],
    ["recorrido", "Recorrido"],
  ];
  return (
    <aside className="tablero-arm-panel" aria-label="Panel del armado" {...(formato.abierto ? formato.props : {})}>
      <div className="tablero-arm-panel-vistas">
        <GlidingRadioGroup
          value={vista}
          options={opciones}
          getOptionValue={(o) => o[0]}
          onValueChange={(v) => (v === "recorrido" ? formato.abrir() : formato.cerrar())}
          className="tablero-seg tablero-arm-panel-seg"
          aria-label="Vista del panel"
        >
          {(o) => <span>{o[1]}</span>}
        </GlidingRadioGroup>
      </div>
      {vista === "recorrido" ? <PanelDelFormato alElegir={alElegir} /> : <PanelDeEscena />}
    </aside>
  );
}
