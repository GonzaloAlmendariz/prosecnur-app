// =============================================================================
// shell/EditorCommandBar.tsx — banda de comandos del editor de formularios
// =============================================================================
// Desde L17 (D1, 2026-10-31) es la barra de mando común (`ModuleCommandBar`) y
// la excepción de chrome del ADR 0042 se retira. Las tres zonas:
//
//   [Formulario ▾] 92 preguntas · 17 secciones · 24 listas ● Guardado ↶ ↷
//                                   ▣ Constructor
//                                      ⚠ 1 aviso  [⤓ Exportar .xlsx | ▾]
//
// - contexto: selector de formulario (también el lugar para agregar otro: el
//   "+ ▾" se retiró el 2026-12-02), conteos y estado de guardado;
// - centro: el nombre de la pestaña activa del rail, que es icon-only y de
//   otro modo obliga a pasar el mouse para saber dónde se está;
// - acciones: el aviso y exportar. Son menús compuestos, así que van
//   por `herramientas` y no como acciones simples.
//
// En anchos compactos los rótulos secundarios (procedencia, «.xlsx»,
// «Deshacer») se recogen y quedan como nombre accesible y `title`; ningún
// control desaparece.
// =============================================================================

import { IconRedo, IconUndo } from "../../../lib/icons";
import { ArrowLeft, UploadCloud } from "../../../vendor/lucide-react";
import { PulsoButton } from "../../../components/PulsoButton";
import { ModuleCommandBar } from "../../../components/ModuleCommandBar";
import { ChromeIndicator, ChromeIndicatorGroup } from "../../../components/ChromeIndicator";
import type { XlsformFormPublication } from "../../../api/xlsformEditor";
import type { XlsformFormSource } from "../../../api/multiIntegrado";
import type { BuilderDiagnostic, BuilderSelection } from "../types";
import { formatSource, formatSourceLong } from "../parsing/parseType";
import { DiagnosticsBadge, type DiagnosticsBadgeProps, type LogicaExternaCabecera } from "./DiagnosticsPopover";
import { deriveEditorHeaderStatus } from "./editorHeaderStatus";
import { etiquetaGuardado, formatSaveStatus, plural } from "./editorMetrics";
import { ExportMenu, type ExportMenuProps } from "./ExportMenu";
import { LeyendaIconos } from "./LeyendaIconos";
import { FormSwitcher, type FormSwitcherProps } from "./FormSwitcher";
import type { EditorFormulariosPestanaId } from "./pestanaEditor";
import "../styles/xf-editor-chrome.css";

export type EditorCommandBarProps = {
  switcher: FormSwitcherProps;
  /** La pestaña activa del rail: su nombre se lee en el centro de la banda. */
  pestana: EditorFormulariosPestanaId;
  metrics: { fields: number; sections: number; catalogs: number; readyCatalogs: number };
  source: XlsformFormSource | null;
  dirty: boolean;
  lastSavedAt: number | null;
  canUndo: boolean;
  /** El cuestionario cambió por otra vía y lo anterior ya no se puede deshacer: el botón lo dice. */
  historialDescartado?: boolean;
  canRedo: boolean;
  onUndo: () => void;
  onRedo: () => void;
  /** H7: escalas repetidas y apertura del diálogo «Listas de opciones». */
  diagnostics: BuilderDiagnostic[];
  onArreglar?: DiagnosticsBadgeProps["onArreglar"];
  nombreDeFila?: DiagnosticsBadgeProps["nombreDeFila"];
  contenido?: DiagnosticsBadgeProps["contenido"];
  publication: XlsformFormPublication | null;
  /** La publicación describe el libro abierto (ver usePublicacionAlDia). */
  revisionAlDia?: boolean;
  selection: BuilderSelection | null;
  onSelectRow: (rowIndex: number) => void;
  onFocusCatalog: (name: string) => void;
  onReviewLogic?: () => void;
  /** Declarar o deshacer «la lógica y la limpieza se hicieron fuera». */
  logicaExterna?: LogicaExternaCabecera;
  canCreate: boolean;
  maxForms: number;
  onNewBlank: () => void;
  onImportXlsform: () => void;
  onImportSurveyMonkey: () => void;
  includeAppColumns: boolean;
  onIncludeAppColumnsChange: (next: boolean) => void;
  onExport: () => void;
  /** Avance, archivo listo o fallo del export del XLSForm (contenedor del kit, anclado bajo "Exportar"). */
  exportacion?: ExportMenuProps["entrega"];
  onOpenDocument: () => void;
  onExportLibroCodigos?: ExportMenuProps["onExportLibroCodigos"];
  /** Se llegó desde otro módulo para armar este formulario: el botón lleva de vuelta (ver formularioPorUsoDireccion.ts). */
  volver?: { modulo: string; onVolver: () => void } | null;
  /** Abre "Uso y Kobo" del formulario abierto (uso declarado y publicación en Kobo) sin salir del editor. */
  onUsoYKobo?: () => void;
  busy: boolean;
};

export function EditorCommandBar(props: EditorCommandBarProps) {
  const {
    metrics, source, dirty, lastSavedAt, canUndo, canRedo, busy,
  } = props;
  const status = deriveEditorHeaderStatus(props.diagnostics, props.publication, source, { vacio: metrics.fields === 0, revisionAlDia: props.revisionAlDia });
  const saveLabel = formatSaveStatus(dirty, lastSavedAt);
  const saveTone = dirty ? "warn" : lastSavedAt != null ? "info" : "success";
  // Se cuentan las listas definidas en choices, igual que el Resumen; las referidas sin opciones van aparte (S14).
  const listsLabel = plural(metrics.readyCatalogs, "lista", "listas");
  const listasSinOpciones = metrics.catalogs - metrics.readyCatalogs;
  const listsTitle = listasSinOpciones > 0
    ? `${listsLabel}, ${plural(listasSinOpciones, "referida sin opciones", "referidas sin opciones")}`
    : listsLabel;

  return (
    <ModuleCommandBar
      modulo="editor-xlsform"
      ariaLabel="Comandos del formulario activo"
      className="pulso-xf-cmdbar"
      contexto={(
        <>
          <FormSwitcher
            {...props.switcher}
            canCreate={props.canCreate}
            maxForms={props.maxForms}
            onNew={props.onNewBlank}
            onImportXlsform={props.onImportXlsform}
            onImportSurveyMonkey={props.onImportSurveyMonkey}
          />
          {/* A8 (2026-11-07): los conteos son indicadores como el de «Formulario», con la misma escalera de compactación. */}
          <span className="pulso-xf-cmd-metrics" data-qa-geometry-group="xlsform/banda-metricas" data-qa-geometry-contract="intrinsic">
            <ChromeIndicatorGroup
              ariaLabel="Resumen del formulario"
              resumen={`${plural(metrics.fields, "pregunta", "preguntas")}, ${plural(metrics.sections, "sección", "secciones")}, ${listsTitle}`}
            >
              <ChromeIndicator label="Preguntas" value={metrics.fields} prioridad="alta" />
              <ChromeIndicator label="Secciones" value={metrics.sections} />
              <ChromeIndicator label="Listas" value={metrics.readyCatalogs} prioridad="baja" detalle={listsTitle} />
            </ChromeIndicatorGroup>
          </span>
          <span className="pulso-xf-cmd-state" aria-label="Estado del formulario">
            <span className="pulso-xf-status is-info pulso-xf-cmd-source" title={formatSourceLong(source?.kind ?? null)}>
              <span className="pulso-xf-status-dot" aria-hidden="true" />
              <span className="pulso-xf-cmd-label pulso-xf-cmd-label--low">{formatSource(source?.kind ?? null)}</span>
            </span>
            <span className={`pulso-xf-status is-${saveTone}`} title={saveLabel}>
              <span className="pulso-xf-status-dot" aria-hidden="true" />
              <span className={dirty ? undefined : "pulso-xf-cmd-label"}>{etiquetaGuardado(dirty)}</span>
            </span>
            {(canUndo || canRedo || props.historialDescartado) && (
              <span className="pulso-xlsform-history-controls">
                <button
                  type="button"
                  onClick={props.onUndo}
                  disabled={!canUndo}
                  title={!canUndo && props.historialDescartado
                    ? "El cuestionario cambió fuera de esta vista. Los cambios anteriores ya no se pueden deshacer."
                    : "Deshacer (Cmd/Ctrl+Z)"}
                  className="pulso-xlsform-history-button"
                  aria-label="Deshacer último cambio"
                >
                  <IconUndo size={13} strokeWidth={2.2} aria-hidden="true" />
                </button>
                <button
                  type="button"
                  onClick={props.onRedo}
                  disabled={!canRedo}
                  title="Rehacer (Shift+Cmd/Ctrl+Z)"
                  className="pulso-xlsform-history-button"
                  aria-label="Rehacer cambio deshecho"
                >
                  <IconRedo size={13} strokeWidth={2.2} aria-hidden="true" />
                </button>
              </span>
            )}
          </span>
        </>
      )}
      // Sin pastilla de la pestaña activa (auditoría estética F3, 2026-12-09): cada pestaña abre con su cabecera
      // (CabeceraDePestana) y la pastilla cambiaba de ancho y movía las cifras entre pestañas.
      herramientas={(
        <>
          {props.volver ? (
            <PulsoButton variant="secondary" size="sm" onClick={props.volver.onVolver}>
              <ArrowLeft size={14} aria-hidden="true" />
              Volver a {props.volver.modulo}
            </PulsoButton>
          ) : null}
          {props.onUsoYKobo ? (
            <PulsoButton variant="secondary" size="sm" onClick={props.onUsoYKobo}>
              <UploadCloud size={14} aria-hidden="true" />
              Uso y Kobo
            </PulsoButton>
          ) : null}
          <DiagnosticsBadge
            diagnostics={props.diagnostics}
            status={status}
            selection={props.selection}
            onSelectRow={props.onSelectRow}
            onFocusCatalog={props.onFocusCatalog}
            onReviewLogic={props.onReviewLogic}
            logicaExterna={props.logicaExterna}
            onArreglar={props.onArreglar}
            nombreDeFila={props.nombreDeFila}
            contenido={props.contenido}
          />
          <LeyendaIconos />
          <ExportMenu
            includeAppColumns={props.includeAppColumns}
            onIncludeAppColumnsChange={props.onIncludeAppColumnsChange}
            onExport={props.onExport}
            onOpenDocument={props.onOpenDocument}
            onExportLibroCodigos={props.onExportLibroCodigos}
            disabled={busy}
            entrega={props.exportacion}
            conRevisionPublicada={props.publication?.latest_revision != null}
          />
        </>
      )}
    />
  );
}
