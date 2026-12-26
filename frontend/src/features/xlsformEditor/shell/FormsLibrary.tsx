// =============================================================================
// shell/FormsLibrary.tsx — "Espacio de formularios" del proyecto
// =============================================================================
// Homepage del editor cuando no hay workbook abierto, y el ÚNICO. Es una sola
// composición para 0..MAX_FORMS formularios:
//
//   encabezado fijo  →  grilla de celdas iguales  →  pie fijo
//
// **El marco no depende de los datos.** Con cero formularios y con seis se ven
// el mismo encabezado, la misma grilla y el mismo pie; lo único que cambia es
// qué celdas hay dentro. La celda de creación (AddFormCard) mide lo mismo que
// una tarjeta de formulario y está en el mismo sitio, así que crear el primero
// no reconstruye la pantalla: solo aparece una celda al lado.
//
// Esto es C2 del Contrato de Superficie, y es la corrección de fondo del
// "carga uno y luego otro homepage". Antes había cuatro composiciones: el
// estado vacío traía un hero que ocupaba la fila entera, un pie expandido y un
// diagrama de cuatro pasos; el poblado, celdas compactas y pie breve. Pasar de
// cero a uno cambiaba la superficie entera, no su contenido.
//
// Los dos estados de sistema —`loading` y `loadFailed`— no son excepciones a
// esa regla: conservan el mismo marco y solo sustituyen las celdas por
// placeholders o anteponen un aviso. Nunca afirman el vacío sin saberlo.
//
// Las métricas de cada tarjeta se calculan sobre el workbook en localStorage
// (loadForm) — el endpoint list del backend es liviano a propósito y no trae
// workbooks. Si un formulario no tiene copia local (existe solo en el .pulso
// de otra máquina), la tarjeta muestra ceros sin romper.
// =============================================================================

import { useMemo, type MouseEvent, type ReactNode } from "react";
import { Layers, Lock, TriangleAlert } from "../../../vendor/lucide-react";
import type { XlsformFormPublication } from "../../../api/client";
import type { LlaveDelCaso } from "../../../api/xlsformEditor";
import { campanasDeFuente } from "../../../api/xlsformCampanas";
import { AddFormCard } from "./AddFormCard";
import { CampanaComplementariaDialog } from "./CampanaComplementariaDialog";
import { admiteCampana, encuestaPrincipalDe } from "./campanaComplementariaModel";
import { useCampanaComplementariaPanel } from "./useCampanaComplementariaPanel";
import type { AccionesLogicaExterna } from "./useLogicaExterna";
import { FormCard, type ActorCatalogStatus } from "./FormCard";
import { avisosDelFormulario } from "./avisosDelFormulario";
import { computeFormMetrics, type FormCardMetrics } from "./formCardMetrics";
import { computeHomeSlots } from "./homeSlots";
import type { InstrumentActorOption } from "./actorAssignmentModel";
import {
  loadForm,
  MAX_FORMS,
  type LibraryEntry,
  type ProjectScope,
} from "../state/persistence";
import "../styles/xfHome";
import { useFormulariosDelEstudio } from "../../formulariosConexion/useFormulariosDelEstudio";

export type FormsLibraryProps = {
  forms: LibraryEntry[];
  activeFormId: string | null;
  /** Scope del proyecto — necesario para leer los workbooks locales (métricas). */
  scope: ProjectScope;
  onOpen: (id: string) => void;
  onDelete: (id: string) => void;
  onRename: (id: string, name: string) => void;
  onNewBlank: () => void;
  onImportXls: () => void;
  onImportSurveyMonkey: () => void;
  onDuplicate?: (id: string) => void;
  onVersionAnterior?: (id: string) => void;
  publications: Record<string, XlsformFormPublication>;
  /** La llave del caso que declaró Material de campo: su ausencia cuenta como aviso, igual que en la cabecera. */
  llaveDelCaso?: LlaveDelCaso | null;
  publishingFormId: string | null;
  confirmingLogicFormId: string | null;
  publicationErrors: Record<string, string>;
  onPublish: (id: string) => void;
  onConfirmLogic: (id: string) => void;
  actorOptions: InstrumentActorOption[];
  onActorChange: (id: string, actorKey: string) => void;
  actorCatalogStatus?: ActorCatalogStatus;
  assigningActorFormId?: string | null;
  resumeBanner?: ReactNode;
  /** El índice del proyecto todavía no contestó: se pinta el espacio en carga. */
  loading?: boolean;
  /** El índice no se pudo leer. Sin formularios locales no sabemos si hay. */
  loadFailed?: boolean;
  onRetryLoad?: () => void;
  /**
   * Se declaró o quitó una campaña complementaria (ADR 0101): hay que releer
   * el índice del backend. Sin él la biblioteca no ofrece campañas.
   */
  onCampaignsChanged?: () => void;
  /** Declarar o deshacer «la lógica y la limpieza se hicieron fuera». */
  logicaExterna?: AccionesLogicaExterna;
};

export function FormsLibrary({
  forms,
  activeFormId,
  scope,
  onOpen,
  onDelete,
  onRename,
  onNewBlank,
  onImportXls,
  onImportSurveyMonkey,
  onDuplicate,
  onVersionAnterior,
  publications,
  llaveDelCaso = null,
  publishingFormId,
  confirmingLogicFormId,
  publicationErrors,
  onPublish,
  onConfirmLogic,
  actorOptions,
  onActorChange,
  actorCatalogStatus = "ready",
  assigningActorFormId = null,
  resumeBanner,
  loading = false,
  loadFailed = false,
  onRetryLoad,
  onCampaignsChanged,
  logicaExterna,
}: FormsLibraryProps) {
  const campana = useCampanaComplementariaPanel();
  // Uso y proyecto en Kobo de cada formulario: una sola lectura para toda la biblioteca. Se relee cuando cambia
  // la lista (un formulario nuevo nace como encuesta).
  const conexiones = useFormulariosDelEstudio(forms.map((entry) => entry.id).join("|"));
  const formularioCampana = campana.formId
    ? forms.find((entry) => entry.id === campana.formId && admiteCampana(entry.source)) ?? null
    : null;
  // Métricas por formulario, calculadas sobre el workbook local. Se recomputa
  // cuando cambia la identidad del array `forms` (cada save reemite el índice).
  const metricsById = useMemo(() => {
    const map = new Map<string, FormCardMetrics>();
    for (const entry of forms) {
      const snap = loadForm(scope, entry.id);
      const local = computeFormMetrics(snap?.workbook ?? null);
      // Si el workbook aún no está en esta máquina (formulario no abierto),
      // computeFormMetrics da 0/0: caemos a los conteos que calculó el backend
      // sobre el .pulso (entry.nQuestions/nSections) para no mostrar tarjetas
      // "vacías" que en realidad tienen contenido.
      const metrics =
        local.questions > 0 || local.sections > 0
          ? local
          : {
              questions: entry.nQuestions ?? local.questions,
              sections: entry.nSections ?? local.sections,
            };
      map.set(entry.id, metrics);
    }
    return map;
  }, [forms, scope]);

  // Avisos de cada tarjeta, contados como en la cabecera del editor (misma fusión, misma cifra).
  const avisosById = useMemo(() => {
    const map = new Map<string, ReturnType<typeof avisosDelFormulario>>();
    for (const entry of forms) {
      map.set(entry.id, avisosDelFormulario(loadForm(scope, entry.id)?.workbook, publications[entry.id]?.warnings ?? [], llaveDelCaso));
    }
    return map;
  }, [forms, scope, publications, llaveDelCaso]);

  const slots = computeHomeSlots(forms.length);
  // `empty` ya no gobierna la composición: no hay hero ni diagrama que
  // encender. Sobrevive solo para el subtítulo, y sigue sin afirmarse mientras
  // el índice no contestó o falló — decir "no tienes formularios" sin saberlo
  // era la otra cara del doble homepage.
  const unknown = loading || (loadFailed && slots.empty);
  const empty = !unknown && slots.empty;
  const { count, atLimit, canCreate, ghostSlots } = slots;

  // U1: el «+» expande «¿Cómo quieres empezar?» en su sitio, que con seis
  // celdas cae bajo el pliegue. Se escucha por delegación porque la celda de
  // creación no avisa al expandirse: tras pintar, se lleva a la vista y el foco
  // pasa a la primera vía.
  function onSlotsClick(event: MouseEvent<HTMLDivElement>) {
    const target = event.target instanceof Element ? event.target : null;
    if (!target?.closest(".pulso-xf-home-add--tile")) return;
    const slotsEl = event.currentTarget;
    requestAnimationFrame(() => {
      const expandida = slotsEl.querySelector<HTMLElement>(".pulso-xf-home-add--expanded");
      if (!expandida) return;
      const reducido = window.matchMedia?.("(prefers-reduced-motion: reduce)").matches ?? false;
      expandida.scrollIntoView({ block: "nearest", behavior: reducido ? "auto" : "smooth" });
      expandida.querySelector<HTMLElement>(".pulso-xf-home-action")?.focus({ preventScroll: true });
    });
  }

  return (
    <section
      className={`pulso-xf-home${loading ? " is-loading" : ""}`}
      aria-label="Espacio de formularios del proyecto"
      aria-busy={loading || undefined}
      data-audit-ready={loading ? "false" : "true"}
    >
      <header className="pulso-xf-home-head">
        <div className="pulso-xf-home-head-text">
          <span className="pulso-xf-home-eyebrow">
            <Layers size={13} /> Espacio de trabajo
          </span>
          <h2 className="pulso-xf-home-title">Espacio de formularios</h2>
          <p className="pulso-xf-home-subtitle">
            {loading
              ? "Abriendo los formularios de este proyecto…"
              : unknown
                ? "No pudimos leer los formularios de este proyecto."
                : empty
                  ? "Diseña, importa o traduce hasta seis formularios en paralelo dentro de este proyecto."
                  : "Abre uno para seguir editándolo o crea otro. Puedes tener hasta seis formularios en paralelo en este proyecto."}
          </p>
        </div>
      </header>

      {resumeBanner ? <div className="pulso-xf-home-resume">{resumeBanner}</div> : null}

      {loadFailed && !loading ? (
        <p className="pulso-xf-home-load-error" role="alert">
          <TriangleAlert size={13} aria-hidden="true" />
          <span>
            No pudimos leer la biblioteca del proyecto
            {slots.empty
              ? ". Puede tener formularios que todavía no se ven aquí."
              : ". Se muestran los formularios guardados en este equipo."}
          </span>
          {onRetryLoad ? (
            <button type="button" className="pulso-xf-home-load-retry" onClick={onRetryLoad}>
              Reintentar
            </button>
          ) : null}
        </p>
      ) : null}

      {loading ? (
        <div className="pulso-xf-home-slots" data-slot-count={0} aria-hidden="true">
          {[0, 1].map((i) => (
            <span key={`skeleton-${i}`} className="pulso-xf-home-slot-skeleton" />
          ))}
        </div>
      ) : (
      <div
        className="pulso-xf-home-slots"
        data-slot-count={count}
        data-qa-geometry-group="xlsform-home-slots"
        data-qa-geometry-contract="equal"
        data-clic-delegado="observa el clic de Agregar formulario para traer la tarjeta abierta a la vista"
        onClick={onSlotsClick}
      >
        {forms.map((entry) => (
          <FormCard
            key={entry.id}
            entry={entry}
            metrics={metricsById.get(entry.id) ?? { questions: 0, sections: 0 }}
            isActive={entry.id === activeFormId}
            onOpen={onOpen}
            onRename={onRename}
            onDelete={onDelete}
            onDuplicate={onDuplicate}
            onVersionAnterior={onVersionAnterior}
            publication={publications[entry.id] ?? null}
            avisos={avisosById.get(entry.id)?.avisos}
            notas={avisosById.get(entry.id)?.notas}
            isPublishing={publishingFormId === entry.id}
            isConfirmingLogic={confirmingLogicFormId === entry.id}
            publicationError={publicationErrors[entry.id]}
            onPublish={onPublish}
            onConfirmLogic={onConfirmLogic}
            actorOptions={actorOptions}
            onActorChange={onActorChange}
            actorCatalogStatus={actorCatalogStatus}
            isAssigningActor={assigningActorFormId === entry.id}
            onAddCampaign={onCampaignsChanged ? campana.abrirPara : undefined}
            onCampaignsChanged={onCampaignsChanged ? () => onCampaignsChanged() : undefined}
            logicaExterna={logicaExterna}
            conexion={conexiones.porId.get(entry.id)}
            onConexionCambio={conexiones.recargar}
          />
        ))}

        {/* Una sola celda de creación, idéntica con 0 o con 5 formularios. Ya
            no necesita `key` por variante: no hay variante que la remonte. */}
        {canCreate && (
          <AddFormCard
            onNewBlank={onNewBlank}
            onImportXls={onImportXls}
            onImportSurveyMonkey={onImportSurveyMonkey}
          />
        )}

        {Array.from({ length: ghostSlots }).map((_, i) => (
          <span
            key={`ghost-${i}`}
            className="pulso-xf-home-slot-ghost"
            aria-hidden="true"
          />
        ))}
      </div>
      )}

      {atLimit && !loading && (
        <p className="pulso-xf-home-limit-note" role="note">
          <Lock size={13} aria-hidden="true" />
          Límite de {MAX_FORMS} formularios por proyecto. Elimina uno para crear
          otro.
        </p>
      )}

      {/* Pie único: mismo texto y mismo alto siempre. Antes crecía en el
          estado vacío para alojar el diagrama de cuatro pasos. */}
      {loading ? null : (
        <footer className="pulso-xf-home-guide is-compact">
          <span className="pulso-xf-home-guide-eyebrow">Cómo funciona</span>
          <p className="pulso-xf-home-guide-copy">
            Cada formulario se publica como una revisión estable para Procesamiento. Antes, revisa su
            lógica; el público que responde es opcional y ayuda a reconocer la base.
          </p>
        </footer>
      )}

      {/* Un solo diálogo para la biblioteca; el `foco` de la dirección dice
          sobre qué formulario se abre. Sin un formulario de SurveyMonkey que
          lo respalde, la dirección no pinta nada. */}
      {onCampaignsChanged && formularioCampana ? (
        <CampanaComplementariaDialog
          abierto={campana.abierto}
          formId={formularioCampana.id}
          formName={formularioCampana.name}
          encuestaPrincipal={encuestaPrincipalDe(formularioCampana.source)}
          encuestaPrincipalTitulo={formularioCampana.source?.survey_title ?? null}
          onImportarComoFormulario={() => {
            campana.cerrar();
            onImportSurveyMonkey();
          }}
          importarBloqueadoPor={canCreate
            ? null
            : `Límite de ${MAX_FORMS} formularios: elimina uno para importar.`}
          campanasDeclaradas={campanasDeFuente(formularioCampana.source).map((c) => c.survey_id)}
          panelProps={campana.props}
          onCerrar={campana.cerrar}
          onDeclarada={() => {
            campana.cerrar();
            onCampaignsChanged();
          }}
        />
      ) : null}
    </section>
  );
}
