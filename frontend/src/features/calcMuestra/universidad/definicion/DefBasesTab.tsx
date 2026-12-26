/**
 * Pestaña "Fuentes" de Datos (oleada 3b, 5.7). En filas con chips y la acción a
 * la derecha: el escenario de datos (base principal o base y catálogo, con la
 * lectura de una selección trabajada al pie) y las bases declaradas, con la
 * variante `fila` de BaseUploadCard. Debajo, la compatibilidad con las
 * variables requeridas y las columnas detectadas; la fuente opcional y la
 * solicitud de la base en una fila de dos paneles; y "Del archivo al marco"
 * con el botón que construye el marco.
 */
import { useEffect, useRef, useState, type ReactNode } from "react";
import { ArrowRight, Database, FileSpreadsheet, Loader2, Upload } from "lucide-react";
import { conMayusculaInicial } from "../../../../components/EstadoChip";
import { Popover } from "../../../../components/Popover";
import { EmptyState } from "../../../../components/States";
import type {
  CalcMuestraAulasState,
  CalcMuestraReferenciaAsistencia,
  CalcMuestraWorkspace,
  CalcMuestraWorkspaceSourceBinding,
  CalcMuestraWorkspaceSourceMode,
} from "../../../../api/client";
import {
  apiCalcMuestraAsistenciaRequisitos,
  type CalcMuestraAsistenciaRequisito,
} from "../../../../api/calcMuestra";
import { fmtInt } from "../../sharedCore";
import { BadgeMotor } from "../../didactica/PasoDidactico";
import { AvisoModulo } from "../shared/AvisoModulo";
import { UNIVERSITY_REQUIRED_VARIABLES, UNIVERSITY_SOURCE_MODE_OPTIONS } from "../shared/constants";
import {
  canBuildUniversityDeskFrameFromBindings,
  ensureUniversitySourceBindings,
  inferUniversityColumn,
  reconcileUniversityVariableMappingsForColumns,
  sourceBindingBuildMessage,
  sourceBindingCompatibleForBuild,
  sourceBindingPatchForSheet,
  sourceBindingSelectedDiagnostic,
  sourceBindingSelectedSheet,
  sourceRoleLabel,
  universityFrameSourceBindings,
  universityInspectedColumnOptions,
} from "../shared/categorias";
import { frameAuditNumber } from "../shared/frame";
import { TerminoChip } from "../ui";
import { useValorSwap } from "../ui/useValorSwap";
import { SolicitudDtiButton } from "./SolicitudDtiButton";
import { ReferenciaAsistenciaCard } from "./ReferenciaAsistenciaCard";
import { useHistoricoStore } from "../historico/historicoStore";
import { fuenteDeclarada } from "../shared/efectividadFuente";
import "./definicion.css";
import "./fuentesFilas.css";
import { Panel } from "../../../../components/Panel";
import { PulsoButton } from "../../../../components/PulsoButton";

const UPLOAD_ACCEPT = [
  ".xlsx",
  ".xls",
  ".xlsm",
  ".csv",
  "text/csv",
  "application/vnd.ms-excel",
  "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet",
].join(",");

const UPLOAD_ACCEPT_LABEL = ".xlsx, .xls, .csv";

/** Cuántas columnas detectadas se nombran en "Bases declaradas" antes de "y N más". */
const COLUMNAS_A_LA_VISTA = 12;

/** Rótulo y chips de cada escenario en "Escenario de datos" (oleada 3b, 5.7). */
const ESCENARIO: Partial<Record<CalcMuestraWorkspaceSourceMode, { titulo: string; chips: string[] }>> = {
  base_madre: { titulo: "Una base principal", chips: ["Matrícula con curso y horario en cada fila"] },
  dos_bases: { titulo: "Base y catálogo", chips: ["Matrícula más catálogo de cursos-horario", "Se unen por curso y horario"] },
};

/** Nombre corto de cada variable requerida para la franja de compatibilidad. */
const REQUIRED_SHORT_LABEL: Record<string, string> = {
  student_id: "identificador",
  faculty: "facultad",
  sex: "sexo",
  course_id: "curso",
  schedule: "horario",
  condition: "condición",
};

/** Chip de estado de la base: cruza con blur (.cmv2-uni-swap) cuando cambia. */
function EstadoBaseChip({ estado, tone }: { estado: string; tone?: "ok" | "warn" | "info" }) {
  const cambiando = useValorSwap(estado);
  return (
    <strong className="cmv2-defi-status cmv2-uni-swap" data-tone={tone} data-cambiando={cambiando || undefined}>
      {conMayusculaInicial(estado)}
    </strong>
  );
}

/** Qué ES cada archivo y qué pasa si falta — dos frases por rol. */
/**
 * Qué columnas debe traer la referencia histórica, ANTES de subirla.
 *
 * Medido con el estudio real: en su carpeta conviven ocho Excel «históricos»
 * —agenda, perfil de campo, base de aplicabilidad, la exportación cruda de la
 * encuesta…— y solo UNO pasa la validación. Hasta ahora la única forma de
 * saberlo era fallar. La lista la sirve el motor (mismo mapa de alias que
 * valida), así que no puede quedar diciendo algo distinto de lo que se exige.
 */
function RequisitosReferencia() {
  const [requisitos, setRequisitos] = useState<CalcMuestraAsistenciaRequisito[] | null>(null);

  useEffect(() => {
    let vivo = true;
    void apiCalcMuestraAsistenciaRequisitos()
      .then((res) => { if (vivo) setRequisitos(res.requisitos ?? []); })
      // Silencio deliberado: es información de apoyo. Si no llega, la tarjeta
      // sigue funcionando igual que antes y el error de subida sigue diciendo
      // qué falta.
      .catch(() => undefined);
    return () => { vivo = false; };
  }, []);

  if (!requisitos || !requisitos.length) return null;
  // Sin plegar: el contrato de la superficie de criterios (ADR 0057) prohíbe
  // esconder aquí, y en este caso tiene toda la razón — plegar justo lo que el
  // usuario no sabe sería el mismo defecto con otra forma. Los alias van en el
  // title de cada nombre para no convertir la tarjeta en un muro.
  return (
    <div className="cmv2-defi-requisitos">
      <span>Columnas que debe traer ({fmtInt(requisitos.length)})</span>
      <p>
        {requisitos.map((req, i) => (
          <span key={req.campo}>
            {i > 0 ? ", " : null}
            <code title={req.alias.length > 1 ? `También se acepta: ${req.alias.filter((a) => a !== req.campo).join(", ")}` : undefined}>
              {req.campo}
            </code>
          </span>
        ))}
      </p>
    </div>
  );
}

function whatIsForRole(role: string): ReactNode {
  switch (role) {
    case "base_madre":
      return (
        <>
          Es el Excel institucional de matrícula: una fila por estudiante en cada curso y
          horario. Sin él no existe el{" "}
          <TerminoChip termino="marco muestral">marco muestral</TerminoChip> y ningún paso
          posterior (marco, cálculo, cursos-horario) puede construirse.
        </>
      );
    case "estudiantes":
      return (
        <>
          Es la base principal de matrícula: estudiante elegible o, idealmente, estudiante
          por curso y horario. De aquí sale el{" "}
          <TerminoChip termino="marco muestral">marco muestral</TerminoChip>; si falta, no
          hay nada que construir.
        </>
      );
    case "catalogo_curso_horario":
      return (
        <>
          Es el catálogo de cursos y horarios: curso, horario, salón, docente y cupos. Si
          falta y la base principal ya trae curso y horario por estudiante, la lectura se
          completa igual.
        </>
      );
    case "muestra_previa":
      return (
        <>
          Es la muestra ya seleccionada: cursos-horario titulares y reemplazos tal como fueron
          seleccionados. Si falta, no hay selección que leer ni conservar.
        </>
      );
    case "agenda":
      return (
        <>
          Es la agenda operativa de los cursos-horario: docente, fecha, responsable y estado. Si
          falta, la lectura no puede reconstruir el plan de campo de la selección.
        </>
      );
    case "referencia_asistencia":
      // No dice que "no modifica el número de cursos-horario": la tasa que sale
      // de este estudio entra en aulas = cuota / (alumnos por CH × tasa)
      // (calc_muestra_distribucion.R), así que sí lo cambia al construir.
      return (
        <>
          Es la base de control de un estudio ya aplicado. No entra al marco vigente: de ella
          salen tasas agregadas por facultad y tamaño de aula.
        </>
      );
    default:
      return <>Declara el archivo y la hoja que entregará esta pieza del marco.</>;
  }
}

// -----------------------------------------------------------------------------
// BaseUploadCard — tarjeta numerada con dropzone real y resumen inmediato
// -----------------------------------------------------------------------------

// G42 · Exportada para la pestaña Histórico, que carga la base de referencia
// con la misma tarjeta: dos dropzones distintas para el mismo gesto serían dos
// sitios donde arreglar el mismo detalle.
export function BaseUploadCard({
  binding,
  index,
  isUploading,
  gated,
  filasMotor,
  onUpload,
  onSheet,
  variante = "tarjeta",
  estudiosEnHistorico = 0,
}: {
  /** Estudios anteriores que ya lee la pestaña Histórico (misma fuente que
   *  ella). Con alguno, la fila de la referencia no queda "pendiente" aunque
   *  su archivo no se haya subido desde aquí. */
  estudiosEnHistorico?: number;
  /** `fila` (oleada 3b, 5.7): una línea con chips y la acción a la derecha, para
   *  "Bases declaradas". Comparte estado, subida y hoja con la tarjeta. */
  variante?: "tarjeta" | "fila";
  binding: CalcMuestraWorkspaceSourceBinding;
  index: number;
  isUploading: boolean;
  /** Card en espera: aún no aplica hasta que la base principal esté cargada. */
  gated: boolean;
  /** Filas reales leídas por el motor al construir (solo para la base principal). */
  filasMotor: number;
  onUpload: (binding: CalcMuestraWorkspaceSourceBinding, file: File) => void;
  onSheet: (id: string, sheetName: string) => void;
}) {
  const [dragOver, setDragOver] = useState(false);
  const inputRef = useRef<HTMLInputElement | null>(null);
  const inputId = `cmv2-source-file-${binding.id}`;
  const sheetName = binding.sheet_name?.trim() || "";
  const availableSheets = binding.available_sheets ?? [];
  const selectedDiagnostic = sourceBindingSelectedDiagnostic(binding);
  const isCompatible = sourceBindingCompatibleForBuild(binding);
  const done = Boolean(binding.file_id);
  // `isUploading` va PRIMERO: al reemplazar un archivo el binding conserva su
  // file_id, así que sin esta rama el chip seguía afirmando «listo» durante
  // toda la lectura del Excel nuevo —mientras la zona de arrastre, en la misma
  // tarjeta, decía «Subiendo…»—. Dos superficies de la misma tarjeta no pueden
  // declarar estados distintos del mismo archivo.
  const leidoEnHistorico = binding.role === "referencia_asistencia" && !done && estudiosEnHistorico > 0;
  const status = gated
    ? "en espera"
    : isUploading
      ? "subiendo"
      : done
        ? isCompatible ? "listo" : "revisar hoja"
        : leidoEnHistorico
          ? "listo"
          : binding.file_name ? "declarada" : "pendiente";
  const statusTone = status === "listo" ? "ok" : status === "revisar hoja" ? "warn" : status === "declarada" || status === "en espera" || status === "subiendo" ? "info" : undefined;
  // Filas: primero la cifra real (declarada en el binding o auditada por el
  // motor al construir); si solo existe la vista previa de la inspección, se
  // dice explícitamente que es una muestra.
  const filasReales = binding.rows ?? (filasMotor > 0 ? filasMotor : 0);
  const filasPreview = selectedDiagnostic?.rows_preview ?? 0;
  const columnas = selectedDiagnostic?.columns_sample ?? [];
  const disabled = gated || isUploading;

  function pick(file?: File | null) {
    if (!file || disabled) return;
    onUpload({ ...binding, sheet_name: sheetName || binding.sheet_name }, file);
  }

  if (variante === "fila") {
    return (
      <article
        className="cmv2-fuente-fila"
        data-sel={done || undefined}
        data-espera={gated || undefined}
        data-drag={dragOver || undefined}
        onDragOver={(e) => {
          e.preventDefault();
          if (!disabled) setDragOver(true);
        }}
        onDragLeave={() => setDragOver(false)}
        onDrop={(e) => {
          e.preventDefault();
          setDragOver(false);
          pick(e.dataTransfer.files?.[0]);
        }}
      >
        <span className="cmv2-fuente-fila-num" aria-hidden="true">{index + 1}</span>
        <div className="cmv2-fuente-fila-texto">
          <strong>{binding.label}</strong>
          <span className="cmv2-fuente-chips">
            <EstadoBaseChip estado={status} tone={statusTone} />
            {done && binding.file_name ? <span title={binding.file_name}>{binding.file_name}</span> : null}
            {done && availableSheets.length > 1 ? (
              <label className="cmv2-fuente-hoja">
                <span>Hoja leída:</span>
                <select
                  value={sourceBindingSelectedSheet(binding)}
                  aria-label={`Hoja leída de ${binding.label}`}
                  onChange={(e) => onSheet(binding.id, e.currentTarget.value)}
                >
                  {availableSheets.map((sheet) => (
                    <option key={sheet} value={sheet}>{sheet}</option>
                  ))}
                </select>
              </label>
            ) : done && sourceBindingSelectedSheet(binding) ? (
              <span>Hoja leída: {sourceBindingSelectedSheet(binding)}</span>
            ) : null}
            {done && filasReales > 0 ? <span>{fmtInt(filasReales)} filas leídas</span> : null}
            {done && filasReales <= 0 && filasPreview > 0 ? <span>Filas de vista previa: {fmtInt(filasPreview)}</span> : null}
            {done && columnas.length > 0 ? (
              <span>{fmtInt(columnas.length)} {columnas.length === 1 ? "columna detectada" : "columnas detectadas"}</span>
            ) : null}
            {leidoEnHistorico ? (
              <span>{fmtInt(estudiosEnHistorico)} {estudiosEnHistorico === 1 ? "estudio en Histórico" : "estudios en Histórico"}</span>
            ) : null}
          </span>
          {!done && !leidoEnHistorico ? <p className="cmv2-fuente-fila-nota">{whatIsForRole(binding.role)}</p> : null}
          {gated ? <p className="cmv2-fuente-fila-nota">Disponible después de cargar la base principal.</p> : null}
          {binding.role === "referencia_asistencia" && !binding.file_id && !leidoEnHistorico ? <RequisitosReferencia /> : null}
          {done && !isCompatible ? <p className="cmv2-source-warning">{sourceBindingBuildMessage(binding)}</p> : null}
        </div>
        <input
          ref={inputRef}
          id={inputId}
          className="cmv2-source-file-input"
          type="file"
          accept={UPLOAD_ACCEPT}
          disabled={disabled}
          aria-label={`Archivo de ${binding.label}`}
          onChange={(e) => {
            const file = e.currentTarget.files?.[0];
            e.currentTarget.value = "";
            pick(file);
          }}
        />
        <PulsoButton
          variant="secondary"
          size="sm"
          disabled={disabled}
          title={UPLOAD_ACCEPT_LABEL}
          onClick={() => inputRef.current?.click()}
        >
          {isUploading ? "Subiendo" : done ? "Reemplazar archivo" : "Subir archivo"}
        </PulsoButton>
      </article>
    );
  }

  return (
    <article className={`cmv2-defi-upload-card${done ? " is-done" : ""}${gated ? " is-waiting" : ""}`}>
      <header className="cmv2-defi-upload-head">
        <span className="cmv2-defi-upload-num" aria-hidden="true">{index + 1}</span>
        <div className="cmv2-defi-upload-copy">
          <small>{sourceRoleLabel(binding.role)}</small>
          <strong>{binding.label}</strong>
        </div>
        <EstadoBaseChip estado={status} tone={statusTone} />
      </header>

      <p className="cmv2-defi-upload-whatis">{whatIsForRole(binding.role)}</p>
      {binding.role === "referencia_asistencia" && !binding.file_id ? <RequisitosReferencia /> : null}

      <label
        className={`cmv2-defi-dropzone${dragOver ? " is-drag-over" : ""}${disabled ? " is-disabled" : ""}`}
        aria-disabled={disabled || undefined}
        onDragOver={(e) => {
          e.preventDefault();
          if (!disabled) setDragOver(true);
        }}
        onDragLeave={() => setDragOver(false)}
        onDrop={(e) => {
          e.preventDefault();
          setDragOver(false);
          pick(e.dataTransfer.files?.[0]);
        }}
      >
        <input
          id={inputId}
          className="cmv2-source-file-input"
          type="file"
          accept={UPLOAD_ACCEPT}
          disabled={disabled}
          onChange={(e) => {
            const file = e.currentTarget.files?.[0];
            e.currentTarget.value = "";
            pick(file);
          }}
        />
        {isUploading
          ? <Loader2 size={20} className="pulso-spin cmv2-defi-dropzone-icon" aria-hidden="true" />
          : <Upload size={20} className="cmv2-defi-dropzone-icon" aria-hidden="true" />}
        <span className="cmv2-defi-dropzone-title">
          {isUploading
            ? "Subiendo…"
            : gated
              ? "Disponible después de cargar la base principal"
              : done
                ? "Reemplazar archivo"
                : "Arrastra o haz clic para subir"}
        </span>
        <span className="cmv2-defi-dropzone-formats">{gated ? "primero la tarjeta 1" : UPLOAD_ACCEPT_LABEL}</span>
      </label>

      {done && (
        <div className="cmv2-defi-upload-resumen">
          <div className="cmv2-defi-upload-stats">
            <div className="cmv2-defi-upload-stat">
              <span>Archivo</span>
              {/* El nombre se parte en los espacios, no en el guion de «curso-horario» o «2025-2». */}
              <strong title={binding.file_name || undefined}>{(binding.file_name || "cargado").replace(/-/g, "\u2011")}</strong>
            </div>
            <label className="cmv2-compact-field">
              <span>Hoja leída</span>
              {availableSheets.length > 0 ? (
                <select
                  value={sourceBindingSelectedSheet(binding)}
                  onChange={(e) => onSheet(binding.id, e.currentTarget.value)}
                >
                  {availableSheets.map((sheet) => (
                    <option key={sheet} value={sheet}>{sheet}</option>
                  ))}
                </select>
              ) : (
                <input
                  value={binding.sheet_name ?? ""}
                  placeholder="MATRICULADO / CURSO Y HORARIO"
                  onChange={(e) => onSheet(binding.id, e.currentTarget.value)}
                />
              )}
              {selectedDiagnostic?.role_label && <em>{selectedDiagnostic.role_label}</em>}
            </label>
            <div className="cmv2-defi-upload-stat">
              <span>{filasReales > 0 ? "Filas leídas" : "Filas (vista previa)"}</span>
              <strong>{filasReales > 0 ? fmtInt(filasReales) : filasPreview > 0 ? fmtInt(filasPreview) : "Sin leer"}</strong>
              {/* Quien sube por primera vez una matrícula de seis cifras lee «80»
                  y no tiene cómo saber si su archivo entró completo: la
                  inspección lee a propósito solo las primeras filas para
                  reconocer las columnas (calc_muestra_aulas_inspect_workbook,
                  max_rows), y el total recién se cuenta al construir el marco.
                  Sin esta línea, el número invita justo a la lectura contraria. */}
              {filasReales > 0 ? null : filasPreview > 0 ? (
                <small>Solo para reconocer columnas; el total se cuenta al construir el marco.</small>
              ) : null}
            </div>
          </div>
          {/* F104 · Era un `<details>` rotulado «Ver columnas detectadas (N)».
              Lo primero que se comprueba tras cargar una base es si el motor
              leyó las columnas que debía: esto no es detalle de apoyo, es la
              verificación de la carga, y estaba a un click de distancia junto a
              «Filas leídas», que sí se muestra.

              La etiqueta además escribía la afordancia —«Ver…»— donde cabía
              nombrar la cosa. Con muchas columnas la lista se desplaza en su
              propio contenedor; el ancho de la tarjeta no cambia. */}
          {columnas.length > 0 && (
            <div className="cmv2-defi-upload-cols">
              <p className="cmv2-defi-upload-cols-head">
                <strong>{fmtInt(columnas.length)}</strong>{" "}
                {columnas.length === 1 ? "columna detectada" : "columnas detectadas"}
              </p>
              <div className="cmv2-defi-upload-cols-list">
                {columnas.map((columna, index) => (
                  <span key={`${index}:${columna}`}>{columna}</span>
                ))}
              </div>
            </div>
          )}
          {!isCompatible && (
            <p className="cmv2-source-warning">{sourceBindingBuildMessage(binding)}</p>
          )}
        </div>
      )}
    </article>
  );
}

// -----------------------------------------------------------------------------
// DefBasesTab
// -----------------------------------------------------------------------------

export function DefBasesTab({
  workspace,
  aulasState,
  referencia,
  onWorkspace,
  onSourceUpload,
  onSourceBuild,
  onReferenceSheetChange,
  uploadingSourceId,
}: {
  workspace: CalcMuestraWorkspace;
  aulasState: CalcMuestraAulasState | null;
  referencia: CalcMuestraReferenciaAsistencia | null;
  onWorkspace: (workspace: CalcMuestraWorkspace) => void;
  onSourceUpload: (binding: CalcMuestraWorkspaceSourceBinding, file: File) => void | Promise<void>;
  onSourceBuild: (workspace: CalcMuestraWorkspace) => void | Promise<void>;
  onReferenceSheetChange: (
    binding: CalcMuestraWorkspaceSourceBinding,
    workspace: CalcMuestraWorkspace,
  ) => void | Promise<void>;
  uploadingSourceId: string | null;
}) {
  const [construyendo, setConstruyendo] = useState(false);
  // Misma fuente que la pestaña Histórico: los estudios que ella lista.
  const estudiosEnHistorico = useHistoricoStore((s) => s.historico?.estudios.length ?? 0);
  // Con una tasa única declarada (`tau_global`), es esa la que rige sin
  // histórico, no la calibración medida en otro estudio
  // (.cm_efectividad_calibracion, calc_muestra_aulas_efectividad.R).
  const declarada = fuenteDeclarada(workspace.aulas_config?.efectividad);
  const tasaDeclarada = declarada.tipo === "tau_global" ? declarada.tau : null;
  const frame = aulasState?.frame ?? null;
  const inputRows = frameAuditNumber(frame, "input_rows");
  const populationN = frameAuditNumber(frame, "population_n");
  const sourceMode = workspace.source_mode ?? "base_madre";
  const allBindings = ensureUniversitySourceBindings(sourceMode, workspace.source_bindings);
  const frameBindings = universityFrameSourceBindings(allBindings);
  const referenceBinding = allBindings.find((binding) => binding.role === "referencia_asistencia");
  const loadedCount = frameBindings.filter((binding) => binding.file_id).length;
  const primaryLoaded = sourceMode !== "dos_bases" ||
    Boolean(frameBindings.find((item) => item.role === "estudiantes")?.file_id);
  const readyToBuild = sourceMode === "base_madre"
    ? Boolean(frameBindings.find((item) => item.role === "base_madre" && sourceBindingCompatibleForBuild(item))?.file_id)
    : sourceMode === "dos_bases"
      ? canBuildUniversityDeskFrameFromBindings(frameBindings)
      : false;

  // Franja de compatibilidad: sobre las columnas ya inspeccionadas, cuántas de
  // las variables requeridas se detectan solas (mapeo guardado o inferencia).
  const inspectedColumns = universityInspectedColumnOptions({ ...workspace, source_bindings: frameBindings });
  const requiredVariables = UNIVERSITY_REQUIRED_VARIABLES.filter((row) => row.required);
  const detectedRequired = requiredVariables.filter((row) => {
    const mapped = (workspace.variable_mappings ?? []).find((m) => m.role === row.role && m.column);
    if (mapped?.column && inspectedColumns.includes(mapped.column)) return true;
    return Boolean(inferUniversityColumn(row.role, inspectedColumns));
  });
  const missingRequired = requiredVariables.filter((row) => !detectedRequired.includes(row));
  const showCompat = sourceMode !== "seleccion_existente" && loadedCount > 0 && inspectedColumns.length > 0;
  const compatOk = missingRequired.length === 0;

  function setSourceMode(next: CalcMuestraWorkspaceSourceMode) {
    onWorkspace({
      ...workspace,
      source_mode: next,
      source_bindings: ensureUniversitySourceBindings(next, workspace.source_bindings),
    });
  }

  function updateBinding(id: string, patch: Partial<CalcMuestraWorkspaceSourceBinding>) {
    const nextBindings = allBindings.map((item) => (item.id === id ? { ...item, ...patch } : item));
    const nextBinding = nextBindings.find((item) => item.id === id);
    const nextWorkspace: CalcMuestraWorkspace = {
      ...workspace,
      source_bindings: nextBindings,
    };
    if (patch.sheet_name !== undefined && nextBinding?.role !== "referencia_asistencia") {
      const inspected = universityInspectedColumnOptions(nextWorkspace);
      if (inspected.length) {
        nextWorkspace.variable_mappings = reconcileUniversityVariableMappingsForColumns(
          nextWorkspace.variable_mappings,
          inspected,
        );
      }
    }
    onWorkspace(nextWorkspace);
  }

  function updateSheet(id: string, sheetName: string) {
    const binding = allBindings.find((item) => item.id === id);
    if (!binding) return;
    const patch = (binding.available_sheets ?? []).length > 0
      ? sourceBindingPatchForSheet(binding, sheetName)
      : { sheet_name: sheetName };
    if (binding.role === "referencia_asistencia" && binding.file_id) {
      const nextBinding = { ...binding, ...patch };
      const nextWorkspace: CalcMuestraWorkspace = {
        ...workspace,
        source_bindings: allBindings.map((item) => (item.id === id ? nextBinding : item)),
      };
      void onReferenceSheetChange(nextBinding, nextWorkspace);
      return;
    }
    updateBinding(id, patch);
  }

  const pasosMarco: Array<{ id: string; texto: string; listo: boolean }> = [
    {
      id: "archivo",
      texto: loadedCount === 1 ? "1 Excel cargado" : loadedCount > 0 ? `${fmtInt(loadedCount)} Excel cargados` : "Ningún Excel cargado",
      listo: loadedCount > 0,
    },
    {
      id: "lectura",
      texto: inputRows > 0 ? `${fmtInt(inputRows)} filas leídas` : "Filas por leer",
      listo: inputRows > 0,
    },
    {
      id: "marco",
      texto: populationN > 0 ? `Marco de ${fmtInt(populationN)}` : "Marco por construir",
      listo: populationN > 0,
    },
  ];
  const historica = UNIVERSITY_SOURCE_MODE_OPTIONS.find((option) => option.id === "seleccion_existente");
  const leyendoSeleccion = sourceMode === "seleccion_existente";
  const columnasVisibles = inspectedColumns.slice(0, COLUMNAS_A_LA_VISTA);
  const columnasRestantes = Math.max(0, inspectedColumns.length - columnasVisibles.length);

  return (
    <div
      className="cmv2-fuentes"
      data-qa-geometry-group="calc-muestra/def-bases"
      data-qa-geometry-contract="intrinsic"
      data-audit-ready="true"
    >
      <Panel
        className="cmv2-fuentes-panel"
        aria-labelledby="cmv2-fuentes-escenario-titulo"
        title={<span id="cmv2-fuentes-escenario-titulo">Escenario de datos</span>}
      >
        {/* Dos escenarios reales de datos (§3.1.3): base única o dos bases. La
            lectura de una selección ya trabajada es un camino aparte, al pie. */}
        <div
          className="cmv2-fuentes-filas"
          role="radiogroup"
          aria-labelledby="cmv2-fuentes-escenario-titulo"
          data-qa-geometry-group="calc-muestra/fuentes-escenario"
          data-qa-geometry-contract="equal"
        >
          {UNIVERSITY_SOURCE_MODE_OPTIONS.filter((option) => option.id !== "seleccion_existente").map((option, index) => {
            const activo = option.id === sourceMode;
            return (
              <div key={option.id} className="cmv2-fuente-fila" data-sel={activo || undefined}>
                <span className="cmv2-fuente-fila-num" aria-hidden="true">{index + 1}</span>
                <button
                  type="button"
                  role="radio"
                  aria-checked={activo}
                  className="cmv2-fuente-fila-texto cmv2-fuente-fila-elegir"
                  onClick={() => setSourceMode(option.id)}
                >
                  <strong>{ESCENARIO[option.id]?.titulo ?? option.label}</strong>
                  <span className="cmv2-fuente-chips">
                    {(ESCENARIO[option.id]?.chips ?? []).map((chip) => <span key={chip}>{chip}</span>)}
                  </span>
                </button>
                <Popover
                  openOn="hover"
                  ariaLabel={`Cuándo usar ${option.label}`}
                  trigger={<button type="button" className="cmv2-defi-when">¿Cuándo usar este modo?</button>}
                >
                  <div className="cmv2-defi-when-pop">
                    <strong>{option.label}</strong>
                    <p>{option.detail}</p>
                    <ul>
                      {option.cards.map((card) => (
                        <li key={card}>{card}</li>
                      ))}
                    </ul>
                  </div>
                </Popover>
              </div>
            );
          })}
        </div>
        {historica ? (
          <div className="cmv2-fuentes-pie">
            <PulsoButton
              variant="ghost"
              size="sm"
              aria-pressed={leyendoSeleccion}
              onClick={() => setSourceMode(leyendoSeleccion ? "base_madre" : "seleccion_existente")}
            >
              {leyendoSeleccion
                ? "Volver a construir el marco desde la base"
                : "¿Ya tienes una selección trabajada? Léela sin reconstruir el marco"}
            </PulsoButton>
          </div>
        ) : null}
      </Panel>

      {sourceMode === "dos_bases" && (
        <AvisoModulo tone="info" icon={Database}>
          Basta con la hoja de matrícula como base principal y la de cursos-horario como catálogo. La
          hoja de inscripciones solo hace falta si la base principal no trae curso y horario por estudiante.
        </AvisoModulo>
      )}

      <Panel
        className="cmv2-fuentes-panel"
        aria-labelledby="cmv2-fuentes-bases-titulo"
        title={<span id="cmv2-fuentes-bases-titulo">Bases declaradas</span>}
      >
        <div
          className="cmv2-fuentes-filas"
          aria-labelledby="cmv2-fuentes-bases-titulo"
          data-qa-geometry-group="calc-muestra/fuentes-bases"
          data-qa-geometry-contract="intrinsic"
        >
          {frameBindings.map((binding, index) => (
            <BaseUploadCard
              key={binding.id}
              variante="fila"
              binding={binding}
              index={index}
              isUploading={uploadingSourceId === binding.id}
              gated={sourceMode === "dos_bases" && binding.role === "catalogo_curso_horario" && !primaryLoaded}
              filasMotor={binding.role === "base_madre" || binding.role === "estudiantes" ? inputRows : 0}
              onUpload={(next, file) => void onSourceUpload(next, file)}
              onSheet={updateSheet}
            />
          ))}
        </div>
        {showCompat && (
          <AvisoModulo tone={compatOk ? "info" : "warn"} role="status" compact>
            {compatOk
              ? `Compatible: ${fmtInt(detectedRequired.length)} de ${fmtInt(requiredVariables.length)} variables requeridas detectadas. Confírmalas en Variables.`
              : `Por revisar: ${fmtInt(detectedRequired.length)} de ${fmtInt(requiredVariables.length)} variables requeridas detectadas. Faltan ${missingRequired
                  .map((row) => REQUIRED_SHORT_LABEL[row.role] ?? row.label.toLowerCase())
                  .join(", ")}; asígnalas en Variables.`}
          </AvisoModulo>
        )}
        {inspectedColumns.length > 0 ? (
          <div className="cmv2-fuentes-columnas">
            <span>Columnas detectadas</span>
            <span className="cmv2-fuente-chips">
              {columnasVisibles.map((columna) => <span key={columna}>{columna}</span>)}
              {columnasRestantes > 0 ? <span className="is-mas">y {fmtInt(columnasRestantes)} más</span> : null}
            </span>
          </div>
        ) : null}
      </Panel>

      <div className="cmv2-fuentes-par" data-qa-geometry-group="calc-muestra/fuentes-opcional-solicitud" data-qa-geometry-contract="intrinsic">
        {referenceBinding ? (
          <Panel
            className="cmv2-fuentes-panel"
            aria-labelledby="cmv2-fuentes-opcional-titulo"
            title={<span id="cmv2-fuentes-opcional-titulo">Fuente opcional: estudio anterior</span>}
          >
            {/* G44 · La base de un estudio ya aplicado se sube aquí, en su propio
                grupo, y no entra al marco.
                Datos aulas 2026-11-15, ítem 3: la tarjeta dice qué habilita,
                verificado en el código. Subirla agrega o reemplaza el estudio de
                referencia de Histórico (router_calc_muestra.R); al construir el
                marco la tasa de efectividad se sella desde Histórico
                (calc_muestra_aulas_sellar_efectividad) y sin estudios rige la
                calibración medida en otro estudio (.cm_efectividad_calibracion).
                El consecuente no se ve en esta pestaña, por eso se escribe. */}
            <dl className="cmv2-fuentes-habilita">
              <div>
                <dt>Tasa de efectividad</dt>
                <dd>Al construir el marco, el cálculo la toma de lo que rindieron las aulas de este estudio.</dd>
              </div>
              <div>
                <dt>Histórico</dt>
                <dd>Meta y cumplimiento del estudio, y el ranking de los cursos-horario que mejor rindieron.</dd>
              </div>
            </dl>
            {!referenceBinding.file_id && estudiosEnHistorico === 0 ? (
              <p className="cmv2-fuente-fila-nota">
                {tasaDeclarada != null
                  ? `Sin este archivo, el cálculo usa la tasa única que declaró el estudio (${Math.round(tasaDeclarada * 100)} %) y Histórico queda vacío.`
                  : "Sin este archivo, el cálculo usa una tasa medida en otro estudio y Histórico queda vacío."}
              </p>
            ) : null}
            <BaseUploadCard
              variante="fila"
              binding={referenceBinding}
              index={0}
              isUploading={uploadingSourceId === referenceBinding.id}
              gated={false}
              filasMotor={0}
              estudiosEnHistorico={estudiosEnHistorico}
              onUpload={(next, file) => void onSourceUpload(next, file)}
              onSheet={updateSheet}
            />
          </Panel>
        ) : null}
        {!leyendoSeleccion ? (
          <Panel
            className="cmv2-fuentes-panel"
            aria-labelledby="cmv2-fuentes-solicitud-titulo"
            title={<span id="cmv2-fuentes-solicitud-titulo">Solicitud de la base</span>}
          >
            <SolicitudDtiButton />
          </Panel>
        ) : null}
      </div>

      {leyendoSeleccion ? (
        <Panel className="cmv2-fuentes-panel">
          <EmptyState
            variant="inline"
            icon={<FileSpreadsheet size={18} />}
            title="Este modo lee una selección ya trabajada"
            hint="Sube la muestra y la agenda operativa: el marco no se reconstruye aquí; la lectura conserva la selección tal como fue diseñada."
          />
        </Panel>
      ) : (
        <Panel
          className="cmv2-fuentes-panel"
          aria-labelledby="cmv2-fuentes-marco-titulo"
          title={<span id="cmv2-fuentes-marco-titulo">Del archivo al marco</span>}
          actions={populationN > 0 ? <BadgeMotor estado="validado" /> : undefined}
        >
          <ol
            className="cmv2-fuentes-pasos"
            aria-label="Del archivo al marco"
            data-qa-geometry-group="calc-muestra/fuentes-pasos"
            data-qa-geometry-contract="equal"
          >
            {pasosMarco.map((paso, index) => (
              <li key={paso.id} data-listo={paso.listo || undefined} data-qa-geometry-member>
                {/* QA final, 9: el mismo recorrido con flechas del Mapa de Estudio. */}
                {index > 0 ? (
                  <span className="cmv2-fuentes-flecha" aria-hidden="true">
                    <ArrowRight size={14} />
                  </span>
                ) : null}
                {paso.texto}
              </li>
            ))}
          </ol>
          <div className="cmv2-fuentes-construir">
            <p className="cmv2-defi-build-hint">
              {readyToBuild
                ? "La lectura deduplica estudiantes, aplica los criterios de inclusión y deja cada exclusión auditada."
                : "Sube el archivo y elige una hoja compatible para habilitar la construcción."}
            </p>
            <button
              type="button"
              className="cmv2-primary"
              onClick={() => {
                setConstruyendo(true);
                void Promise.resolve(
                  onSourceBuild({ ...workspace, source_mode: sourceMode, source_bindings: frameBindings }),
                ).finally(() => setConstruyendo(false));
              }}
              disabled={!readyToBuild || construyendo || Boolean(uploadingSourceId)}
            >
              {construyendo && <Loader2 size={14} className="pulso-spin" />}
              {construyendo ? "Construyendo" : "Construir marco"}
            </button>
          </div>
        </Panel>
      )}
    </div>
  );
}
