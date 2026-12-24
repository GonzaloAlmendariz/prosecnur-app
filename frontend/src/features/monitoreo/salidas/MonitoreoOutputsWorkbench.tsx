import type { CSSProperties, ReactNode } from "react";
import {
  AlertTriangle,
  Archive,
  CheckCircle2,
  Database,
  ExternalLink,
  FileText,
  Loader2,
  ShieldAlert,
  Table2,
  Upload,
} from "lucide-react";
import type { MonitoreoConfig, MonitoreoLastSheetsPublication } from "../../../api/monitoreo";
import { GlidingTabList } from "../../../components/GlidingTabList";
import { EnsayoPublicacionDialog, ID_CAMPO_DESTINO } from "./EnsayoPublicacionDialog";
import { Switch } from "../../../components/Switch";
import type { MonitoreoCorte } from "../corte/corteContract";
import { MonitoreoOutputsReadiness } from "./MonitoreoOutputsReadiness";
import { ArchivosSueltos } from "../entregas/ArchivosSueltos";
import { EntregaEnBloque } from "../entregas/EntregaEnBloque";
import { archivosDeLaRevisionOperativa } from "./archivosDeSalidas";
import { TarjetaPdfDeAvance } from "./TarjetaPdfDeAvance";
import { TarjetaProcesamiento } from "./TarjetaProcesamiento";
import { TarjetaProduccion } from "./TarjetaProduccion";
import {
  audienceDetail,
  audienceLabel,
  fmt,
  formatBytes,
  monitoreoProcessingHandoffDetail,
  preflightDetail,
  preflightHeading,
  preflightIssues,
  statusLabel,
  type OutputFamily,
} from "./motorDeSalidasModelo";
import { useMotorDeSalidas } from "./estandar/accionesDeSalida/useMotorDeSalidas";
import "./outputsWorkbench.css";

// Lo puro del motor vive en `motorDeSalidasModelo.ts` y el estado en `useMotorDeSalidas`: se reexporta lo que ya
// importaban los tests y la portada estándar.
export {
  PDF_POR_FAMILIA,
  monitoreoEvidencePackHighlights,
  monitoreoOperationalPackageApplyBlocked,
  monitoreoOperationalPackageDetail,
  monitoreoOperationalPackageMessage,
  monitoreoOperationalPackageReviewForPublication,
  monitoreoOperationalPackageReviewSource,
  monitoreoOperationalPackageStatusKind,
  monitoreoProcessingHandoffDetail,
  preflightHasOnlyColdPerformanceWarnings,
  type EvidencePackHighlight,
  type OperationalPackageStatus,
} from "./motorDeSalidasModelo";

export type MonitoreoOutputsWorkbenchProps = {
  family: OutputFamily;
  routeLabel: string;
  defaultTitle?: string;
  config?: Partial<MonitoreoConfig>;
  clientSheets?: MonitoreoLastSheetsPublication | null;
  internalSheets?: MonitoreoLastSheetsPublication | null;
  /**
   * Corte canónico. Reemplaza al par `hasSnapshot`/`nRows`: el conteo crudo del
   * snapshot habilitaba salidas de cliente con cero válidas, que es el hallazgo
   * P1 de la auditoría del 25-07-2026.
   */
  corte: MonitoreoCorte;
  syncedAt?: string;
  includeTargetsSupported?: boolean;
  /**
   * Override puntual de lo que `PDF_POR_FAMILIA` ya declara. Solo para un
   * montaje que necesite recortar más; el default por familia no depende de que
   * el call site recuerde pasarlo.
   */
  pdfSupport?: { client?: boolean; production?: boolean };
  className?: string;
  onPublished?: () => void;
  /**
   * Detalle bajo "Válidas" cuando el modo lee otra cifra. Sólo lo pasa el
   * telefónico ("69 con cuota y 1 sin actor"); los demás modos no cambian.
   */
  notaDeValidas?: string;
  /** El embudo propio del perfil para el bloque de publicación (ver MonitoreoOutputsReadiness). */
  embudo?: ReactNode;
  /**
   * Cabecera como primera tarjeta de una ficha (§2a-bis del estándar de
   * Monitoreo): antetítulo sin píldora, el corte en una sola línea (los granos
   * ya van debajo, en el estado del corte) y "Incluir metas" como interruptor
   * simple. También quita el teñido de las tarjetas: el estado va en el borde
   * lateral y en su chip.
   *
   * Cierre de QA (2026-10-25): es la forma de los tres modos de Monitoreo
   * —telefónico, acreditación y territorial—, pasen o no la prop; el bloque
   * "Listo" teñido de verde, el antetítulo en píldora y el título truncado
   * eran de la forma anterior. Cursos-horario la conserva mientras su hoja
   * (`aulasMonitoreo.css`) no se revise con captura.
   */
  variante?: "ficha";
  /**
   * El rótulo de la pestaña ("AVANCE / Salidas"), para que encabece esta
   * primera tarjeta en vez de flotar sobre ella sin contenedor (§2a-bis; QA
   * final, Territorial › Avance › Salidas). Con rótulo, el antetítulo propio
   * "Salidas del avance" sobra y no se pinta.
   */
  rotulo?: ReactNode;
};

function formatDate(value?: string) {
  if (!value) return "";
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return value;
  return date.toLocaleString("es-PE", {
    day: "2-digit",
    month: "2-digit",
    year: "2-digit",
    hour: "numeric",
    minute: "2-digit",
  });
}

/**
 * La mesa anterior de Salidas: el motor completo en tarjetas. Ningún modo la monta ya en Avance › Salidas (la
 * portada estándar lleva cada acción en el panel de su salida); queda para los montajes de respaldo de las páginas
 * de acreditación, telefónico y cursos-horario. Comparte el motor (`useMotorDeSalidas`) con la portada.
 */
export function MonitoreoOutputsWorkbench(props: MonitoreoOutputsWorkbenchProps) {
  const { className = "", notaDeValidas, embudo, variante, rotulo } = props;
  const ficha = variante === "ficha" || props.family !== "aulas";
  const {
    family, corte, syncedAt, readiness, hasSnapshot, copy, productionCopy, productionDefaultTitle,
    ofreceClientPdf, ofrecePortada, ofreceMetasOpcionales, ofreceProductionPdf, includeTargets, alternarMetas,
    activeAudience, setActiveAudience, internalConfirmed, alternarConfirmacionInterna, pdf, produccion, revision,
    published, statuses, activeTarget, activePublished, activeUrl, activeStatus, activePreflight, activeEvidence,
    activeEvidencePack, activeEvidenceFiles, evidenceNotas, cambiarDestino, showOperationalPackageReview,
    operationalBusy, operationalReview, operationalReviewStatus, operationalPackageUpload, operationalDriftUpload,
    uploadingOperationalPackage, uploadingOperationalDrift, publishing, preflighting, otraOperacion,
    canGeneratePdf, motivoPdfBloqueado, canGenerateProductionPdf, canPreflightSheets, canPublishSheets,
    canGenerateEvidencePack, canUploadOperationalPackage, canUploadOperationalDrift, canReviewOperationalPackage,
    canGenerateProcessingPackage, reviewPreflight, generateEvidencePack, uploadOperationalPackage,
    uploadOperationalDrift, reviewOperationalPackage, generatePdf, generateProductionPdf, generateProcessingPackage,
    ensayo, revisarSheets, abrirRevision, elegirDestino, irALaCausa, aplicarEnsayo, publishRunning, publishProgress, publishButtonLabel,
    estadoDelSheets,
  } = useMotorDeSalidas(props);

  // Antes decía solo "N registros", y ese N era la ingesta cruda: el usuario leía
  // "1.400 registros" y asumía 1.400 casos defendibles. Ahora los tres granos
  // viajan juntos y con nombre.
  //
  // El primero decía "en el snapshot", que es cómo la app guarda lo que trajo la
  // sincronización y no un concepto de investigación por encuestas. Lo que el
  // contrato de honestidad defiende es que el conteo crudo no se confunda con
  // las válidas, y "recibidas" lo distingue igual de bien sin hablar de la
  // implementación.
  // Cada dato del corte en su propio elemento, no unidos por "·" (Gonzalo, 30/10).
  const piezasDelCorte = hasSnapshot
    ? [
        `${fmt(corte.ingesta)} recibidas`,
        corte.procesable != null ? `${fmt(corte.procesable)} procesables` : null,
        `${corte.oficial == null ? "efectivas sin determinar" : `${fmt(corte.oficial)} efectivas`}`,
        syncedAt ? `corte ${formatDate(syncedAt)}` : null,
      ].filter((pieza): pieza is string => Boolean(pieza))
    : [];
  const snapshotHint = hasSnapshot
    ? <span className="mon-outputs-corte-datos">{piezasDelCorte.map((pieza) => <span key={pieza}>{pieza}</span>)}</span>
    : "Sin corte sincronizado";
  const operationalSueltos = archivosDeLaRevisionOperativa(operationalReview);

  return (
    <section
      className={`mon-outputs-workbench${ficha ? " mon-outputs-workbench--ficha" : ""} ${className}`}
      aria-label="Salidas de monitoreo"
    >
      <header className="mon-outputs-workbench__head">
        {ficha && rotulo ? <span className="mon-outputs-workbench__rotulo">{rotulo}</span> : null}
        {ficha ? (
          <div>
            {rotulo ? null : <span className="mon-outputs-workbench__antetitulo">Salidas del avance</span>}
            <strong>{copy.sheetsTitle}</strong>
            <small>{hasSnapshot && syncedAt ? `Corte del ${formatDate(syncedAt)}` : hasSnapshot ? "Corte sin fecha" : "Sin corte sincronizado"}</small>
          </div>
        ) : (
          <div>
            <span><FileText size={15} /> Salidas del avance</span>
            <strong>{copy.sheetsTitle}</strong>
            <small>{snapshotHint}</small>
          </div>
        )}
        {ofreceMetasOpcionales ? (
          // Un booleano que queda puesto es un interruptor, no una casilla
          // (maqueta Meta B, L26).
          <label className="mon-outputs-targets-toggle">
            <Switch
              checked={includeTargets}
              ariaLabel="Incluir metas"
              onToggle={alternarMetas}
              disabled={!hasSnapshot || pdf.enCurso || produccion.enCurso || otraOperacion}
            />
            <span aria-hidden="true">Incluir metas</span>
          </label>
        ) : null}
      </header>

      <MonitoreoOutputsReadiness corte={corte} readiness={readiness} notaDeValidas={notaDeValidas} embudo={embudo} />

      <div className="mon-outputs-grid">
        <div className="mon-outputs-side-stack">
          {ofreceClientPdf ? (
            <TarjetaPdfDeAvance
              textos={copy}
              ofrecePortada={ofrecePortada}
              entrega={pdf}
              habilitado={canGeneratePdf}
              motivo={motivoPdfBloqueado}
              generar={generatePdf}
            />
          ) : null}

          {ofreceProductionPdf ? (
            <TarjetaProduccion
              key={productionDefaultTitle}
              textos={productionCopy}
              tituloSugerido={productionDefaultTitle}
              entrega={produccion}
              hayCorte={hasSnapshot}
              habilitado={canGenerateProductionPdf}
              generar={generateProductionPdf}
            />
          ) : null}

          <article className="mon-outputs-card mon-outputs-card--processing">
            <div className="mon-outputs-card__head">
              <span><Database size={14} /> Base final del corte</span>
              <strong>Procesamiento</strong>
              <small>{hasSnapshot ? snapshotHint : "Esperando corte sincronizado"}</small>
            </div>
            {family === "territorial" ? (
              <TarjetaProcesamiento
                key={family}
                habilitado={canGenerateProcessingPackage}
                detalleDelPaquete={monitoreoProcessingHandoffDetail}
                generar={generateProcessingPackage}
              />
            ) : (
              <p
                className="mon-outputs-processing-hint"
                title="El trabajo de campo validado se trae con su formulario para validar y codificar"
              >
                Se trae desde <strong>Carga</strong>
              </p>
            )}
          </article>
        </div>

        <article className="mon-outputs-card mon-outputs-card--sheets">
          <div className="mon-outputs-card__head" title="Cada audiencia se publica por separado">
            <span>Google Sheets</span>
            <strong>Cliente e interno</strong>
          </div>
          <GlidingTabList
            activeKey={activeAudience}
            mode="tabs"
            className="mon-outputs-audience-tabs"
            role="radiogroup"
            aria-label="Audiencia de salida"
            onRovingKeyChange={(key) => {
              if (key === "client" || key === "internal") setActiveAudience(key);
            }}
          >
            {(["client", "internal"] as const).map((audience) => {
              const ready = Boolean(published[audience]?.spreadsheetId);
              const status = statuses[audience];
              return (
                <button
                  key={audience}
                  type="button"
                  role="radio"
                  data-gliding-key={audience}
                  aria-checked={activeAudience === audience}
                  className={`is-${audience}${activeAudience === audience ? " is-active" : ""}${ready ? " is-ready" : ""}${status.kind === "error" ? " is-error" : ""}`}
                  onClick={() => setActiveAudience(audience)}
                >
                  <span>{audienceLabel(audience)}</span>
                  <strong>{statusLabel(status, ready)}</strong>
                </button>
              );
            })}
          </GlidingTabList>
          <div className={`mon-outputs-sheets-detail is-${activeAudience}`}>
            <div className="mon-outputs-audience-copy">
              <span>{activeAudience === "client" ? <Table2 size={14} /> : <ShieldAlert size={14} />}</span>
              <div>
                <strong>Sheets {audienceLabel(activeAudience).toLowerCase()}</strong>
                <small>{audienceDetail(activeAudience)}</small>
              </div>
            </div>
            {activeAudience === "internal" ? (
              <label className="mon-outputs-confirm">
                <Switch
                  checked={internalConfirmed}
                  ariaLabel="Confirmo que esta salida interna puede incluir datos personales, GPS, IDs y auditoría."
                  onToggle={alternarConfirmacionInterna}
                  disabled={otraOperacion}
                />
                <span aria-hidden="true">Confirmo que esta salida interna puede incluir datos personales, GPS, IDs y auditoría.</span>
              </label>
            ) : null}
            <label className="mon-outputs-field">
              <span>Hoja de cálculo de destino</span>
              <input
                id={ID_CAMPO_DESTINO}
                value={activeTarget}
                onChange={(event) => cambiarDestino(event.target.value)}
                disabled={otraOperacion}
                placeholder="https://docs.google.com/spreadsheets/d/..."
              />
            </label>
            {activePreflight || preflighting === activeAudience ? (
              <div className={`mon-outputs-preflight is-${preflighting === activeAudience ? "checking" : activePreflight?.status ?? "idle"}`}>
                <div className="mon-outputs-preflight__summary">
                  <span>
                    {preflighting === activeAudience ? <Loader2 size={14} className="pulso-spin" /> : activePreflight?.status === "blocked" ? <ShieldAlert size={14} /> : activePreflight?.status === "warnings" ? <AlertTriangle size={14} /> : <CheckCircle2 size={14} />}
                  </span>
                  <div>
                    <strong>{preflighting === activeAudience ? "Validando salida" : preflightHeading(activePreflight)}</strong>
                    <small>{preflighting === activeAudience ? "Revisando contrato de publicación..." : preflightDetail(activePreflight)}</small>
                  </div>
                </div>
                {preflightIssues(activePreflight).length ? (
                  <ul>
                    {preflightIssues(activePreflight).map((issue) => (
                      <li key={`${issue.code}-${issue.message}`}>
                        <strong>{issue.code}</strong>
                        <span>{issue.message}</span>
                      </li>
                    ))}
                  </ul>
                ) : null}
              </div>
            ) : null}
            {showOperationalPackageReview ? (
              <>
                <div className={`mon-outputs-operational-upload${operationalDriftUpload ? " is-ready" : ""}${uploadingOperationalDrift ? " is-uploading" : ""}`}>
                  <div className="mon-outputs-operational-upload__copy">
                    <span>{uploadingOperationalDrift ? <Loader2 size={14} className="pulso-spin" /> : <Upload size={14} />}</span>
                    <div>
                      <strong>Drift / referencia validada</strong>
                      <small>
                        {operationalDriftUpload
                          ? [operationalDriftUpload.filename, formatBytes(operationalDriftUpload.size)].filter(Boolean).join(", ")
                          : "CSV/XLSX requerido para contrastar el paquete."}
                      </small>
                    </div>
                  </div>
                  <label className="mon-outputs-upload-button" aria-disabled={!canUploadOperationalDrift}>
                    <input
                      type="file"
                      accept=".csv,.xlsx,.xls,text/csv,application/vnd.openxmlformats-officedocument.spreadsheetml.sheet,application/vnd.ms-excel"
                      disabled={!canUploadOperationalDrift}
                      onChange={(event) => {
                        const file = event.currentTarget.files?.[0] ?? null;
                        void uploadOperationalDrift(file);
                        event.currentTarget.value = "";
                      }}
                    />
                    {uploadingOperationalDrift ? <Loader2 size={14} className="pulso-spin" /> : <Upload size={14} />}
                    {operationalDriftUpload ? "Reemplazar referencia" : "Cargar referencia"}
                  </label>
                </div>
                <div className={`mon-outputs-operational-upload${operationalPackageUpload ? " is-ready" : ""}${uploadingOperationalPackage ? " is-uploading" : ""}`}>
                  <div className="mon-outputs-operational-upload__copy">
                    <span>{uploadingOperationalPackage ? <Loader2 size={14} className="pulso-spin" /> : <Upload size={14} />}</span>
                    <div>
                      <strong>Paquete operacional completado</strong>
                      <small>
                        {operationalPackageUpload
                          ? [operationalPackageUpload.filename, formatBytes(operationalPackageUpload.size)].filter(Boolean).join(", ")
                          : "CSV/XLSX para revisar contra el drift validado."}
                      </small>
                    </div>
                  </div>
                  <label className="mon-outputs-upload-button" aria-disabled={!canUploadOperationalPackage}>
                    <input
                      type="file"
                      accept=".csv,.xlsx,.xls,text/csv,application/vnd.openxmlformats-officedocument.spreadsheetml.sheet,application/vnd.ms-excel"
                      disabled={!canUploadOperationalPackage}
                      onChange={(event) => {
                        const file = event.currentTarget.files?.[0] ?? null;
                        void uploadOperationalPackage(file);
                        event.currentTarget.value = "";
                      }}
                    />
                    {uploadingOperationalPackage ? <Loader2 size={14} className="pulso-spin" /> : <Upload size={14} />}
                    {operationalPackageUpload ? "Reemplazar archivo" : "Cargar CSV/XLSX"}
                  </label>
                </div>
              </>
            ) : null}
            {showOperationalPackageReview && (operationalReviewStatus.kind !== "idle" || operationalReview) ? (
              <div className={`mon-outputs-operational is-${operationalReviewStatus.kind}`} role="status" aria-live="polite">
                <div className="mon-outputs-operational__summary">
                  <span>
                    {operationalReviewStatus.kind === "ready"
                        ? <CheckCircle2 size={14} />
                        : operationalReviewStatus.kind === "applicable"
                          ? <AlertTriangle size={14} />
                        : operationalReviewStatus.kind === "error"
                          ? <AlertTriangle size={14} />
                          : <ShieldAlert size={14} />}
                  </span>
                  <div>
                    <strong>Paquete operacional territorial</strong>
                    <small>{operationalReviewStatus.message}</small>
                    {operationalReviewStatus.detail ? <small>{operationalReviewStatus.detail}</small> : null}
                    <small>Solo revisión; no modifica .pulso.</small>
                  </div>
                </div>
              </div>
            ) : null}
            <div className="mon-outputs-sheets-actions mon-outputs-sheets-actions--primary">
              <button
                type="button"
                className={`mon-outputs-publish-button mon-outputs-action-progress${publishRunning ? " is-running" : ""}${activeStatus.kind === "success" ? " is-complete" : ""}`}
                onClick={abrirRevision}
                disabled={!canPublishSheets || publishRunning}
                style={{ "--mon-output-action-progress": `${publishProgress}%` } as CSSProperties}
              >
                {publishing === activeAudience ? <Loader2 size={14} className="pulso-spin" /> : <Table2 size={14} />}
                {publishButtonLabel}
              </button>
              {activeUrl ? (
                <a href={activeUrl} target="_blank" rel="noreferrer">
                  <ExternalLink size={13} />
                  Abrir spreadsheet
                </a>
              ) : null}
            </div>
            <EnsayoPublicacionDialog
              destino={audienceLabel(activeAudience).toLowerCase()}
              estado={ensayo ?? { kind: "cargando" }}
              aplicando={publishing === activeAudience}
              onAplicar={() => { void aplicarEnsayo(); }}
              onReintentar={() => { void revisarSheets(); }}
              onElegirDestino={elegirDestino}
              onIrALaCausa={irALaCausa}
            />
            <div className={`mon-outputs-status is-${activeStatus.kind}`} role="status" aria-live="polite">
              <span>{estadoDelSheets}</span>
              {activePublished?.tabs.length ? <small>{fmt(activePublished.tabs.length)} pestañas controladas</small> : null}
            </div>
            <details className="mon-outputs-diagnostics">
              <summary>
                <span><ShieldAlert size={14} /> Validación y soporte</span>
                <small>Opcional para revisión interna</small>
              </summary>
              <div className="mon-outputs-sheets-actions mon-outputs-sheets-actions--diagnostics">
                {showOperationalPackageReview ? (
                  <button type="button" className="mon-outputs-secondary" onClick={reviewOperationalPackage} disabled={!canReviewOperationalPackage}>
                    <ShieldAlert size={14} aria-hidden="true" />
                    Validar paquete territorial
                  </button>
                ) : null}
                <button type="button" className="mon-outputs-secondary" onClick={() => { void reviewPreflight(); }} disabled={!canPreflightSheets}>
                  {preflighting === activeAudience ? <Loader2 size={14} className="pulso-spin" /> : <ShieldAlert size={14} />}
                  Validar salida
                </button>
                <button type="button" className="mon-outputs-secondary" onClick={generateEvidencePack} disabled={!canGenerateEvidencePack}>
                  <Archive size={14} aria-hidden="true" />
                  Descargar soporte
                </button>
              </div>
              {showOperationalPackageReview ? (
                <EntregaEnBloque
                  entrega={revision}
                  pie={revision.estado.fase === "lista"
                    ? <ArchivosSueltos archivos={operationalSueltos} etiqueta="Revisión y reporte del paquete operacional" />
                    : undefined}
                />
              ) : null}
              <EntregaEnBloque
                entrega={activeEvidence}
                pie={activeEvidence.estado.fase === "lista" && activeEvidencePack ? (
                  <>
                    {evidenceNotas.map((nota) => <span key={nota} className="mon-entrega-nota">{nota}</span>)}
                    <ArchivosSueltos archivos={activeEvidenceFiles} etiqueta="Archivos directos del soporte de publicación" />
                  </>
                ) : undefined}
              />
            </details>
          </div>
        </article>
      </div>
    </section>
  );
}
