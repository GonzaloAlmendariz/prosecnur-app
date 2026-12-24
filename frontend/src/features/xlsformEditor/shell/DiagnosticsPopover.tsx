// =============================================================================
// shell/DiagnosticsPopover.tsx — badge + floater de advertencias del editor
// =============================================================================
// Un ícono compacto con el estado del formulario que, al hacer click, abre la
// lista de sugerencias y advertencias en el Popover del kit (L1): portal,
// posición con clamping al viewport, Escape y click fuera vienen de él.
//
// Anatomía:
//   <DiagnosticsBadge diagnostics onSelectRow onFocusCatalog />
//     ├── botón con icono + count (badge rojo si hay errores)
//     └── al click: <Popover> con <DiagnosticsContenido>
//
// El Popover del kit no es controlado: elegir una fila, revisar la lógica o
// abrir el diálogo de lógica externa lo cierran subiendo `cierres`.
// =============================================================================

import { useState } from "react";
import { AlertTriangle, CheckCircle2, Circle, Info, X } from "../../../vendor/lucide-react";
import { Popover } from "../../../components/Popover";
import { IconConditionalLogic } from "../../../lib/icons";
import type { ArregloDiagnostico, BuilderDiagnostic, BuilderSelection } from "../types";
import { agruparNotas } from "./agruparNotas";
import type { EditorHeaderStatus } from "./editorHeaderStatus";
import { LogicaExternaDeshacer, LogicaExternaDisparador } from "./LogicaExterna";
import { CONSECUENCIA_LOGICA_EXTERNA, rotuloLogicaExterna } from "./logicaExternaModel";
import type { AccionesLogicaExterna } from "./useLogicaExterna";
import { EstadoVacio } from "../../../components/EstadoVacio";
import { RevisionContenido, type AccionesDeContenido } from "../contenido/RevisionContenido";

/** Formulario abierto y acciones para declarar/deshacer la lógica hecha fuera. */
export type LogicaExternaCabecera = { formId: string; acciones: AccionesLogicaExterna };

export type DiagnosticsBadgeProps = {
  diagnostics: BuilderDiagnostic[];
  /** Estado unificado (diagnósticos + publicación). Una sola fuente (U10). */
  status: EditorHeaderStatus;
  selection: BuilderSelection | null;
  onSelectRow: (rowIndex: number) => void;
  onFocusCatalog: (catalogName: string) => void;
  /** Abre la revisión de la lógica cuando ése es el paso pendiente. */
  onReviewLogic?: () => void;
  logicaExterna?: LogicaExternaCabecera;
  /** Aplica la corrección de un aviso. */
  onArreglar?: (arreglo: ArregloDiagnostico) => void;
  /** Nombre interno de una fila de Preguntas. */
  nombreDeFila?: (fila: number) => string;
  /** Sugerencias de contenido: van aparte de los errores y no impiden publicar. */
  contenido?: AccionesDeContenido;
};

export function DiagnosticsBadge({
  diagnostics,
  status,
  selection,
  onSelectRow,
  onFocusCatalog,
  onReviewLogic,
  logicaExterna,
  onArreglar,
  nombreDeFila,
  contenido,
}: DiagnosticsBadgeProps) {
  const [cierres, setCierres] = useState(0);
  const cerrar = () => setCierres((n) => n + 1);
  const { tone } = status;

  return (
    <Popover
      align="end"
      maxWidth={420}
      className="pulso-diagnostics-panel"
      ariaLabel="Revisión del formulario"
      cerrarAlCambiar={cierres}
      trigger={(
        <button
          type="button"
          className={`pulso-diagnostics-badge tone-${tone}`}
          title={status.title}
          aria-label={`Estado del formulario: ${status.label}`}
        >
          {tone === "neutral"
            ? status.logicaExterna ? <IconConditionalLogic size={14} /> : <Info size={14} />
            : tone === "ok"
            ? <CheckCircle2 size={14} />
            : tone === "info"
              ? <Info size={14} />
              : status.logicStepPending && tone === "warn"
                ? <IconConditionalLogic size={14} />
                : <AlertTriangle size={14} />}
          <span className="pulso-diagnostics-badge-label">{status.label}</span>
        </button>
      )}
    >
      <DiagnosticsContenido
        diagnostics={diagnostics}
        status={status}
        selection={selection}
        onSelectRow={(rowIndex) => {
          onSelectRow(rowIndex);
          cerrar();
        }}
        onFocusCatalog={(name) => {
          onFocusCatalog(name);
          cerrar();
        }}
        onReviewLogic={onReviewLogic ? () => {
          cerrar();
          onReviewLogic();
        } : undefined}
        logicaExterna={logicaExterna ? {
          formId: logicaExterna.formId,
          // Abrir el diálogo cierra el popover: el diálogo vive en su portal.
          acciones: {
            ...logicaExterna.acciones,
            abrirPara: (id) => {
              cerrar();
              logicaExterna.acciones.abrirPara(id);
            },
          },
        } : undefined}
        onArreglar={onArreglar}
        nombreDeFila={nombreDeFila}
        contenido={contenido ? { ...contenido, onIrAFila: (fila) => { contenido.onIrAFila(fila); cerrar(); } } : undefined}
        onClose={cerrar}
      />
    </Popover>
  );
}

// -----------------------------------------------------------------------------
// Contenido del popover
// -----------------------------------------------------------------------------

function DiagnosticsContenido({
  diagnostics,
  status,
  selection,
  onSelectRow,
  onFocusCatalog,
  onReviewLogic,
  logicaExterna,
  onArreglar,
  nombreDeFila,
  contenido,
  onClose,
}: {
  diagnostics: BuilderDiagnostic[];
  status: EditorHeaderStatus;
  onReviewLogic?: () => void;
  logicaExterna?: LogicaExternaCabecera;
  selection: BuilderSelection | null;
  onSelectRow: (rowIndex: number) => void;
  onFocusCatalog: (name: string) => void;
  onArreglar?: (arreglo: ArregloDiagnostico) => void;
  nombreDeFila?: (fila: number) => string;
  contenido?: AccionesDeContenido;
  onClose: () => void;
}) {
  // Severidad ordering: error > warn > info, y dentro de cada nivel,
  // mantenemos el orden de detección para que la primera fila problemática
  // quede arriba. Lo que bloquea la publicación va primero siempre.
  const rank = (level: BuilderDiagnostic["level"]) =>
    level === "error" ? 0 : level === "warn" ? 1 : 2;
  // La revisión ya junta los diagnósticos y las correcciones de la publicación, cada problema una vez: el número de
  // arriba es el mismo de la cabecera (F13 de la auditoría, 2026-12-09).
  const revision = status.revision;
  // Las notas describen cómo se comporta una fila: se listan al final, aparte, y no cuentan como puntos por revisar.
  const sorted = revision.filter((d) => !d.nota && !d.pendiente).sort((a, b) => rank(a.level) - rank(b.level));
  const pendientes = revision.filter((d) => d.pendiente);
  const notas = revision.filter((d) => d.nota);
  const blockingCount = sorted.filter((d) => d.level === "error").length;

  return (
    <>
      <header className="pulso-diagnostics-popover-header">
        <div>
          <strong style={{ fontSize: 13 }}>Revisión del formulario</strong>
          <div style={{ fontSize: 11, color: "var(--pulso-text-soft)", marginTop: 2 }}>
            {sorted.length === 0 && pendientes.length > 0 && !status.logicStepPending
              ? "Falta completar la pregunta abierta."
              : sorted.length === 0 && notas.length > 0 && !status.logicStepPending
              ? `Nada por revisar. ${notas.length} ${notas.length === 1 ? "nota" : "notas"} sobre cómo se comportan las preguntas.`
              : sorted.length === 0
              ? status.logicStepPending
                ? "Falta un paso para publicar."
                : status.logicaExterna
                  ? "La lógica y la limpieza se hicieron fuera de Prosecnur."
                  : "Todo en orden por ahora."
              : blockingCount > 0
                ? `${blockingCount} ${blockingCount === 1 ? "error impide" : "errores impiden"} publicar.`
                : `${sorted.length} ${sorted.length === 1 ? "punto" : "puntos"} por revisar antes de exportar.`}
          </div>
        </div>
        <button
          type="button"
          onClick={onClose}
          className="pulso-icon"
          aria-label="Cerrar la revisión"
          title="Cerrar"
        >
          <X size={14} />
        </button>
      </header>

      <div className="pulso-diagnostics-popover-list">
        {status.logicStepPending && (
          <div className="pulso-diagnostics-popover-item pulso-diagnostics-popover-step">
            <span className="pulso-diagnostics-popover-icon" style={{ color: "var(--pulso-warn-fg)" }}>
              <IconConditionalLogic size={14} />
            </span>
            <div style={{ minWidth: 0, flex: 1 }}>
              <strong style={{ fontSize: 12, color: "var(--pulso-text)" }}>Confirma la lógica</strong>
              <div style={{ fontSize: 11, color: "var(--pulso-text-soft)", lineHeight: 1.45, marginTop: 2 }}>
                Es el paso que falta para publicar una revisión del instrumento.
              </div>
              <div className="pulso-diagnostics-popover-logica-externa-acciones">
                {onReviewLogic && (
                  <button type="button" className="pulso-primary pulso-diagnostics-popover-action" onClick={onReviewLogic}>
                    Revisar lógica
                  </button>
                )}
                {logicaExterna && (
                  <LogicaExternaDisparador formId={logicaExterna.formId} acciones={logicaExterna.acciones} />
                )}
              </div>
            </div>
          </div>
        )}
        {status.logicaExterna && (
          <div className="pulso-diagnostics-popover-item pulso-diagnostics-popover-logica-externa">
            <strong style={{ fontSize: 12, color: "var(--pulso-text)" }}>
              {rotuloLogicaExterna(status.logicaExterna)}
            </strong>
            <span style={{ fontSize: 11, color: "var(--pulso-text-soft)", lineHeight: 1.45 }}>
              {CONSECUENCIA_LOGICA_EXTERNA}
            </span>
            {status.logicaExterna.nota ? (
              <span style={{ fontSize: 11, color: "var(--pulso-text-faint)", lineHeight: 1.45 }}>
                Nota: {status.logicaExterna.nota}
              </span>
            ) : null}
            {logicaExterna && (
              <LogicaExternaDeshacer formId={logicaExterna.formId} acciones={logicaExterna.acciones} />
            )}
          </div>
        )}
        {sorted.length === 0 && notas.length === 0 && pendientes.length === 0 && !status.logicStepPending && !status.logicaExterna ? (
          <EstadoVacio
            tamano="normal"
            icono={<CheckCircle2 size={20} />}
            titulo="Sin problemas estructurales"
            descripcion="El validador no encontró nada que corregir."
          />
        ) : (
          sorted.map((diag) => (
            <DiagnosticItem
              key={diag.id}
              diag={diag}
              selection={selection}
              onSelectRow={onSelectRow}
              onFocusCatalog={onFocusCatalog}
              onArreglar={onArreglar}
            />
          ))
        )}
        {pendientes.length > 0 ? (
          <>
            <div className="pulso-diagnostics-popover-grupo">Pendientes de la pregunta abierta</div>
            {pendientes.map((diag) => (
              <DiagnosticItem key={diag.id} diag={diag} selection={selection} onSelectRow={onSelectRow} onFocusCatalog={onFocusCatalog} />
            ))}
          </>
        ) : null}
        {contenido?.sugerencias.length ? (
          <>
            <div className="pulso-diagnostics-popover-grupo">Contenido</div>
            <RevisionContenido {...contenido} />
          </>
        ) : null}
        {notas.length > 0 ? (
          <>
            <div className="pulso-diagnostics-popover-grupo">Notas</div>
            {agruparNotas(notas).map((g) => g.notas.length === 1 ? (
              <DiagnosticItem key={g.clave} diag={g.notas[0]!} selection={selection} onSelectRow={onSelectRow} onFocusCatalog={onFocusCatalog} />
            ) : (
              <details key={g.clave} className="pulso-diagnostics-popover-notas">
                <summary>
                  <Info size={14} aria-hidden="true" />
                  <span>
                    <strong>{g.titulo}</strong>
                    <small>{g.detalle}</small>
                  </span>
                </summary>
                <ul>
                  {g.notas.map((n) => n.rowIndex != null ? (
                    <li key={n.id}>
                      <button type="button" onClick={() => onSelectRow(n.rowIndex!)}>{nombreDeFila?.(n.rowIndex) || `Fila ${n.rowIndex + 1}`}</button>
                    </li>
                  ) : null)}
                </ul>
              </details>
            ))}
          </>
        ) : null}
      </div>
    </>
  );
}

function DiagnosticItem({
  diag,
  selection,
  onSelectRow,
  onFocusCatalog,
  onArreglar,
}: {
  diag: BuilderDiagnostic;
  selection: BuilderSelection | null;
  onSelectRow: (rowIndex: number) => void;
  onFocusCatalog: (name: string) => void;
  onArreglar?: (arreglo: ArregloDiagnostico) => void;
}) {
  const isActiveRow =
    diag.rowIndex != null &&
    selection?.kind === "survey" &&
    selection.rowIndex === diag.rowIndex;
  const Icon = diag.pendiente ? Circle : diag.level === "info" ? Info : AlertTriangle;
  const color = diag.pendiente
    ? "var(--pulso-text-faint)"
    : diag.level === "error"
      ? "var(--pulso-danger-fg)"
      : diag.level === "warn"
        ? "var(--pulso-warn-fg)"
        : "var(--pulso-info-fg)";

  function go() {
    if (diag.rowIndex != null) onSelectRow(diag.rowIndex);
    else if (diag.catalogName) onFocusCatalog(diag.catalogName);
  }

  const clickable = diag.rowIndex != null || !!diag.catalogName;

  const arreglos = onArreglar ? [diag.arreglo, diag.revisar].filter((a): a is ArregloDiagnostico => !!a) : [];

  const cuerpo = (
    <div
      role={clickable ? "button" : undefined}
      tabIndex={clickable ? 0 : undefined}
      onClick={clickable ? go : undefined}
      onKeyDown={(e) => {
        if (clickable && (e.key === "Enter" || e.key === " ")) {
          e.preventDefault();
          go();
        }
      }}
      className={`pulso-diagnostics-popover-item${isActiveRow ? " is-active" : ""}${clickable ? " is-clickable" : ""}`}
    >
      <span className="pulso-diagnostics-popover-icon" style={{ color }}>
        <Icon size={14} />
      </span>
      <div style={{ minWidth: 0, flex: 1 }}>
        <strong style={{ fontSize: 12, color: "var(--pulso-text)" }}>{diag.title}</strong>
        <div
          style={{
            fontSize: 11,
            color: "var(--pulso-text-soft)",
            lineHeight: 1.45,
            marginTop: 2,
          }}
        >
          {diag.detail}
        </div>
      </div>
    </div>
  );
  if (!arreglos.length) return cuerpo;
  return (
    <div className="pulso-diagnostics-popover-con-arreglo">
      {cuerpo}
      <div className="pulso-diagnostics-popover-arreglos">
        {arreglos.map((a) => (
          <button key={a.etiqueta} type="button" onClick={() => onArreglar!(a)}>{a.etiqueta}</button>
        ))}
      </div>
    </div>
  );
}
