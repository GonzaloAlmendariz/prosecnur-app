import { useMemo } from "react";

import type { MonitoreoAcreditacionReports } from "../../../../../api/client";
import { CalidadDeDuracion } from "../../../core/calidadDuracion/CalidadDeDuracion";
import { construirCalidadDuracion } from "../../../core/calidadDuracion/calidadDuracionModelo";
import { bloquesDeLaHojaTelefonica } from "../../../core/calidadDuracion/bloquesDeDuracion";
import { MarcarParaSupervisar } from "./MarcarParaSupervisar";
import { useMarcadosDeSupervision } from "./marcadosDeSupervision";

/**
 * Control › Calidad del telefónico (checklist-calidad-duracion-2026-11-19): las efectivas de la plataforma que duran
 * menos del umbral del estudio, por operador y caso por caso, la distribución y las apartadas por formulario abierto.
 */
export function Calidad({ reports }: { reports: MonitoreoAcreditacionReports | null | undefined }) {
  const modelo = useMemo(() => construirCalidadDuracion(bloquesDeLaHojaTelefonica(reports)), [reports]);
  // Una entrevista corta es la sospecha clásica: desde su ficha se marca para la ronda de supervisión siguiente.
  useMarcadosDeSupervision();
  return (
    <div className="mon-cdur" data-qa-geometry-group="telefonico-calidad" data-qa-geometry-contract="intrinsic">
      <CalidadDeDuracion
        modelo={modelo}
        rotuloResponsable="Operador"
        accionDelCaso={(caso) => (caso.caso ? <MarcarParaSupervisar codigo={caso.caso} /> : null)}
      />
    </div>
  );
}
