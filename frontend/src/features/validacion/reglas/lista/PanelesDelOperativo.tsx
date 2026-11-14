/**
 * Los dos paneles de la familia "Del operativo" (D-F7b), direccionables:
 *
 *   - `panel=operativo`: el periodo de campo y las respuestas casi iguales.
 *   - `panel=roles`: cómo se identifica un caso y el criterio de caso válido,
 *     hasta que pasen a Carga › Variables (D11).
 *
 * Los dos editan la misma configuración del operativo, que se guarda al
 * reconstruir el plan ("Aplicar"): lo editado sin aplicar vive en el store por base y
 * bloquea "Auditar" con su causa (revisión de V2, B1). Son los componentes de
 * antes (`InstrumentoOperationalControls`, `RolesDeclarados`), en su panel.
 */
import { KeyRound, Settings2 } from "../../../../vendor/lucide-react";
import { Sideover } from "../../../../components/Sideover";
import { PulsoButton } from "../../../../components/PulsoButton";
import InstrumentoOperationalControls from "../../components/InstrumentoOperationalControls";
import RolesDeclarados from "../../components/RolesDeclarados";
import type { Instrumento } from "../../instrumento/useInstrumento";
import { PANEL_OPERATIVO_VALIDACION, PANEL_ROLES_VALIDACION } from "../../panelesValidacion";

function PieDelOperativo({ inst, onReleer }: { inst: Instrumento; onReleer: () => void }) {
  const bloqueado = !!inst.busy || !!inst.jobId;
  return (
    <>
      <span className="pulso-rl-pie-nota">
        {inst.operationalDirty ? "Hay cambios sin aplicar." : "Sin cambios por aplicar."}
      </span>
      <PulsoButton
        variant="primary"
        disabled={bloqueado || !inst.operationalDirty || !inst.operationalValid}
        onClick={onReleer}
      >
        Aplicar
      </PulsoButton>
    </>
  );
}

export function PanelesDelOperativo({ inst, onReleer }: { inst: Instrumento; onReleer: () => void }) {
  const { baseNombre, estado, operationalConfig, setOperationalConfig, busy, jobId, error } = inst;
  const bloqueado = !!busy || !!jobId;
  // Hasta que llega el estado del plan, la configuración es la de por defecto (V-07).
  const configuracion = estado ? "lista" : error ? "error" : "leyendo";
  return (
    <>
      <Sideover
        panel={PANEL_OPERATIVO_VALIDACION}
        title="Controles del operativo"
        icon={<Settings2 size={16} />}
        closeLabel="Cerrar los controles del operativo"
        footer={<PieDelOperativo inst={inst} onReleer={onReleer} />}
      >
        <InstrumentoOperationalControls
          baseNombre={baseNombre}
          value={operationalConfig}
          configuracion={configuracion}
          upstreamUniverse={estado?.upstream_universe}
          disabled={bloqueado}
          onChange={setOperationalConfig}
        />
      </Sideover>
      <Sideover
        panel={PANEL_ROLES_VALIDACION}
        title="Cómo se identifica un caso"
        icon={<KeyRound size={16} />}
        closeLabel="Cerrar cómo se identifica un caso"
        footer={<PieDelOperativo inst={inst} onReleer={onReleer} />}
      >
        <RolesDeclarados
          baseNombre={baseNombre}
          value={operationalConfig}
          configuracion={configuracion}
          disabled={bloqueado}
          onChange={setOperationalConfig}
        />
      </Sideover>
    </>
  );
}
