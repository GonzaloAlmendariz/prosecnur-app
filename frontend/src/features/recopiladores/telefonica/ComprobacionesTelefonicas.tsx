// Revisión de la campaña telefónica (ADR 0161): lo que debe estar listo antes de salir a campo, cada
// punto con su enlace a la pestaña que lo resuelve.

import { useEffect, useState } from "react";
import { Link } from "react-router-dom";

import { apiRevisionTelefonica, type CasoRevisado, type RevisionTelefonica } from "../../../api/materialTelefonicaCasos";
import { apiGuionTelefonico, type GuionTelefonico } from "../../../api/materialTelefonicaGuion";
import type { ConfigTelefonica } from "../../../api/materialTelefonica";
import { CargaDeBloque } from "../../../components/CargaDeBloque";
import { Dialog } from "../../../components/Dialog";
import { Panel } from "../../../components/Panel";
import { PulsoButton } from "../../../components/PulsoButton";
import { PulsoTable, type PulsoTableColumna } from "../../../components/PulsoTable";
import { formatoConteo } from "../../../lib/formatoNumero";
import { AlertTriangle, CheckCircle2, ListChecks, Phone } from "../../../vendor/lucide-react";
import type { Etapa } from "../campanas/etapas";
import { comprobacionDelGuion, comprobacionesDeCasos, comprobacionesTelefonicas, type Comprobacion } from "./modeloComprobaciones";

type Props = {
  config: ConfigTelefonica | null;
  hrefDe: (seccion: Etapa, pestana: string) => string;
  /** Cuántos puntos faltan, cuando ya se leyó todo. */
  onFaltan?: (faltan: number) => void;
};

const COLUMNAS: PulsoTableColumna<CasoRevisado>[] = [
  { id: "caso", encabezado: "Caso", ancho: 130, celda: (c) => c.caso, valor: (c) => c.caso },
  { id: "nombre", encabezado: "Nombre", ancho: 240, celda: (c) => c.nombre || "Sin nombre", valor: (c) => c.nombre },
  { id: "telefonos", encabezado: "Teléfonos", ancho: 230, celda: (c) => c.telefonos.join(", ") || "Ninguno", valor: (c) => c.telefonos.join(", ") },
  { id: "responsable", encabezado: "Operador", ancho: 170, celda: (c) => c.responsable || "Sin asignar", valor: (c) => c.responsable },
];

/** La revisión de los casos, que cruza el libro con la última lectura de Monitoreo: llega después de la configuración. */
function useRevisionDeCasos(config: ConfigTelefonica | null) {
  const [revision, setRevision] = useState<RevisionTelefonica | null>(null);
  const [fase, setFase] = useState<"leyendo" | "lista" | "error">("leyendo");
  const [intento, setIntento] = useState(0);
  const id = config?.campaign_id ?? "";
  const rev = config?.revision ?? 0;
  useEffect(() => {
    if (!id) return undefined;
    const ctl = new AbortController();
    setFase("leyendo");
    apiRevisionTelefonica(id, ctl.signal)
      .then((r) => { setRevision(r); setFase("lista"); })
      .catch(() => { if (!ctl.signal.aborted) setFase("error"); });
    return () => ctl.abort();
  }, [id, rev, intento]);
  return { revision, fase, reintentar: () => setIntento((n) => n + 1) };
}

/** El guion de la campaña; mientras no llega, la revisión no tiene su fila. */
function useGuion(id: string) {
  const [guion, setGuion] = useState<GuionTelefonico | null>(null);
  useEffect(() => {
    if (!id) return undefined;
    let vigente = true;
    apiGuionTelefonico(id).then((g) => { if (vigente) setGuion(g); }).catch(() => undefined);
    return () => { vigente = false; };
  }, [id]);
  return guion;
}

export function ComprobacionesTelefonicas({ config, hrefDe, onFaltan }: Props) {
  const { revision, fase, reintentar } = useRevisionDeCasos(config);
  const guion = useGuion(config?.campaign_id ?? "");
  const filas = config ? [
    ...comprobacionesTelefonicas(config),
    ...(guion ? [comprobacionDelGuion(guion)] : []),
    ...(revision ? comprobacionesDeCasos(revision) : []),
    // Lo que falta va primero; dentro de cada grupo se conserva el orden de la campaña.
  ].sort((a, b) => Number(a.ok) - Number(b.ok)) : [];
  const faltan = filas.filter((f) => !f.ok).length;
  // Con la base ya entregada, la revisión es de una campaña en marcha.
  const enCampo = Boolean(revision?.sinEntregar);
  const completa = Boolean(guion) && fase === "lista";
  useEffect(() => { if (completa) onFaltan?.(faltan); }, [completa, faltan, onFaltan]);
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
