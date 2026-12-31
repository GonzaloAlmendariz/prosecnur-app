// =============================================================================
// shell/editorHeaderStatus.ts — el estado que la cabecera del editor anuncia
// =============================================================================
// U10: la cabecera decía «Sin avisos» en verde mientras la tarjeta del mismo
// formulario decía «Lógica: revisión necesaria». Eran dos fuentes: la cabecera
// solo miraba los diagnósticos del workbook y la tarjeta la publicación que
// devuelve el backend. Aquí se juntan con una precedencia fija:
//
//   1. un diagnóstico de nivel `error` (lo que se arregla en el editor);
//   2. una corrección que el backend exige para publicar;
//   3. un paso pendiente (confirmar la lógica) — aviso, no error;
//   4. avisos e informaciones del workbook;
//   5. la lógica declarada fuera de Prosecnur — neutro, informa dónde quedó;
//   6. «Sin avisos», solo si no queda nada de lo anterior.
//
// Con la lógica declarada fuera (`external_declared`) la cabecera nunca pide
// revisar la lógica, aunque la publicación cargada sea anterior a declararla.
//
// El backend sigue siendo la autoridad de la publicación: esto solo decide qué
// se pinta, sin estado propio.
// =============================================================================

import type { XlsformFormPublication } from "../../../api/xlsformEditor";
import type { XlsformFormSource } from "../../../api/multiIntegrado";
import { leerLogicaExterna, type LogicaExterna } from "../../../api/xlsformLogicaExterna";
import { CONSECUENCIA_LOGICA_EXTERNA, rotuloLogicaExterna } from "./logicaExternaModel";
import type { BuilderDiagnostic } from "../types";
import { getFormPublicationView } from "./formPublicationView";
import { cuentaComoAviso } from "./avisosDelFormulario";
import { fusionarDiagnosticos } from "../parsing/diagnostics";

export type EditorHeaderTone = "ok" | "neutral" | "info" | "warn" | "error";

export type EditorHeaderStatus = {
  tone: EditorHeaderTone;
  label: string;
  title: string;
  /** Diagnósticos `error` del workbook: el número de «N errores». El Resumen repite este mismo. */
  errorCount: number;
  /** Advertencias del workbook (`warn`): las que el Resumen repite. Las notas no cuentan. */
  avisoCount: number;
  /** Notas que describen cómo se comporta una fila ("Obligatoria solo cuando se muestra"): se listan aparte. */
  notaCount: number;
  /** El paso de publicación pendiente que se resuelve revisando la lógica. */
  logicStepPending: boolean;
  /** La lógica y la limpieza se declararon hechas fuera de Prosecnur. */
  logicaExterna: LogicaExterna | null;
  /** Correcciones que el backend exige y que no son diagnósticos locales. */
  publicationErrors: Array<{ id: string; title: string; detail: string; rowIndex?: number }>;
  /**
   * La revisión completa del formulario: los diagnósticos y las correcciones de la publicación, cada problema una
   * sola vez (F13/F14 de la auditoría, 2026-12-09). La lista del aviso de la cabecera y la de Editor XLSForm salen
   * de aquí, así las tres superficies cuentan lo mismo.
   */
  revision: BuilderDiagnostic[];
};

/**
 * Red de seguridad: la `publication` llega del índice del backend y puede no
 * estar cargada todavía (recién importado, recién creado). La procedencia del
 * formulario ya dice si la lógica espera confirmación; con eso basta para no
 * anunciar «Sin avisos».
 */
export function sourceLogicPending(source: XlsformFormSource | null | undefined): boolean {
  if (!source) return false;
  if (source.logic_confirmed_at) return false;
  if (leerLogicaExterna(source)) return false;
  return source.logic_status === "pending_manual_confirmation";
}

export function deriveEditorHeaderStatus(
  diagnostics: BuilderDiagnostic[],
  publication: XlsformFormPublication | null | undefined,
  source?: XlsformFormSource | null,
  /** Sin preguntas todavía: lo que falta de los ajustes no se anuncia en rojo (F18 de la auditoría, 2026-12-09). */
  opciones: { vacio?: boolean; revisionAlDia?: boolean } = {},
): EditorHeaderStatus {
  const view = publication ? getFormPublicationView(publication) : null;
  const blockers = view?.blockers ?? [];
  const logicaExterna = leerLogicaExterna(source);
  const logicStepPending = !logicaExterna
    && (blockers.some((b) => b.kind === "step") || sourceLogicPending(source));
  // Las correcciones de la publicación son los mismos diagnósticos del servidor que la validación en vivo, con sus
  // ids ("name-duplicate-x", "select-missing-list-3-y"): pasan por la misma fusión que el editor ya usa con esa
  // validación, así "Nombre duplicado" y "El nombre interno está repetido" no se listan dos veces.
  // Una revisión anterior a la última edición no anuncia correcciones: el error sale si sigue tras guardar (ítem 82).
  const remotos: BuilderDiagnostic[] = opciones.revisionAlDia === false ? [] : blockers
    .filter((b) => b.kind === "error")
    .map((b) => ({ id: b.id, level: "error", title: b.title, detail: b.detail, rowIndex: b.rowIndex }));
  const revision = fusionarDiagnosticos(diagnostics, remotos, undefined, { bloqueos: true });
  const soloRemotos = revision.slice(diagnostics.length);
  const propios = revision.slice(0, diagnostics.length);
  const publicationErrors = soloRemotos.map((b) => ({ id: b.id, title: b.title, detail: b.detail, rowIndex: b.rowIndex }));

  // Un pendiente de la pregunta abierta sigue siéndolo aunque la última publicación lo cuente como corrección.
  const errorCount = propios.filter((d) => d.level === "error" && !d.pendiente).length;
  const pendientes = propios.filter((d) => d.pendiente).length;
  const avisos = propios.filter(cuentaComoAviso);
  const warnCount = avisos.filter((d) => d.level === "warn").length;
  const infoCount = avisos.filter((d) => d.level === "info").length;
  const total = avisos.length;
  const notaCount = propios.filter((d) => d.nota).length;

  const base = { logicStepPending, logicaExterna, publicationErrors, errorCount, avisoCount: warnCount, notaCount, revision };
  // Un solo número de lo que impide publicar: el de la cabecera, el del aviso y el de Editor XLSForm.
  const impiden = errorCount + publicationErrors.length;

  // Un formulario recién creado abría con "1 error" en rojo (falta el ID) antes de que nadie escribiera nada. Mientras no
  // tenga preguntas y lo único pendiente sean los ajustes, la cabecera queda neutra; la lista sigue diciendo qué falta.
  const soloAjustes = revision.every((d) => d.level !== "error" || d.id.startsWith("settings-") || d.id === "no_substantive_questions");
  if (opciones.vacio && soloAjustes && !logicStepPending) {
    return {
      ...base,
      tone: "neutral",
      label: "Formulario vacío",
      title: "Todavía no tiene preguntas. El título y el ID se revisan cuando tenga contenido.",
    };
  }
  if (errorCount > 0) {
    return {
      ...base,
      tone: "error",
      // «error» y no «sin resolver»: el Resumen cuenta tareas «pendientes» y las dos cifras no se confundan (S14).
      label: `${impiden} ${impiden === 1 ? "error" : "errores"}`,
      title: `${impiden} ${impiden === 1 ? "problema impide" : "problemas impiden"} publicar`,
    };
  }
  if (publicationErrors.length > 0) {
    const n = publicationErrors.length;
    return {
      ...base,
      tone: "error",
      label: n === 1 ? "1 corrección pendiente" : `${n} correcciones pendientes`,
      title: n === 1 ? "Falta 1 corrección para publicar" : `Faltan ${n} correcciones para publicar`,
    };
  }
  if (logicStepPending) {
    return {
      ...base,
      tone: "warn",
      label: "Revisa la lógica",
      title: "Falta confirmar la lógica para publicar una revisión",
    };
  }
  if (warnCount > 0 || infoCount > 0) {
    return {
      ...base,
      tone: warnCount > 0 ? "warn" : "info",
      label: `${total} aviso${total === 1 ? "" : "s"}`,
      title: `${total} ${total === 1 ? "sugerencia" : "sugerencias"} (${warnCount} a revisar)`,
    };
  }
  if (pendientes > 0) {
    return {
      ...base,
      tone: "info",
      label: `${pendientes} ${pendientes === 1 ? "pendiente" : "pendientes"}`,
      title: "Falta completar la pregunta abierta",
    };
  }
  // Sin avisos pero con notas: no es la buena noticia en verde (las notas siguen en el popover), solo que nada pide
  // revisión.
  if (notaCount > 0 && !logicaExterna) {
    return {
      ...base,
      tone: "info",
      label: "Sin avisos",
      title: `Nada por revisar; ${notaCount} ${notaCount === 1 ? "nota" : "notas"} sobre cómo se comportan las preguntas`,
    };
  }
  if (logicaExterna) {
    return {
      ...base,
      tone: "neutral",
      label: rotuloLogicaExterna(logicaExterna),
      title: CONSECUENCIA_LOGICA_EXTERNA,
    };
  }
  return {
    ...base,
    tone: "ok",
    label: "Sin avisos",
    title: "Todo en orden — no hay sugerencias ni pasos pendientes",
  };
}
