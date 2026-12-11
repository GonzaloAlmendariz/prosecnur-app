// Revisión de la campaña telefónica (ADR 0161): lo que debe estar listo antes de repartir los casos, cada
// punto con su enlace a la pestaña de Preparación que lo resuelve.

import { Link } from "react-router-dom";

import type { ConfigTelefonica } from "../../../api/materialTelefonica";
import { CargaDeBloque } from "../../../components/CargaDeBloque";
import { Panel } from "../../../components/Panel";
import { AlertTriangle, CheckCircle2, ListChecks } from "../../../vendor/lucide-react";
import type { Etapa } from "../campanas/etapas";
import { comprobacionesTelefonicas } from "./modeloComprobaciones";

type Props = {
  config: ConfigTelefonica | null;
  hrefDe: (seccion: Etapa, pestana: string) => string;
};

export function ComprobacionesTelefonicas({ config, hrefDe }: Props) {
  if (!config) {
    return (
      <Panel data-qa-geometry-member title={<><ListChecks size={16} aria-hidden /> Antes de repartir los casos</>}>
        <CargaDeBloque label="Leyendo la campaña" />
      </Panel>
    );
  }
  const filas = comprobacionesTelefonicas(config);
  const faltan = filas.filter((f) => !f.ok).length;
  return (
    <Panel
      data-qa-geometry-member
      className="rec-tel-revision"
      title={<><ListChecks size={16} aria-hidden /> Antes de repartir los casos</>}
    >
      <p className="rec-terr-nota">
        {faltan === 0
          ? "La campaña tiene lo necesario para asignar los casos a los operadores."
          : `${faltan === 1 ? "Falta 1 punto" : `Faltan ${faltan} puntos`} antes de asignar los casos.`}
      </p>
      <ul className="rec-tel-comprobaciones" aria-label="Comprobaciones de la campaña">
        {filas.map((f) => (
          <li key={f.id} className={`rec-tel-comprobacion${f.ok ? " is-ok" : " is-falta"}`}>
            <span className="rec-tel-comprobacion-icono" aria-hidden>
              {f.ok ? <CheckCircle2 size={16} /> : <AlertTriangle size={16} />}
            </span>
            <span className="rec-tel-comprobacion-texto">
              <strong>{f.rotulo}</strong>
              <span>{f.detalle}</span>
            </span>
            <Link className="rec-tel-comprobacion-enlace" to={hrefDe(f.seccion, f.pestana)}>
              {f.ok ? "Ver" : "Resolver"}
            </Link>
          </li>
        ))}
      </ul>
    </Panel>
  );
}
