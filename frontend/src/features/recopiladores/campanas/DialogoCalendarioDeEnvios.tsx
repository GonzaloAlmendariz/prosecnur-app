// Material de campo › Calendario de envíos (ADR 0161 §2). El cronograma de los correos del estudio y su calendario
// académico son del estudio, no de una campaña: se abren desde la lista de campañas, como un diálogo ancho.
// `?panel=calendario-envios`; la vieja pestaña Entrega › Cronograma de una campaña de correo aterriza aquí.

import { Dialog } from "../../../components/Dialog";
import { PulsoButton } from "../../../components/PulsoButton";
import { usePanelDireccionable } from "../../../lib/navegacion/paneles";
import { CalendarRange } from "../../../vendor/lucide-react";
import { CronogramaDeEnvios } from "../correos/CronogramaDeEnvios";
import { PANEL_CALENDARIO_ENVIOS } from "./panelesCampanas";

export function DialogoCalendarioDeEnvios() {
  const panel = usePanelDireccionable(PANEL_CALENDARIO_ENVIOS);
  return (
    <Dialog
      size="lg"
      open={panel.abierto}
      onOpenChange={(v) => { if (!v) panel.cerrar(); }}
      icon={<CalendarRange size={16} aria-hidden="true" />}
      title="Calendario de envíos"
      subtitle="Los envíos de correo de todas las campañas del estudio, día por día, y el calendario académico."
      footer={<PulsoButton variant="secondary" size="sm" onClick={panel.cerrar}>Listo</PulsoButton>}
      className="rec-calendario-dialogo"
    >
      <div {...panel.props}>
        {panel.abierto ? <CronogramaDeEnvios /> : null}
      </div>
    </Dialog>
  );
}
