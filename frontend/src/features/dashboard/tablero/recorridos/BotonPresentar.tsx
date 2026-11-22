/**
 * "Presentar" en la barra del módulo cuando la sección es Recorridos (prototipo aprobado,
 * captura `22-v16-rec-editor`): abre `?panel=presentar`, que presenta el recorrido abierto
 * desde la lámina elegida. Sin un recorrido con láminas, apagado.
 */

import { useLocation, useNavigate } from "react-router-dom";

import { PulsoButton } from "../../../../components/PulsoButton";
import { PANEL_PRESENTAR_RECORRIDO, PESTANA_RECORRIDO_NUEVO } from "../../../../lib/navegacion/catalogos/dashboard";
import { searchConPanel } from "../../../../lib/navegacion/paneles";
import { useSeccion } from "../../../../lib/navegacion/useDireccion";
import { Play } from "../../../../vendor/lucide-react";
import { recorridoElegido } from "../estado/useRecorridosStore";
import { useTableroStore } from "../estado/useTableroStore";

export function BotonPresentar() {
  const documento = useTableroStore((s) => s.documento);
  const { pestana } = useSeccion("dashboard");
  const { pathname, search } = useLocation();
  const navigate = useNavigate();
  const recorrido = documento && pestana !== PESTANA_RECORRIDO_NUEVO ? recorridoElegido(documento, pestana).recorrido : null;
  const puede = Boolean(recorrido && recorrido.pasos.length);
  return (
    <PulsoButton
      variant="primary"
      size="sm"
      className="tablero-barra-presentar"
      disabled={!puede}
      onClick={() => navigate(`${pathname}${searchConPanel(search, PANEL_PRESENTAR_RECORRIDO)}`, { replace: true })}
    >
      <Play size={15} aria-hidden="true" />
      Presentar
    </PulsoButton>
  );
}
