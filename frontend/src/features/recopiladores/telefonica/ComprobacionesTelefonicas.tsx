// Revisión de la campaña telefónica (ADR 0161): lo que debe estar listo antes de salir a campo, cada
// punto con su enlace a la pestaña que lo resuelve.

import { useState } from "react";
import { Link } from "react-router-dom";

import type { CasoRevisado } from "../../../api/materialTelefonicaCasos";
import type { ConfigTelefonica } from "../../../api/materialTelefonica";
import { CargaDeBloque } from "../../../components/CargaDeBloque";
import { Dialog } from "../../../components/Dialog";
import { Panel } from "../../../components/Panel";
import { PulsoButton } from "../../../components/PulsoButton";
import { PulsoTable, type PulsoTableColumna } from "../../../components/PulsoTable";
import { formatoConteo } from "../../../lib/formatoNumero";
import { AlertTriangle, CheckCircle2, ListChecks, Phone } from "../../../vendor/lucide-react";
import type { Etapa } from "../campanas/etapas";
import type { Comprobacion } from "./modeloComprobaciones";
import type { RevisionDeLaCampana } from "./useRevisionDeLaCampana";

type Props = {
  config: ConfigTelefonica | null;
  /** La revisión de la campaña, que también da la marca de la barra. */
  lectura: RevisionDeLaCampana;
  hrefDe: (seccion: Etapa, pestana: string) => string;
};

const COLUMNAS: PulsoTableColumna<CasoRevisado>[] = [
  { id: "caso", encabezado: "Caso", ancho: 130, celda: (c) => c.caso, valor: (c) => c.caso },
  { id: "nombre", encabezado: "Nombre", ancho: 240, celda: (c) => c.nombre || "Sin nombre", valor: (c) => c.nombre },
  { id: "telefonos", encabezado: "Teléfonos", ancho: 230, celda: (c) => c.telefonos.join(", ") || "Ninguno", valor: (c) => c.telefonos.join(", ") },
  { id: "responsable", encabezado: "Operador", ancho: 170, celda: (c) => c.responsable || "Sin asignar", valor: (c) => c.responsable },
];

export function ComprobacionesTelefonicas({ config, lectura, hrefDe }: Props) {
  const { revision, fase, puntos: filas, faltan, completa, reintentar } = lectura;
  // Con la base ya entregada, la revisión es de una campaña en marcha.
  const enCampo = Boolean(revision?.sinEntregar);
  const [abierta, setAbierta] = useState<Comprobacion | null>(null);
  if (!config) {
    return (
      <Panel data-qa-geometry-member title={<><ListChecks size={16} aria-hidden /> Antes de salir a campo</>}>
        <CargaDeBloque label="Leyendo la campaña" />
      </Panel>
    );
  }
  return (
    <Panel
      data-qa-geometry-member
      className="rec-tel-revision"
      title={<><ListChecks size={16} aria-hidden /> {enCampo ? "Puntos por revisar" : "Antes de salir a campo"}</>}
    >
      <p className="rec-terr-nota">
        {faltan === 0 && !completa
          ? fase === "error" ? "Falta revisar los casos." : "Revisando la campaña"
          : faltan === 0
          ? enCampo ? "La campaña no tiene puntos pendientes." : "La campaña tiene lo necesario para salir a campo."
          : `${faltan === 1 ? "Falta 1 punto" : `Faltan ${faltan} puntos`} ${enCampo ? "por resolver" : "antes de salir a campo"}.`}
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
            <span className="rec-tel-comprobacion-acciones">
              {f.casos?.length ? <PulsoButton variant="secondary" size="sm" onClick={() => setAbierta(f)}>Ver casos</PulsoButton> : null}
              <Link className="rec-tel-comprobacion-enlace" to={hrefDe(f.seccion, f.pestana)}>
                {f.ok ? "Ver" : "Resolver"}
              </Link>
            </span>
          </li>
        ))}
        {fase !== "lista" ? (
          <li className="rec-tel-comprobacion" aria-busy={fase === "leyendo"}>
            <span className="rec-tel-comprobacion-icono" aria-hidden><Phone size={16} /></span>
            <span className="rec-tel-comprobacion-texto">
              <strong>Teléfonos y respuestas de los casos</strong>
              <span role="status">{fase === "leyendo" ? "Revisando los casos" : "No se pudieron revisar los casos"}</span>
            </span>
            {fase === "error" ? <PulsoButton variant="secondary" size="sm" onClick={reintentar}>Reintentar</PulsoButton> : null}
          </li>
        ) : null}
      </ul>
      <Dialog open={abierta !== null} onOpenChange={(v) => { if (!v) setAbierta(null); }} size="lg" title={abierta?.rotulo ?? ""} subtitle={abierta?.detalle ?? ""}>
        {abierta?.casos ? (
          <>
            <PulsoTable columnas={COLUMNAS} filas={[...abierta.casos]} idDeFila={(c) => c.caso} ariaLabel={abierta.rotulo} densidad="compacta" />
            {abierta.casos.length >= 500 ? <p className="rec-terr-nota">{`Primeros ${formatoConteo(abierta.casos.length)} casos.`}</p> : null}
          </>
        ) : null}
      </Dialog>
    </Panel>
  );
}
