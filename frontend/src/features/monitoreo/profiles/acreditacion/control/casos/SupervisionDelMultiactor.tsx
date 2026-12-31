import { useEffect, useMemo, useState } from "react";
import { ClipboardCheck } from "../../../../../../vendor/lucide-react";
import type { MonitoreoAcreditacionReports, MonitoreoState } from "../../../../../../api/client";
import { apiSupervisionCortesDeMaterial, type CorteDeMaterial } from "../../../../../../api/monitoreoTelefonico";
import { GlidingRadioGroup } from "../../../../../../components/GlidingRadioGroup";
import { EstadoVacio } from "../../../../../../components/EstadoVacio";
import { useFoco } from "../../../../../../lib/navegacion/useFoco";
import { Supervision } from "../../../telefonico/control/Supervision";
import { esDelPublico, publicosTelefonicos } from "../../../telefonico/control/supervisionPorPublico";
import { corteDelFoco } from "../../../telefonico/control/corteDelFoco";
import "./supervisionDelMultiactor.css";

/**
 * Control › Supervisión del multiactor (decisión de Gonzalo, 2026-12-11): el
 * mismo flujo de rondas del telefónico, por público. Cada ronda sale de las
 * efectivas de un público con canal telefónico y queda atada a la campaña
 * telefónica de ese público en Material, si la hay; sin Material, sus
 * resultados se leen de la hoja de supervisión conectada. El público elegido
 * va en el `foco` de la dirección. Si el foco nombra un corte de Material
 * (`corte:<campaña>:<id>`, desde "Elegir los casos en Monitoreo"), se elige el
 * público de esa campaña y "Nueva ronda" abre con el corte.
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
  const corte = useMemo(() => corteDelFoco(foco), [foco]);
  const [cortes, setCortes] = useState<CorteDeMaterial[] | null>(null);
  useEffect(() => {
    if (!corte) return undefined;
    const control = new AbortController();
    Promise.resolve()
      .then(() => apiSupervisionCortesDeMaterial({ signal: control.signal }))
      .then((lista) => { if (!control.signal.aborted) setCortes(Array.isArray(lista) ? lista : []); })
      .catch(() => { if (!control.signal.aborted) setCortes([]); });
    return () => control.abort();
  }, [corte]);
  const delCorte = corte && cortes ? cortes.find((k) => k.id === corte.id && k.campana === corte.campana) ?? null : null;
  const publicoDelCorte = delCorte
    ? publicos.find((publico) => esDelPublico(delCorte.publico, publico.id) || esDelPublico(delCorte.publico, publico.actor)) ?? null
    : null;
  const elegido = publicoDelCorte ?? publicos.find((publico) => publico.id === foco || publico.actor === foco) ?? publicos[0] ?? null;

  if (corte && cortes === null) {
    return <p className="mon-sup-pendiente" role="status">Leyendo el corte de Material</p>;
  }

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
        publicoId={elegido.id}
        corteInicial={publicoDelCorte ? corte : null}
      />
    </div>
  );
}
