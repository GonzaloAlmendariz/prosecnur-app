// =============================================================================
// shell/FormSwitcher.tsx — conmutador de formularios del toolbar
// =============================================================================
// Un proyecto puede alojar varios formularios (biblioteca multi-formulario).
// Este dropdown vive en el grupo `--document` del command bar y permite:
//   - ver el formulario activo (trigger con su nombre),
//   - saltar a cualquier otro formulario de la biblioteca, con cuántos hay y el
//     tope ("2 de 6"),
//   - agregar uno: en blanco, importado de un XLSForm o traducido de
//     SurveyMonkey. Es el único lugar para hacerlo desde el editor (decisión de
//     Gonzalo del 2026-12-02; el "+ ▾" de la banda se retiró),
//   - volver al hub ("Ver todos") sin perder la colección.
//
// Reusa el patrón de popover y las clases `.pulso-more-views-*` del command
// bar (mismo comportamiento de click-fuera / Escape que MoreViewsMenu).
// =============================================================================

import { useEffect, useRef, useState, type ReactNode } from "react";
import { Check, ChevronDown, Cloud, FileSpreadsheet, LayoutGrid, Plus, Upload } from "../../../vendor/lucide-react";
import type { LibraryEntry } from "../state/persistence";
import { EstadoVacio } from "../../../components/EstadoVacio";
import { PulsoButton } from "../../../components/PulsoButton";

export type FormSwitcherProps = {
  forms: LibraryEntry[];
  activeFormId: string | null;
  /** Nombre reactivo del formulario abierto — derivado del workbook vivo, así
   *  el label se refresca en cuanto cambia el `form_title` o se renombra. */
  activeName: string;
  /** `false` cuando el proyecto ya llegó al tope de formularios: las acciones
   *  de alta se deshabilitan y dicen por qué. */
  canCreate: boolean;
  /** Tope de formularios por proyecto, para el "2 de 6" del encabezado. */
  maxForms?: number;
  onSwitch: (id: string) => void;
  onNew: () => void;
  onImportXlsform?: () => void;
  onImportSurveyMonkey?: () => void;
  onViewAll: () => void;
};

export function FormSwitcher(props: FormSwitcherProps) {
  const [open, setOpen] = useState(false);
  const wrapperRef = useRef<HTMLDivElement | null>(null);

  useEffect(() => {
    if (!open) return;
    function onDocClick(e: MouseEvent) {
      if (!wrapperRef.current) return;
      if (!wrapperRef.current.contains(e.target as Node)) setOpen(false);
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

  // El label sale de `activeName` (derivado del workbook vivo en el page), no
  // del índice `forms` — que se refresca en diferido y dejaba el nombre stale
  // tras un rename hasta el siguiente render.
  const label = props.activeName;

  return (
    <div
      ref={wrapperRef}
      className={`pulso-more-views-wrapper pulso-xf-form-switcher${open ? " is-open" : ""}`}
    >
      <button
        type="button"
        // Mismo indicador que el contexto de los otros módulos (rótulo en versalitas y valor), ADR 0042.
        className="pulso-chrome-indicator is-accion pulso-xf-form-switcher-trigger"
        onClick={() => setOpen((v) => !v)}
        aria-haspopup="menu"
        aria-expanded={open}
        title={`${label}: cambiar de formulario o agregar otro`}
        aria-label={`Formulario activo: ${label}. Cambiar de formulario o agregar otro`}
      >
        <span className="pulso-xf-form-switcher-icono" aria-hidden="true">
          <FileSpreadsheet size={15} />
        </span>
        <span className="pulso-xf-form-switcher-texto">
          <small className="pulso-chrome-indicator-label">Formulario</small>
          <strong className="pulso-chrome-indicator-value pulso-xf-form-switcher-valor">
            <span className="pulso-xf-form-switcher-label">{label}</span>
          </strong>
        </span>
        <span className="pulso-xf-form-switcher-flecha" aria-hidden="true">
          <ChevronDown size={14} />
        </span>
      </button>
      {open && <MenuFormularios {...props} onCerrar={() => setOpen(false)} />}
    </div>
  );
}

/** El menú abierto: los formularios del proyecto, cómo agregar otro y la vuelta a la biblioteca. */
export function MenuFormularios({
  forms,
  activeFormId,
  canCreate,
  maxForms,
  onSwitch,
  onNew,
  onImportXlsform,
  onImportSurveyMonkey,
  onViewAll,
  onCerrar,
}: FormSwitcherProps & { onCerrar: () => void }) {
  const alta = (accion: () => void) => () => {
    onCerrar();
    accion();
  };
  return (
    <div className="pulso-more-views-menu pulso-xf-form-switcher-menu" role="menu">
      <span className="pulso-more-views-eyebrow pulso-xf-form-switcher-eyebrow">
        <span>Formularios del proyecto</span>
        {maxForms ? <span className="pulso-xf-form-switcher-cuenta" title={`El proyecto admite hasta ${maxForms} formularios.`}>{forms.length} de {maxForms} posibles</span> : null}
      </span>
      {forms.length === 0 && (
        <EstadoVacio icono={<FileSpreadsheet size={14} />} titulo="Todavía no hay otros formularios en este proyecto" />
      )}
      {forms.map((form) => {
        const isActive = form.id === activeFormId;
        return (
          <button
            key={form.id}
            type="button"
            role="menuitemradio"
            aria-checked={isActive}
            className={`pulso-more-views-item pulso-xf-form-switcher-item${isActive ? " is-active" : ""}`}
            // El nombre lo escribe el usuario y el item lo recorta con
            // elipsis cuando no cabe. Sin esto el resto del nombre no
            // existiría para nadie: recortar solo es legítimo si el texto
            // completo sigue alcanzable.
            title={form.source?.original_name
              ? `${form.name} (${form.source.original_name})`
              : form.name}
            onClick={() => {
              onCerrar();
              if (!isActive) onSwitch(form.id);
            }}
          >
            <span className="pulso-more-views-item-icon">
              {isActive ? <Check size={16} /> : <FileSpreadsheet size={16} />}
            </span>
            <span className="pulso-more-views-item-text">
              <strong>{form.name}</strong>
              {form.source?.original_name && <em>{form.source.original_name}</em>}
            </span>
          </button>
        );
      })}
      <div className="pulso-xf-form-switcher-divider" aria-hidden="true" />
      {canCreate ? null : (
        <div className="pulso-xf-form-switcher-limite" role="note">
          <p>{forms.length} de {maxForms ?? forms.length} formularios. Elimina uno para agregar otro.</p>
          <PulsoButton variant="secondary" size="sm" onClick={alta(onViewAll)}>Ir a la biblioteca</PulsoButton>
        </div>
      )}
      <ItemMenu
        icono={<Plus size={16} />}
        titulo="Nuevo formulario"
        detalle="Vacío, pregunta por pregunta"
        habilitado={canCreate}
        onClick={alta(onNew)}
      />
      {onImportXlsform ? (
        <ItemMenu
          icono={<Upload size={16} />}
          titulo="Importar XLSForm"
          detalle="Desde un archivo .xlsx"
          habilitado={canCreate}
          onClick={alta(onImportXlsform)}
        />
      ) : null}
      {onImportSurveyMonkey ? (
        <ItemMenu
          icono={<Cloud size={16} />}
          titulo="Traducir de SurveyMonkey"
          detalle="Desde una encuesta de esa cuenta"
          habilitado={canCreate}
          onClick={alta(onImportSurveyMonkey)}
        />
      ) : null}
      <div className="pulso-xf-form-switcher-divider" aria-hidden="true" />
      <ItemMenu
        icono={<LayoutGrid size={16} />}
        titulo="Ver todos"
        detalle="Biblioteca del proyecto"
        habilitado
        onClick={alta(onViewAll)}
      />
    </div>
  );
}

function ItemMenu({ icono, titulo, detalle, habilitado, onClick }: {
  icono: ReactNode;
  titulo: string;
  detalle: string;
  habilitado: boolean;
  onClick: () => void;
}) {
  return (
    <button
      type="button"
      role="menuitem"
      className="pulso-more-views-item pulso-xf-form-switcher-item"
      disabled={!habilitado}
      aria-disabled={!habilitado}
      onClick={() => {
        if (habilitado) onClick();
      }}
    >
      <span className="pulso-more-views-item-icon">{icono}</span>
      <span className="pulso-more-views-item-text">
        <strong>{titulo}</strong>
        <em>{detalle}</em>
      </span>
    </button>
  );
}
