// =============================================================================
// shell/ExportMenu.tsx — acción primaria de la banda: Exportar, con sus ajustes
// =============================================================================
// Antes la banda tenía un segmentado relleno «Kobo / ODK | Prosecnur» al lado
// de «Exportar .xlsx» y un botón «Documento» suelto: tres controles para una
// sola intención (sacar el instrumento) y dos de ellos en púrpura compitiendo
// con la acción principal. Ahora hay un único botón primario y un desplegable
// pegado a él con el destino del archivo y la salida impresa.
//
//   [ ⤓ Exportar .xlsx | ▾ ]  →  Destino: (•) Kobo / ODK  ( ) Prosecnur
//                                Documento impreso (PDF o Word)
//
// El resultado del export (ADR 0133) es el contenedor del kit de entregables,
// anclado bajo el botón: el avance, el archivo listo o el fallo.
// =============================================================================

import { useEffect, useRef, useState } from "react";
import { ContenedorEntregable } from "../../../components/entregables/ContenedorEntregable";
import type { EstadoGeneracion } from "../../../components/entregables/tipos";
import { BookOpen, Check, ChevronDown, Download, FileText } from "../../../vendor/lucide-react";
import type { FormatoLibroCodigos } from "../../../api/formulariosIngesta";
import "../entregas/entregas.css";

export type ExportMenuProps = {
  includeAppColumns: boolean;
  onIncludeAppColumnsChange: (next: boolean) => void;
  onExport: () => void;
  onOpenDocument: () => void;
  /** Libro de códigos del formulario (variables, opciones y reglas) en Excel o Word. */
  onExportLibroCodigos?: (formato: FormatoLibroCodigos) => void;
  disabled: boolean;
  /** El export del XLSForm en el contenedor del kit; sin él, no se pinta nada bajo el botón. */
  entrega?: { estado: EstadoGeneracion; cerrar: () => void };
  /** El formulario tiene una revisión publicada: solo entonces se avisa lo que no viaja en el .xlsx (D12). */
  conRevisionPublicada?: boolean;
};

/** Al pie del XLSForm listo: lo que no viaja en el archivo (antes, en el panel "XLSForm listo"). */
export const NOTA_DEL_XLSX = "La revisión publicada, el público asignado y la confirmación metodológica quedan en el proyecto .pulso y no viajan en el .xlsx.";

const TARGETS = [
  {
    key: "kobo",
    appColumns: false,
    label: "Kobo / ODK",
    description: "XLSForm estándar, listo para subir a Kobo u ODK.",
  },
  {
    key: "prosecnur",
    appColumns: true,
    label: "Prosecnur",
    description: "Conserva la hoja paper, la hoja diagnostico y las columnas paper_*.",
  },
] as const;

// El libro de códigos sale del formulario, antes del campo: cada variable con su pregunta, opciones y reglas.
const LIBRO_CODIGOS: readonly { formato: FormatoLibroCodigos; label: string; description: string }[] = [
  { formato: "xlsx", label: "Excel", description: "Una fila por variable y una hoja con las opciones de cada lista." },
  { formato: "docx", label: "Word", description: "Una tabla por sección, para entregar con el cuestionario." },
];

export function ExportMenu({
  includeAppColumns,
  onIncludeAppColumnsChange,
  onExport,
  onOpenDocument,
  onExportLibroCodigos,
  disabled,
  entrega,
  conRevisionPublicada = false,
}: ExportMenuProps) {
  const [open, setOpen] = useState(false);
  const wrapperRef = useRef<HTMLDivElement | null>(null);

  useEffect(() => {
    if (!open) return;
    function onDocClick(e: MouseEvent) {
      if (!wrapperRef.current?.contains(e.target as Node)) setOpen(false);
    }
    function onEsc(e: KeyboardEvent) {
      if (e.key === "Escape") setOpen(false);
    }
    document.addEventListener("mousedown", onDocClick);
    document.addEventListener("keydown", onEsc);
    return () => {
      document.removeEventListener("mousedown", onDocClick);
      document.removeEventListener("keydown", onEsc);
    };
  }, [open]);

  const target = includeAppColumns ? TARGETS[1] : TARGETS[0];

  return (
    <div ref={wrapperRef} className={`pulso-more-views-wrapper pulso-xf-export-split${open ? " is-open" : ""}`}>
      <button
        type="button"
        className="pulso-primary pulso-xlsform-toolbar-button pulso-xf-export-main"
        onClick={onExport}
        disabled={disabled}
        title={`Exportar el XLSForm para ${target.label}`}
      >
        <Download size={14} aria-hidden="true" />
        <span>Exportar</span>
        <span className="pulso-xf-cmd-label">.xlsx</span>
      </button>
      <button
        type="button"
        className="pulso-primary pulso-xf-export-caret"
        onClick={() => setOpen((v) => !v)}
        aria-haspopup="menu"
        aria-expanded={open}
        aria-label={`Opciones de exportación (destino: ${target.label})`}
        title="Destino del archivo y documento impreso"
        disabled={disabled}
      >
        <ChevronDown size={13} aria-hidden="true" />
      </button>
      {open && (
        <div className="pulso-more-views-menu pulso-xf-export-menu" role="menu">
          <span className="pulso-more-views-eyebrow">Destino del .xlsx</span>
          {TARGETS.map((item) => {
            const checked = item.appColumns === includeAppColumns;
            return (
              <button
                key={item.key}
                type="button"
                role="menuitemradio"
                aria-checked={checked}
                className={`pulso-more-views-item${checked ? " is-active" : ""}`}
                onClick={() => {
                  onIncludeAppColumnsChange(item.appColumns);
                  setOpen(false);
                }}
              >
                <span className="pulso-more-views-item-icon">
                  {checked ? <Check size={15} /> : null}
                </span>
                <span className="pulso-more-views-item-text">
                  <strong>{item.label}</strong>
                  <em>{item.description}</em>
                </span>
              </button>
            );
          })}
          <span className="pulso-more-views-eyebrow">Versión impresa</span>
          <button
            type="button"
            role="menuitem"
            className="pulso-more-views-item"
            onClick={() => {
              setOpen(false);
              onOpenDocument();
            }}
          >
            <span className="pulso-more-views-item-icon">
              <FileText size={15} />
            </span>
            <span className="pulso-more-views-item-text">
              <strong>Documento</strong>
              <em>Configurar y exportar el cuestionario impreso (PDF o Word).</em>
            </span>
          </button>
          {onExportLibroCodigos ? (
            <>
              <span className="pulso-more-views-eyebrow">Libro de códigos</span>
              {LIBRO_CODIGOS.map((item) => (
                <button
                  key={item.formato}
                  type="button"
                  role="menuitem"
                  className="pulso-more-views-item"
                  onClick={() => {
                    setOpen(false);
                    onExportLibroCodigos(item.formato);
                  }}
                >
                  <span className="pulso-more-views-item-icon">
                    <BookOpen size={15} />
                  </span>
                  <span className="pulso-more-views-item-text">
                    <strong>{item.label}</strong>
                    <em>{item.description}</em>
                  </span>
                </button>
              ))}
            </>
          ) : null}
        </div>
      )}
      {entrega && (
        <ContenedorEntregable
          estado={entrega.estado}
          forma="anclada"
          onCerrar={entrega.cerrar}
          // D12 (capacitación 2026-12-03): un formulario nuevo no tiene revisión publicada, público ni confirmación;
          // el aviso solo va cuando hay algo que se queda en el proyecto.
          pie={entrega.estado.fase === "lista" && conRevisionPublicada ? <p className="xf-entrega-avisos">{NOTA_DEL_XLSX}</p> : undefined}
        />
      )}
    </div>
  );
}
