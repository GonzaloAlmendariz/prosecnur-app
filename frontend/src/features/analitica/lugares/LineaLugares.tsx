// Pie de Analítica › Datos: cuántas preguntas son lugares del estudio y el enlace al panel donde se marcan
// (`?panel=lugares`). Sin preguntas de lugar lo dice, porque sin ellas no hay mapas.

import { useEffect, useState } from "react";
import { apiTerritorioDelEstudio, type TerritorioDelEstudio } from "../../../api/territorio";
import { EstadoChip } from "../../../components/EstadoChip";
import { usePanelDireccionable } from "../../../lib/navegacion/paneles";
import { PANEL_LUGARES } from "../panelesAnalitica";
import { textoLineaLugares } from "./textoLineaLugares";

export function LineaLugares() {
  const panel = usePanelDireccionable(PANEL_LUGARES);
  const [t, setT] = useState<TerritorioDelEstudio | null>(null);
  useEffect(() => {
    if (panel.abierto) return;
    let vivo = true;
    apiTerritorioDelEstudio().then((x) => { if (vivo) setT(x); }).catch(() => { if (vivo) setT(null); });
    return () => { vivo = false; };
  }, [panel.abierto]);
  if (!t) return null;
  const linea = textoLineaLugares(t);
  return (
    <div className="pulso-universo" role="status" aria-label="Lugares del estudio">
      <EstadoChip label={linea.texto} tone={linea.aviso ? "warn" : "neutral"} />
      <button type="button" className="pulso-universo-cambiar" onClick={panel.abrir}>{linea.accion}</button>
    </div>
  );
}
