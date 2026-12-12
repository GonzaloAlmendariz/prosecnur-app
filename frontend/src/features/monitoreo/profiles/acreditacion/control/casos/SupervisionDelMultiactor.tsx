import { useMemo } from "react";
import { ClipboardCheck } from "../../../../../../vendor/lucide-react";
import type { MonitoreoAcreditacionReports, MonitoreoState } from "../../../../../../api/client";
import { GlidingRadioGroup } from "../../../../../../components/GlidingRadioGroup";
import { EstadoVacio } from "../../../../../../components/EstadoVacio";
import { useFoco } from "../../../../../../lib/navegacion/useFoco";
import { Supervision } from "../../../telefonico/control/Supervision";
import { publicosTelefonicos } from "../../../telefonico/control/supervisionPorPublico";
import "./supervisionDelMultiactor.css";

/**
 * Control › Supervisión del multiactor (decisión de Gonzalo, 2026-12-11): el
 * mismo flujo de rondas del telefónico, por público. Cada ronda sale de las
 * efectivas de un público con canal telefónico y queda atada a la campaña
 * telefónica de ese público en Material, si la hay; sin Material, sus
 * resultados se leen de la hoja de supervisión conectada. El público elegido
 * va en el `foco` de la dirección.
 */
export function SupervisionDelMultiactor({
  reports,
  state,
  onStateChange,
  onIrAFuentes,
}: {
  reports: MonitoreoAcreditacionReports;
  state?: MonitoreoState | null;
  onStateChange?: (state: MonitoreoState) => void;
  onIrAFuentes?: () => void;
}) {
  const publicos = useMemo(() => publicosTelefonicos(state), [state]);
  const [foco, setFoco] = useFoco();
  const elegido = publicos.find((publico) => publico.id === foco || publico.actor === foco) ?? publicos[0] ?? null;

  if (!elegido) {
    return (
      <section className="mon-ctl-panel is-vacio" aria-label="Supervisión" data-qa-geometry-capacity="owned">
        <EstadoVacio
          tamano="normal"
          icono={<ClipboardCheck size={22} />}
          titulo="Sin públicos telefónicos"
          descripcion="La supervisión sale de las efectivas de los públicos con canal telefónico. Los canales de cada público se declaran en Material de campo."
        />
      </section>
    );
  }

  return (
    <div className="mon-acr-sup">
      {publicos.length > 1 ? (
        <div className="mon-acr-sup-publicos">
          <span id="mon-acr-sup-publico">Público</span>
          <GlidingRadioGroup
            value={elegido.id}
            options={publicos}
            getOptionValue={(publico) => publico.id}
            onValueChange={(id) => setFoco(id)}
            className="pulso-segmentado is-compacto"
            aria-labelledby="mon-acr-sup-publico"
          >
            {(publico) => publico.actor}
          </GlidingRadioGroup>
        </div>
      ) : null}
      {/* Una vista por público: la ronda elegida y lo que devolvió la API no pasan de un público a otro. */}
      <Supervision
        key={elegido.id}
        reports={reports}
        state={state}
        onStateChange={onStateChange}
        onIrAFuentes={onIrAFuentes}
        publico={elegido.actor}
      />
    </div>
  );
}
