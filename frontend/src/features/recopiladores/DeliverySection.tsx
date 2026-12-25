import { useCallback, useEffect, useMemo, useRef, useState } from "react";

import {
  apiRecopiladoresHandoff,
  normalizeHandoffReceipt,
  type CollectionArtifactReceipt,
  type CollectionStatePayload,
} from "../../api/recopiladores";
import { Panel } from "../../components/Panel";
import { AbrirEnModulo } from "../../components/AbrirEnModulo";
import { PulsoButton } from "../../components/PulsoButton";
import { serializarDireccion } from "../../lib/navegacion/direccion";
import { Archive, Download, FileCheck2, FileWarning, Loader2, Send } from "../../vendor/lucide-react";
import { handoffReadiness, type HandoffReadiness } from "./handoffModel";
import { juzgarMaterialesDelPlan } from "./materialesDelPlanVigente";
import { providerLabel } from "./providerRules";
import { VacioSinPlanCard } from "./VacioSinPlanCard";
import { vacioSinPlan } from "./vacioSinPlan";
import { ConstruirTablasEnSheets } from "./ConstruirTablasEnSheets";
import { SheetsDelEstudio } from "./aulas/SheetsDelEstudio";
import "./styles/delivery.css";
import { EstadoVacio } from "../../components/EstadoVacio";
import { ReciboPendiente } from "./TraspasoTablero";
import { TraspasoAMonitoreo } from "./campanas/TraspasoAMonitoreo";
import { filasDelTraspasoAulas, type LecturaDeTablas } from "./campanas/filasDelTraspaso";
import { apiMonitoreoAulasTablasConstruidas } from "../../api/monitoreoAulasTablas";
import { enumerar } from "../../lib/enumerar";
import { GenerarEnFila } from "./entregas/GenerarEnFila";
import { formatoDelNombre } from "../../components/entregables/archivoDesdeRespuesta";
import { fechaConHora } from "../../lib/formatoFecha";
import { huellaCorta } from "./origen";
import { DetalleTecnico } from "./DetalleTecnico";

type Props = {
  payload: CollectionStatePayload | null;
  latestArtifact: CollectionArtifactReceipt | null;
  onState: (payload: CollectionStatePayload) => void;
  /** Navega a una dirección de la app (la acción del vacío sin plan). */
  onIr?: (to: string) => void;
  /** Abre Accesos en la campaña abierta (lo que falta cuando la entrega está bloqueada). */
  onIrAAccesos?: () => void;
};

/** Donde se regenera un material cuyo archivo ya no está en la sesión. */
const A_PAQUETES = serializarDireccion({ modulo: "material-campo", modo: "aulas", seccion: "salida", pestana: "paquetes" });

/** Donde sigue el trabajo: Monitoreo trae la entrega desde Insumos › Fuentes y desde ahí hace el seguimiento. */
const A_MONITOREO_FUENTES = serializarDireccion({ modulo: "monitoreo", seccion: "insumos", pestana: "fuentes" });

/** La marca de la plataforma donde se responde; "manual" o un proveedor sin nombre de marca no lo son. */
function plataformaDeRespuestas(provider: string | null | undefined): string {
  return provider === "kobo" || provider === "surveymonkey" ? providerLabel(provider) : "la plataforma";
}

function paginas(n: number): string {
  return n === 1 ? "1 página" : `${n.toLocaleString("es-PE")} páginas`;
}

function shortFingerprint(value: string | null | undefined) {
  if (!value) return "—";
  return value.length > 24 ? `${value.slice(0, 18)}…${value.slice(-8)}` : value;
}

/**
 * Qué falta para que exista el recibo, dicho en el vacío que lo espera.
 *
 * Sin traspaso no hay Fecha, Revisión, Plan ni Accesos que mostrar: pintar
 * «Recibo firmado» con cuatro «—» afirmaba una entrega que no ocurrió (H25).
 */
export function faltaParaElRecibo(readiness: HandoffReadiness): string {
  if (readiness.ready && !readiness.delivered) {
    return 'Los accesos están listos: el recibo aparece aquí al pulsar "Entregar a Monitoreo".';
  }
  return `${readiness.reason} El recibo aparece aquí cuando se entreguen.`;
}

export function DeliverySection({ payload, latestArtifact, onState, onIr, onIrAAccesos }: Props) {
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const deployment = payload?.state.deployment ?? null;
  const readiness = handoffReadiness(deployment);
  // Mismo filtro que el normalizador: un `{}` (el NULL de R) no es recibo.
  const receipt = normalizeHandoffReceipt(payload?.handoff) ?? normalizeHandoffReceipt(readiness.receipt);
  const artifacts = useMemo(() => {
    const stored = payload?.state.artifact_receipts ?? [];
    if (!latestArtifact) return stored;
    return [latestArtifact, ...stored.filter((item) => item.receipt_id !== latestArtifact.receipt_id)];
  }, [latestArtifact, payload?.state.artifact_receipts]);

  // Cada recibo guarda de qué plan salió; el plan vigente tiene su huella. Sin
  // compararlos, un material impreso con los cursos-horario del sorteo anterior
  // se ve igual que uno bueno.
  const juzgados = useMemo(
    () => juzgarMaterialesDelPlan(artifacts, payload?.state.plan?.input_fingerprint),
    [artifacts, payload?.state.plan?.input_fingerprint],
  );
  const desfasados = juzgados.filter((x) => x.desfasado).length;
  const plan = payload?.state.plan ?? null;
  // La fila "Tablas del Sheets" dice lo que Monitoreo comprueba en el Sheets del estudio (ADR 0125). Se lee
  // una sola vez aquí y la misma lectura llega a las dos tarjetas de construir; cuando una escribe, pide
  // volver a comprobar y el traspaso cambia con ella. Mientras llega es "Leyendo"; si falla, "Sin dato".
  const [tablas, setTablas] = useState<LecturaDeTablas>(null);
  const vivo = useRef(true);
  const comprobarTablas = useCallback(() => {
    apiMonitoreoAulasTablasConstruidas()
      .then((t) => { if (vivo.current) setTablas(t); })
      .catch(() => { if (vivo.current) setTablas("error"); });
  }, []);
  useEffect(() => {
    vivo.current = true;
    comprobarTablas();
    return () => { vivo.current = false; };
  }, [comprobarTablas]);
  const tablasLeidas = tablas === "error" ? null : tablas;

  const handoff = async () => {
    if (!payload || !readiness.ready || !readiness.fingerprint) return;
    setBusy(true);
    setError("");
    try {
      onState(await apiRecopiladoresHandoff(payload.state_revision, readiness.fingerprint));
    } catch (cause) {
      // El sufijo con el código del error es del motor: al pie del traspaso va sólo el mensaje.
      setError(cause instanceof Error ? cause.message.replace(/ · E_[A-Z_]+$/, "") : "No se pudo completar la entrega.");
    } finally {
      setBusy(false);
    }
  };

  // Sin plan, sin accesos, sin recibo y sin materiales no hay nada que
  // entregar ni que mostrar: el vacío lo dice y lleva a Unidades. Con
  // cualquiera de ellos se pinta la mesa, porque hay algo que leer.
  if (!payload?.state.plan && !deployment && !receipt && !artifacts.length) {
    return <VacioSinPlanCard vacio={vacioSinPlan("entrega")} icono={<Send size={18} />} onIr={onIr} />;
  }

  return (
    <div className="rec-delivery">
    {/* Revamp v5: lo que bloquea la entrega va arriba, con su acción, y no al pie del recibo. */}
    {desfasados ? (
      <div className="rec-delivery-bloqueo" role="status">
        <span>
          <strong>{desfasados} {desfasados === 1 ? "material salió" : "materiales salieron"} de un plan anterior</strong>
          {" "}Vuelve a generarlos antes de llevarlos a campo.
        </span>
        {onIr ? <PulsoButton variant="secondary" size="sm" onClick={() => onIr(A_PAQUETES)}>Regenerar en Paquetes</PulsoButton> : null}
      </div>
    ) : null}
    <TraspasoAMonitoreo
      modo="aulas"
      filas={filasDelTraspasoAulas({ plan, deployment, receipt, tablas })}
      propio={<>Las respuestas de <span>{plataformaDeRespuestas(deployment?.target.provider)}</span>, que traen el código del aula.</>}
      accion={(
        <PulsoButton variant="primary" size="sm" onClick={() => { void handoff(); }} disabled={!readiness.ready || readiness.delivered || busy}>
          {busy ? <Loader2 size={15} className="pulso-spin" /> : <Send size={15} />}
          {readiness.delivered ? "Entregado" : "Entregar a Monitoreo"}
        </PulsoButton>
      )}
      // Revisión con ojo de usuario (2 nov 2026): "Falta preparar los accesos" no llevaba a ningún lado.
      accionDeFila={(fila) => (fila.accion === "ir-a-accesos" && onIrAAccesos
        ? <PulsoButton variant="secondary" size="sm" onClick={onIrAAccesos}>Ir a Accesos</PulsoButton>
        : null)}
      pie={error ? <p className="rec-inline-error" role="alert">{error}</p> : null}
    />
    <div className="rec-delivery-layout">
      {/* La columna de lo que hace Material con lo entregado: armar las tablas del Sheets (R13). */}
      <div className="rec-delivery-columna" data-qa-geometry-group="material-campo/aulas/entrega/sheets" data-qa-geometry-contract="intrinsic">
      <SheetsDelEstudio />
      <ConstruirTablasEnSheets entregado={Boolean(receipt)} enElSheetsLeido={tablasLeidas} onComprobar={comprobarTablas} />
      <ConstruirTablasEnSheets entregado={Boolean(receipt)} tabla="distribucion" enElSheetsLeido={tablasLeidas} onComprobar={comprobarTablas} />
      </div>

      <Panel
        className="rec-receipt-card"
        data-qa-geometry-capacity="owned"
        eyebrow="Recibo estable"
        title={<><FileCheck2 size={18} aria-hidden /> Recibo de lo entregado</>}
      >
        {receipt ? (
          <article className="rec-receipt">
            {/* La fecha legible y las huellas cortas, como en Origen › Cadena de entrega: la huella entera va en el title. */}
            <strong>Entrega registrada</strong>
            <dl>
              <div><dt>Fecha</dt><dd title={receipt.handed_off_at}>{fechaConHora(receipt.handed_off_at) || receipt.handed_off_at}</dd></div>
              <div><dt>Revisión</dt><dd>{receipt.state_revision}</dd></div>
            </dl>
            <DetalleTecnico datos={[
              { rotulo: "Huella del plan", valor: huellaCorta(receipt.plan_fingerprint), completo: receipt.plan_fingerprint },
              { rotulo: "Huella de los accesos", valor: huellaCorta(receipt.deployment_fingerprint), completo: receipt.deployment_fingerprint },
            ]} />
            {/* El traspaso enlaza al que recibe: Material entrega y no hace seguimiento. */}
            <p className="rec-receipt-siguiente">
              Monitoreo la trae en Insumos › Fuentes y la sigue contra las metas de Cálculo de muestra.{" "}
              {onIr ? <AbrirEnModulo modulo="monitoreo" ruta={A_MONITOREO_FUENTES} variant="link" /> : null}
            </p>
          </article>
        ) : (
          <ReciboPendiente motivo={faltaParaElRecibo(readiness)} />
        )}

        <h4 className="rec-tras-materiales-titulo">Material generado</h4>
        <div className="rec-artifact-list" data-qa-geometry-group="material-campo/artefactos" data-qa-geometry-contract="intrinsic">
          {/* El aviso va ARRIBA de la lista: se descarga desde cada fila, así que
              enterarse después de haber bajado el archivo no sirve de nada. */}
          {/* El aviso de desfase vive arriba, junto a su acción (revamp v5); cada fila desfasada lo marca. */}
          {juzgados.map(({ material: artifact, desfasado }) => {
            // El `.pulso` guarda el recibo, no el archivo: al reabrir, el
            // recibo queda como evidencia y su descarga daría 404. Sólo un
            // `false` explícito lo apaga; un payload viejo no lo dice.
            const disponible = artifact.file_available !== false;
            const clases = [desfasado ? "is-desfasado" : "", disponible ? "" : "is-no-disponible"].filter(Boolean).join(" ");
            return (
              <article
                key={artifact.receipt_id}
                className={clases || undefined}
                data-desfasado={desfasado || undefined}
                data-disponible={disponible ? undefined : "false"}
              >
                {disponible ? <FileCheck2 size={17} aria-hidden /> : <FileWarning size={17} aria-hidden />}
                <div>
                  <strong>{artifact.filename}</strong>
                  <span>
                    {enumerar([artifact.media_type, paginas(artifact.page_count), `${artifact.size_bytes.toLocaleString("es-PE")} bytes`])}
                    {desfasado ? <em className="rec-artifact-stale">, de un plan anterior</em> : null}
                  </span>
                  {disponible ? null : (
                    <span className="rec-artifact-no-disponible">
                      No disponible en esta sesión: el archivo no viaja en el proyecto. Se regenera desde Paquetes.
                    </span>
                  )}
                  <code>{shortFingerprint(artifact.sha256)}</code>
                </div>
                {disponible ? (
                  // El archivo ya existe en la sesión: se entrega por el kit (ADR 0133), con su estado en la fila.
                  <GenerarEnFila
                    icono
                    titulo={artifact.filename}
                    formato={formatoDelNombre(artifact.filename)}
                    ariaLabel={`Descargar ${artifact.filename}`}
                    generar={async () => ({ file_id: artifact.file_id, filename: artifact.filename, size: artifact.size_bytes })}
                  >
                    <Download size={15} aria-hidden />
                  </GenerarEnFila>
                ) : onIr ? (
                  <PulsoButton
                    variant="ghost"
                    size="sm"
                    onClick={() => onIr(A_PAQUETES)}
                    aria-label={`Regenerar ${artifact.filename} en Paquetes`}
                  >
                    Ir a Paquetes
                  </PulsoButton>
                ) : null}
              </article>
            );
          })}
          {!artifacts.length ? (
            <EstadoVacio icono={<Archive size={16} aria-hidden />} titulo="Todavía no se ha generado material en esta sesión" />
          ) : null}
        </div>
      </Panel>
    </div>
    </div>
  );
}
