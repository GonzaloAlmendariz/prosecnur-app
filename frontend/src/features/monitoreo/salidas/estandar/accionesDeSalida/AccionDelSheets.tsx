// La acción de un Sheets (del cliente o interno) en el panel de la salida elegida: el destino, la confirmación de
// la salida interna, "Revisar y publicar" (abre la revisión de siempre, `panel=revisar-publicacion`), la línea de
// estado y, aparte, la validación previa y el soporte de la publicación. En territorial interno, además, la
// referencia y el paquete operativo. Todo el estado y las llamadas son del motor (`useMotorDeSalidas`).

import type { CSSProperties } from "react";

import { EstadoChip } from "../../../../../components/EstadoChip";
import { PulsoButton } from "../../../../../components/PulsoButton";
import { PulsoField } from "../../../../../components/PulsoField";
import { PulsoInput } from "../../../../../components/PulsoInput";
import { PulsoSwitch } from "../../../../../components/PulsoSwitch";
import { formatoConteo } from "../../../../../lib/formatoNumero";
import { Archive, ExternalLink, Loader2, ShieldAlert, Table2, Upload } from "../../../../../vendor/lucide-react";
import { ArchivosSueltos } from "../../../entregas/ArchivosSueltos";
import { EntregaEnBloque } from "../../../entregas/EntregaEnBloque";
import { archivosDeLaRevisionOperativa } from "../../archivosDeSalidas";
import { formatBytes, preflightDetail, preflightHeading, preflightIssues } from "../../motorDeSalidasModelo";
import { ID_CAMPO_DESTINO } from "../../EnsayoPublicacionDialog";
import { InterruptorDeMetas } from "./AccionesDelPdf";
import type { MotorDeSalidas } from "./useMotorDeSalidas";

const ACEPTA_TABLAS = ".csv,.xlsx,.xls,text/csv,application/vnd.openxmlformats-officedocument.spreadsheetml.sheet,application/vnd.ms-excel";

const TONO_DE_VALIDACION = { blocked: "danger", warnings: "warn", ready: "success" } as const;

export function AccionDelSheets({ motor }: { motor: MotorDeSalidas }) {
  const interno = motor.activeAudience === "internal";
  const { activeStatus: estado, activePreflight: validacion } = motor;
  const validando = motor.preflighting === motor.activeAudience;
  const publicando = motor.publishing === motor.activeAudience;
  const problemas = preflightIssues(validacion);
  return (
    <div className="mon-sal-acc" data-salida-accion={interno ? "sheets-interno" : "sheets-cliente"}>
      {motor.ofreceMetasOpcionales ? <div className="mon-sal-acc-opciones"><InterruptorDeMetas motor={motor} /></div> : null}
      {interno ? (
        <PulsoSwitch
          size="sm"
          checked={motor.internalConfirmed}
          onCheckedChange={motor.alternarConfirmacionInterna}
          disabled={motor.otraOperacion}
          label="Puede incluir datos personales, GPS, IDs y auditoría"
          description="Sin esta confirmación el Sheets interno no se publica."
        />
      ) : null}
      <PulsoField label="Hoja de cálculo de destino">
        <PulsoInput
          id={ID_CAMPO_DESTINO}
          size="sm"
          value={motor.activeTarget}
          placeholder="https://docs.google.com/spreadsheets/d/..."
          disabled={motor.otraOperacion}
          onChange={(event) => motor.cambiarDestino(event.target.value)}
        />
      </PulsoField>
      {motor.showOperationalPackageReview ? <PaqueteOperativo motor={motor} /> : null}
      <div className="mon-sal-acc-botones">
        <PulsoButton
          variant="primary"
          size="sm"
          className={`mon-sal-acc-progreso${motor.publishRunning ? " is-running" : ""}`}
          style={{ "--mon-sal-acc-progreso": `${motor.publishProgress}%` } as CSSProperties}
          disabled={!motor.canPublishSheets || motor.publishRunning}
          onClick={motor.abrirRevision}
        >
          {publicando ? <Loader2 size={14} className="pulso-spin" aria-hidden="true" /> : <Table2 size={14} aria-hidden="true" />}
          {motor.publishButtonLabel}
        </PulsoButton>
        {motor.activeUrl ? (
          <a className="mon-sal-acc-enlace" href={motor.activeUrl} target="_blank" rel="noreferrer">
            <ExternalLink size={13} aria-hidden="true" /> Abrir spreadsheet
          </a>
        ) : null}
      </div>
      <p className={`mon-sal-acc-estado is-${estado.kind}`} role="status" aria-live="polite">
        <span>{motor.estadoDelSheets}</span>
        {motor.activePublished?.tabs.length ? <small>{`${formatoConteo(motor.activePublished.tabs.length)} pestañas controladas`}</small> : null}
      </p>

      <section className="mon-sal-acc-soporte" aria-label="Validación y soporte">
        <h4>Validación y soporte</h4>
        <div className="mon-sal-acc-botones">
          {motor.showOperationalPackageReview ? (
            <PulsoButton variant="secondary" size="sm" onClick={motor.reviewOperationalPackage} disabled={!motor.canReviewOperationalPackage}>
              <ShieldAlert size={14} aria-hidden="true" /> Validar paquete territorial
            </PulsoButton>
          ) : null}
          <PulsoButton variant="secondary" size="sm" onClick={() => { void motor.reviewPreflight(); }} disabled={!motor.canPreflightSheets}>
            {validando ? <Loader2 size={14} className="pulso-spin" aria-hidden="true" /> : <ShieldAlert size={14} aria-hidden="true" />} Validar salida
          </PulsoButton>
          <PulsoButton variant="secondary" size="sm" onClick={motor.generateEvidencePack} disabled={!motor.canGenerateEvidencePack}>
            <Archive size={14} aria-hidden="true" /> Descargar soporte
          </PulsoButton>
        </div>
        {validacion || validando ? (
          <div className="mon-sal-acc-validacion">
            <div className="mon-sal-acc-validacion-cabeza">
              <strong>{validando ? "Validando salida" : preflightHeading(validacion)}</strong>
              {!validando && validacion ? <EstadoChip label={preflightDetail(validacion)} tone={TONO_DE_VALIDACION[validacion.status as keyof typeof TONO_DE_VALIDACION] ?? "neutral"} /> : null}
            </div>
            {problemas.length ? (
              <ul>
                {problemas.map((issue) => (
                  <li key={`${issue.code}-${issue.message}`}>{issue.message}</li>
                ))}
              </ul>
            ) : null}
          </div>
        ) : null}
        {motor.showOperationalPackageReview ? (
          <EntregaEnBloque
            entrega={motor.revision}
            pie={motor.revision.estado.fase === "lista"
              ? <ArchivosSueltos archivos={archivosDeLaRevisionOperativa(motor.operationalReview)} etiqueta="Revisión y reporte del paquete operacional" />
              : undefined}
          />
        ) : null}
        <EntregaEnBloque
          entrega={motor.activeEvidence}
          pie={motor.activeEvidence.estado.fase === "lista" && motor.activeEvidencePack ? (
            <>
              {motor.evidenceNotas.map((nota) => <span key={nota} className="mon-entrega-nota">{nota}</span>)}
              <ArchivosSueltos archivos={motor.activeEvidenceFiles} etiqueta="Archivos directos del soporte de publicación" />
            </>
          ) : undefined}
        />
      </section>
    </div>
  );
}

/** Territorial interno: la referencia validada y el paquete operativo completado, cada uno con su carga. */
function PaqueteOperativo({ motor }: { motor: MotorDeSalidas }) {
  const estado = motor.operationalReviewStatus;
  return (
    <div className="mon-sal-acc-cargas" data-qa-geometry-group="monitoreo-salidas/paquete-operativo" data-qa-geometry-contract="intrinsic">
      <Carga
        titulo="Referencia validada"
        archivo={motor.operationalDriftUpload}
        vacio="CSV o XLSX con el que se contrasta el paquete."
        subiendo={motor.uploadingOperationalDrift}
        habilitado={motor.canUploadOperationalDrift}
        rotulo={motor.operationalDriftUpload ? "Reemplazar referencia" : "Cargar referencia"}
        alElegir={(file) => { void motor.uploadOperationalDrift(file); }}
      />
      <Carga
        titulo="Paquete operativo completado"
        archivo={motor.operationalPackageUpload}
        vacio="CSV o XLSX que se revisa contra la referencia."
        subiendo={motor.uploadingOperationalPackage}
        habilitado={motor.canUploadOperationalPackage}
        rotulo={motor.operationalPackageUpload ? "Reemplazar paquete" : "Cargar paquete"}
        alElegir={(file) => { void motor.uploadOperationalPackage(file); }}
      />
      {estado.kind !== "idle" ? (
        <p className={`mon-sal-acc-estado is-${estado.kind}`} role="status" aria-live="polite">
          <span>{estado.message}</span>
          {estado.detail ? <small>{estado.detail}</small> : null}
          <small>La revisión no modifica el proyecto.</small>
        </p>
      ) : null}
    </div>
  );
}

function Carga({ titulo, archivo, vacio, subiendo, habilitado, rotulo, alElegir }: {
  titulo: string;
  archivo: { filename: string; size?: number } | null;
  vacio: string;
  subiendo: boolean;
  habilitado: boolean;
  rotulo: string;
  alElegir: (file: File | null) => void;
}) {
  return (
    <div className={`mon-sal-acc-carga${archivo ? " is-lista" : ""}`}>
      <div>
        <strong>{titulo}</strong>
        <small>{archivo ? [archivo.filename, formatBytes(archivo.size)].filter(Boolean).join(", ") : vacio}</small>
      </div>
      <label className="mon-sal-acc-subir" aria-disabled={!habilitado}>
        <input
          type="file"
          accept={ACEPTA_TABLAS}
          disabled={!habilitado}
          onChange={(event) => {
            alElegir(event.currentTarget.files?.[0] ?? null);
            event.currentTarget.value = "";
          }}
        />
        {subiendo ? <Loader2 size={14} className="pulso-spin" aria-hidden="true" /> : <Upload size={14} aria-hidden="true" />}
        {rotulo}
      </label>
    </div>
  );
}
