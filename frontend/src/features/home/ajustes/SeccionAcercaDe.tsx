import { IsotipoTrenza } from "../../../app/marca/IsotipoTrenza";
import { Panel } from "../../../components/Panel";
import { PulsoButton } from "../../../components/PulsoButton";
import type { ReleaseNote } from "../releaseNotes";
import { fechaLarga } from "./SeccionNovedades";

/** Ajustes, Acerca de: qué versión está instalada y quién hizo Prosecnur. */
export function SeccionAcercaDe({ pulsoName, ultima, onVerNovedades }: { pulsoName: string; ultima: ReleaseNote | undefined; onVerNovedades: () => void }) {
  return (
    <div className="ajustes-seccion">
      <Panel className="ajustes-grupo" aria-labelledby="ajustes-version-instalada" title={<span id="ajustes-version-instalada">Versión instalada</span>}>
        <div className="ajustes-acerca-version">
          <IsotipoTrenza size={44} className="ajustes-acerca-isotipo" />
          <div>
            <strong>Prosecnur {ultima?.version ?? ""}</strong>
            {ultima ? <span>Publicada el {fechaLarga(ultima.date)}</span> : null}
          </div>
          <PulsoButton variant="secondary" size="sm" onClick={onVerNovedades} nav>
            Ver novedades
          </PulsoButton>
        </div>
      </Panel>
      <Panel className="ajustes-grupo" aria-labelledby="ajustes-creditos" title={<span id="ajustes-creditos">Créditos</span>}>
        <div className="ajustes-acerca-texto">
          <p>
            Prosecnur fue construido para el {pulsoName}, como herramienta de trabajo para estudios con cuestionarios:
            formularios, material de campo, monitoreo, procesamiento de bases, muestreo y reportes.
          </p>
          <p>
            Nació para ordenar las tareas repetitivas de la investigación aplicada: revisar instrumentos, normalizar
            datos, documentar decisiones y convertir el análisis en entregables claros.
          </p>
          <p>Gonzalo Almendáriz lo diseña y desarrolla en diálogo con las necesidades del equipo.</p>
        </div>
      </Panel>
    </div>
  );
}
