import { fechaDelDia, haceCuanto } from "../../lib/tiempoRelativo";
import type { DisenoEstudioSourceState, ProjectOverview } from "../../api/client";
import type { ProsecnurModuleMeta } from "../../lib/modules";
import { resumenDelInicio } from "../recopiladores/campanas/resumenDelInicio";
import {
  avanceDelHome,
  baseDelAvance,
  casosPorRevisar,
  corteSinLeer,
  estaRegenerando,
  lineaDelAvance,
  rezagado,
  type HechosDeMonitoreo,
} from "./lecturaDeMonitoreo";
import { enumerar } from "../../lib/enumerar";

export type ModuleStatusState = DisenoEstudioSourceState;

export type ModuleProgressStep = {
  label: string;
  state: "done" | "current" | "pending";
};

export type ModuleCardViz =
  | { kind: "phases"; done: number; total: number; labels: string[] }
  | { kind: "stat"; value: string; label: string }
  | {
      kind: "progress";
      current: number;
      total: number;
      display: string;
      label: string;
      steps?: ModuleProgressStep[];
    };

export type ModuleCardFact = { label: string; value: string };

export type ModuleCardView = {
  state: ModuleStatusState;
  statusLabel: string;
  viz: ModuleCardViz;
  sub: string;
  facts: ModuleCardFact[];
  action: { label: string; route: string };
  /** Hace que la actividad/decisión actual preceda visualmente a la cifra. */
  emphasis?: "activity";
  alert?: string | null;
  /** Lectura del backend sobre el estado del módulo (overview.modules[].summary). */
  summary?: string;
  /** Descripción según el tipo de estudio; sin ella va la del manifiesto (`module.tagline`). */
  tagline?: string;
};

export type ProcState = {
  done: number;
  total: number;
  /** Sub-salidas de Analítica generadas (codebook, frecuencias, cruces, …) de un total. */
  analiticaDone: number;
  analiticaTotal: number;
  ppt: boolean;
  word: boolean;
};

const PROCESSING_STEPS = [
  { label: "Carga", route: "/carga" },
  { label: "Validación", route: "/validacion" },
  { label: "Codificación", route: "/codificacion" },
  { label: "Analítica", route: "/analitica" },
  { label: "Gráficos", route: "/graficos" },
] as const;

type CalendarDate = { year: number; month: number; day: number };

function calendarDateFromIso(value: string): CalendarDate | null {
  const match = /^(\d{4})-(\d{2})-(\d{2})/.exec(value);
  if (!match) return null;
  const calendar = {
    year: Number(match[1]),
    month: Number(match[2]),
    day: Number(match[3]),
  };
  const probe = new Date(Date.UTC(calendar.year, calendar.month - 1, calendar.day));
  if (
    probe.getUTCFullYear() !== calendar.year ||
    probe.getUTCMonth() !== calendar.month - 1 ||
    probe.getUTCDate() !== calendar.day
  ) {
    return null;
  }
  return calendar;
}

function formatCutDate(iso: string): string {
  if (!iso) return "Sin corte";
  const dateOnly = /^\d{4}-\d{2}-\d{2}$/.test(iso);
  const calendar = dateOnly ? calendarDateFromIso(iso) : null;
  // Fecha del calendario (sin hora) en hora local, para que "2026-11-16" no caiga el 15 al pasar por UTC.
  const date = calendar
    ? new Date(calendar.year, calendar.month - 1, calendar.day)
    : new Date(iso);
  if (Number.isNaN(date.getTime())) return "Fecha registrada";
  // Misma forma que el resto de la app: "16 nov", con el año solo si no es el actual (antes "16 nov. 2026").
  return fechaDelDia(date.toISOString());
}

function formatCount(value: number): string {
  if (!Number.isFinite(value)) return "Sin dato";
  return Math.max(0, value).toLocaleString("es-PE");
}

/** Concordancia de número en las etiquetas del pie: "1 bases" se lee como un
 *  descuido. El plural regular se forma quitando la "s" final en singular. */
function pluralLabel(count: number, plural: string): string {
  return count === 1 ? plural.replace(/s$/, "") : plural;
}

export function formatSavedAt(iso: string, now?: number): string {
  const cuanto = haceCuanto(iso, now);
  if (!cuanto) return "";
  // "guardado hace 9 h", "guardado ayer", "guardado el 6 dic": la misma cuenta que el chip del proyecto.
  return /^\d/.test(cuanto) ? `guardado el ${cuanto}` : `guardado ${cuanto}`;
}

function capitalize(value: string): string {
  return value ? value.charAt(0).toUpperCase() + value.slice(1) : value;
}

const ROUTE_PHASE_LABEL: Record<string, string> = {
  field: "Campo",
  campo: "Campo",
  pilot: "Piloto",
  piloto: "Piloto",
};

function routePhaseLabel(phase: string): string {
  if (!phase) return "Sin fase registrada";
  return ROUTE_PHASE_LABEL[phase.toLowerCase()] ?? capitalize(phase);
}

const MONITOREO_FAMILY_LABEL: Record<string, string> = {
  territorial: "Territorial",
  telefonico: "Telefónico",
  // El nombre del tipo es el de la Ficha del estudio, también en el modo de
  // Monitoreo (decisión de Gonzalo, 2026-12-09). "Cursos-horario" nombra la
  // unidad que se sigue, no el tipo de estudio.
  aulas_universitarias: "Aulas universitarias",
  acreditacion: "Multiactor",
  digital_general: "Digital",
};

/**
 * Material de campo cambia de contenido con el tipo de estudio (auditoría T14): "Fichas, accesos y paquetes" es
 * Material de un estudio en aulas; en uno telefónico no hay ninguna de las tres.
 */
const MATERIAL_TAGLINE_POR_FAMILIA: Record<string, string> = {
  aulas_universitarias: "Fichas con QR, accesos y paquetes",
  telefonico: "Listado de contactos y guion de llamada",
  territorial: "Plan de entrega y hojas de conteo por zona",
  acreditacion: "Lista de envío, correo y recordatorios",
  digital_general: "Lista de envío, correo y recordatorios",
};

/** La campaña que abre Material de campo según el tipo del estudio, cuando todavía no hay ninguna. */
const CAMPANA_POR_FAMILIA: Record<string, string> = {
  telefonico: "la campaña telefónica",
  territorial: "la campaña territorial",
  acreditacion: "la campaña de correo",
  digital_general: "la campaña de correo",
};

export function taglineDeMaterial(familia: string | null | undefined): string | undefined {
  return familia ? MATERIAL_TAGLINE_POR_FAMILIA[familia] : undefined;
}

/**
 * Lo que dice la tarjeta debajo de la cifra de preguntas. Si la cifra sale del
 * instrumento vinculado y el editor tiene abierto otro borrador, «en edición»
 * sería falso: el editor abre ese borrador, no el instrumento.
 */
export function subDelCuestionario(editor: {
  questions_count: number;
  draft_questions_count?: number;
  from_instrument?: boolean;
}): string {
  if (!editor.from_instrument) return "Cuestionario en edición";
  const borrador = editor.draft_questions_count ?? 0;
  if (borrador === editor.questions_count) return "Cuestionario en edición";
  return borrador > 0
    ? `Instrumento del estudio; el editor tiene abierto un borrador de ${formatCount(borrador)} ${borrador === 1 ? "pregunta" : "preguntas"}`
    : "Instrumento del estudio; todavía no está abierto en el editor";
}

const FORM_ORIGIN_LABEL: Record<string, string> = {
  "": "Desde cero",
  xlsform: "Importado",
  surveymonkey: "SurveyMonkey",
};

function stateLabel(state: ModuleStatusState): string {
  if (state === "ready") return "Al día";
  if (state === "active") return "En curso";
  if (state === "warning") return "Requiere atención";
  return "Por iniciar";
}

function progressSteps(labels: string[], current: number): ModuleProgressStep[] {
  return labels.map((label, index) => ({
    label,
    state: index < current ? "done" : index === current ? "current" : "pending",
  }));
}

function nodeForModule(module: ProsecnurModuleMeta, overview: ProjectOverview) {
  return overview.modules.find((item) => item.id === module.slug);
}

function moduleAction(module: ProsecnurModuleMeta, label: string, route?: string) {
  return { label, route: route ?? module.to ?? "/" };
}

/**
 * Lo que Cálculo de muestra sabe del marco y de su selección. Los campos
 * opcionales los publica `.overview_calc_facts` (`api/R/project_overview.R`)
 * cuando hay una corrida de selección; un backend anterior no los manda y la
 * tarjeta cae a n operativo y estratos.
 */
type HechosDeCalculo = ProjectOverview["facts"]["calc"] & {
  /** Unidades del marco (N). */
  frame_n?: number;
  /** Titulares seleccionadas en la última corrida. */
  titulares_count?: number;
  /** Unidades de respaldo seleccionadas en la última corrida. */
  reserves_count?: number;
  /** Estratos del diseño. */
  strata_count?: number;
};

/** Marco con selección hecha: titulares y respaldo sobre el marco, por estrato. */
function seleccionDelMarco(calc: HechosDeCalculo): { sub: string; facts: ModuleCardFact[] } | null {
  const titulares = calc.titulares_count ?? 0;
  if (!(titulares > 0)) return null;
  const estratos = calc.strata_count ?? 0;
  const facts: ModuleCardFact[] = [];
  if ((calc.frame_n ?? 0) > 0) facts.push({ label: "en el marco", value: formatCount(calc.frame_n ?? 0) });
  facts.push({ label: "titulares", value: formatCount(titulares) });
  facts.push({ label: "de respaldo", value: formatCount(calc.reserves_count ?? 0) });
  return {
    sub: estratos > 0
      ? `Selección hecha en ${formatCount(estratos)} ${estratos === 1 ? "estrato" : "estratos"}`
      : "Selección hecha",
    facts,
  };
}

/**
 * Cálculo en un territorial aleatorio: el diseño vive en Hojas de ruta y la
 * tarjeta lo lee de allí. Con la muestra seleccionada dice las entrevistas y
 * las manzanas; antes, el n objetivo declarado o que falta el diseño.
 */
function tarjetaDeEntregaTerritorial(
  module: ProsecnurModuleMeta,
  hojas: ProjectOverview["facts"]["hojas"],
  nodeState: ModuleStatusState,
  nodeAlert: string | null,
  summary: string,
): ModuleCardView {
  const seleccionada = hojas.blocks_count > 0;
  const state: ModuleStatusState = nodeState === "warning" ? "warning" : seleccionada ? "ready" : nodeState;
  const viz: ModuleCardViz = seleccionada && hojas.interviews_count > 0
    ? { kind: "stat", value: formatCount(hojas.interviews_count), label: "entrevistas" }
    : hojas.n_objetivo > 0
      ? { kind: "stat", value: formatCount(hojas.n_objetivo), label: "n objetivo" }
      : { kind: "stat", value: "Sin diseño", label: "muestra territorial" };
  const facts: ModuleCardFact[] = seleccionada
    ? [
        { label: pluralLabel(hojas.blocks_count, "manzanas"), value: formatCount(hojas.blocks_count) },
        { label: "de reemplazo", value: formatCount(hojas.replacement_blocks_count) },
        { label: pluralLabel(hojas.districts_count, "distritos"), value: formatCount(hojas.districts_count) },
      ]
    : [{ label: pluralLabel(hojas.districts_count, "distritos"), value: formatCount(hojas.districts_count) }];
  return {
    state,
    statusLabel: stateLabel(state),
    emphasis: seleccionada ? undefined : "activity",
    viz,
    sub: seleccionada
      ? "Muestra seleccionada en Hojas de ruta"
      : "La muestra se diseña en Hojas de ruta",
    facts,
    action: moduleAction(module, "Abrir cálculo"),
    alert: nodeAlert,
    summary,
  };
}

export function buildModuleCardView(
  module: ProsecnurModuleMeta,
  overview: ProjectOverview,
  proc: ProcState,
  now?: number,
): ModuleCardView {
  const protocol = overview.protocol;
  const metrics = overview.metrics;
  const facts = overview.facts;
  const node = nodeForModule(module, overview);
  const nodeState: ModuleStatusState = node?.state ?? "pending";
  const nodeAlert = nodeState === "warning" ? "Revisar" : null;
  const summary = node?.summary ?? "";

  switch (module.slug) {
    case "procesamiento": {
      const total = PROCESSING_STEPS.length;
      // Una sola definición de avance, la del motor (L31): cada fase cuenta si
      // `overview.modules` la declara lista. Las banderas de la sesión que lee
      // `proc` exigían `state.xlsform` en una sesión multibase y la tarjeta
      // decía «Por iniciar · Sigue: Carga» con la base ya codificada y
      // Analítica lista. `proc` queda sólo para un backend que no publique fases.
      const fasesDelMotor = PROCESSING_STEPS.map(({ route }) =>
        overview.modules.find((item) => item.id === route.slice(1)),
      );
      const delMotor = fasesDelMotor.every(Boolean);
      const done = delMotor
        ? fasesDelMotor.filter((item) => item?.state === "ready").length
        : Math.min(total, Math.max(0, Math.trunc(proc.done)));
      const pendiente = delMotor ? fasesDelMotor.findIndex((item) => item?.state !== "ready") : -1;
      const nextIndex = delMotor
        ? (pendiente >= 0 ? pendiente : total - 1)
        : Math.min(done, total - 1);
      const next = PROCESSING_STEPS[nextIndex];
      const warningStep = PROCESSING_STEPS.find(({ route }) =>
        overview.modules.some(
          (item) => item.id === route.slice(1) && item.state === "warning",
        ),
      );
      const state: ModuleStatusState = warningStep
        ? "warning"
        : done >= total
          ? "ready"
          : done > 0
            ? "active"
            : "pending";
      const outputParts = [
        proc.analiticaTotal > 0 ? `${proc.analiticaDone}/${proc.analiticaTotal}` : "",
        proc.ppt ? "PPT" : "",
        proc.word ? "Word" : "",
      ].filter(Boolean);
      // Multibase: el avance de las 5 fases es global, pero la analítica sí se
      // registra por base. Decir "1 de 3 bases" evita que un 2/5 global se lea
      // como si el estudio entero estuviera parejo.
      const processing = facts.procesamiento;
      const multibase = (processing?.bases_count ?? metrics.bases_count) > 1;
      const cardFacts: ModuleCardFact[] = multibase
        ? [
            {
              label: "bases con analítica",
              value: `${formatCount(processing?.bases_con_analitica ?? 0)} de ${formatCount(processing?.bases_count ?? metrics.bases_count)}`,
            },
            { label: "registros", value: formatCount(metrics.records_count) },
            { label: "variables", value: formatCount(metrics.variables_count) },
          ]
        : [
            {
              label: pluralLabel(metrics.bases_count, "bases"),
              value: formatCount(metrics.bases_count),
            },
            { label: "registros", value: formatCount(metrics.records_count) },
            { label: "variables", value: formatCount(metrics.variables_count) },
          ];
      if (outputParts.length > 0) {
        cardFacts.push({ label: "salidas", value: enumerar(outputParts) });
      }
      return {
        state,
        statusLabel: stateLabel(state),
        viz: {
          kind: "progress",
          current: done,
          total,
          display: `${done}/${total}`,
          label: "secciones",
        },
        sub: warningStep
          ? `${warningStep.label} requiere revisión`
          : done >= total
            ? "Flujo completo; revisa las salidas"
            : `Sigue: ${next.label}`,
        facts: cardFacts,
        action: warningStep
          ? { label: `Revisar ${warningStep.label}`, route: warningStep.route }
          : {
              label: done >= total ? "Revisar gráficos" : `Continuar en ${next.label}`,
              route: next.route,
            },
        alert: warningStep ? "Revisar" : null,
        summary:
          warningStep
            ? overview.modules.find((item) => item.id === warningStep.route.slice(1))?.summary ?? summary
            : summary,
      };
    }

    case "monitoreo": {
      const monitoring: HechosDeMonitoreo = facts.monitoreo;
      // Mientras el tablero se regenera la cifra guardada es la del corte
      // anterior: la tarjeta dice el estado y no la publica como actual (L20).
      const regenerando = estaRegenerando(monitoring);
      // Corte guardado sin su lectura (H3, demo nacional): ni cero ni avance.
      const sinLeer = !regenerando && corteSinLeer(monitoring);
      const porRevisar = sinLeer ? 0 : casosPorRevisar(monitoring);
      const avance = avanceDelHome(monitoring);
      const state: ModuleStatusState = regenerando || sinLeer ? "active" : porRevisar > 0 ? "warning" : nodeState;
      const family =
        MONITOREO_FAMILY_LABEL[monitoring.family] ??
        (monitoring.family ? capitalize(monitoring.family) : "Sin tipo registrado");
      // El vocabulario lo manda el backend porque cambia con la familia: en
      // territorial el avance es "válidas sobre meta"; en acreditación y
      // telefónico es "efectivas sobre universo contactado". Rotular ambas
      // igual haría que la tarjeta mienta aunque las cifras sean correctas.
      // Los rótulos del backend son femeninos ("válidas", "efectivas"): el sustantivo es "encuestas".
      const validLabel = monitoring.valid_label || "válidas";
      const collectedLabel = monitoring.collected_label || "recolectados";
      const avanceLabel = monitoring.avance_label || "avance de campo";
      const viz: ModuleCardViz =
        regenerando
          ? { kind: "stat", value: "Actualizando", label: avanceLabel }
          : sinLeer
          ? { kind: "stat", value: "Por leer", label: "corte guardado" }
          : avance != null
          // Un decimal, igual que la insignia de Avance de Monitoreo y que Avance (T8): "106.9 %" en los tres.
          ? { kind: "stat", value: avance, label: avanceLabel }
          : monitoring.valid > 0
            ? { kind: "stat", value: formatCount(monitoring.valid), label: `encuestas ${validLabel}` }
            : monitoring.collected > 0
              ? { kind: "stat", value: formatCount(monitoring.collected), label: "casos recolectados" }
              : protocol.monitoring_sources_count > 0
                ? {
                    kind: "stat",
                    value: formatCount(protocol.monitoring_sources_count),
                    label: "fuentes de campo",
                  }
                : { kind: "stat", value: "Sin fuentes", label: "conexión de campo" };
      // Lo que el operativo necesita saber es cuánto falta para la meta, no
      // cuánto se ha recorrido de la base: la sub-línea dice la base del
      // porcentaje («423 de 400 efectivas») y si se cumplió o cuánto falta. El
      // recorrido baja a fact y el actor rezagado va a su propio pie, sin
      // encadenarlo con «·».
      const progressText = lineaDelAvance(monitoring);
      const lagging = regenerando ? "" : rezagado(monitoring);
      const alertText =
        porRevisar > 0 ? `${formatCount(porRevisar)} por revisar` : "";
      return {
        state,
        statusLabel: regenerando ? "Actualizando" : stateLabel(state),
        emphasis:
          porRevisar > 0 ||
          (monitoring.avance_pct < 0 &&
            monitoring.valid === 0 &&
            monitoring.collected === 0 &&
            protocol.monitoring_sources_count === 0)
            ? "activity"
            : undefined,
        viz,
        // **El subtítulo no puede contradecir a la cifra que tiene encima.**
        //
        // `nodeState` lo declara el backend a partir del protocolo, y da
        // «ready» en cuanto el estudio declara su familia de monitoreo —aunque
        // no haya conectado ninguna fuente—. Medido en HSVG2026 el 2026-08-23,
        // la tarjeta decía a la vez «Sin fuentes» en grande y «Tablero
        // operativo conectado» debajo. Las dos salían del mismo payload y se
        // negaban entre sí.
        //
        // Sin fuentes manda la ausencia, porque es lo accionable: lo que hay
        // que hacer es conectar una, no leer que está conectado.
        sub:
          (sinLeer ? "Se lee al abrir Monitoreo" : "") ||
          (regenerando ? (baseDelAvance(monitoring) ? `Corte anterior: ${baseDelAvance(monitoring)}` : "") : progressText) ||
          alertText ||
          (protocol.monitoring_sources_count === 0
            ? "Conecta una fuente para iniciar el seguimiento"
            : nodeState === "ready"
              ? "Tablero operativo conectado"
              : "Conecta una fuente para iniciar el seguimiento"),
        facts: [
          { label: "tipo", value: family },
          { label: "último corte", value: formatCutDate(metrics.monitoreo_last_cut) },
          {
            label: collectedLabel,
            // «Sin definir» sobre un cero miente: está definido, y es cero. Lo
            // que de verdad no se sabe es cuando todavía no ha llegado nada de
            // la plataforma —ahí no hay un cero medido, hay un hueco—, y eso lo
            // dice `has_snapshot`.
            value: sinLeer
              ? "Por leer"
              : monitoring.collected > 0
              ? formatCount(monitoring.collected)
              : monitoring.has_snapshot
                ? "0"
                : "Sin sincronizar",
          },
          ...(lagging ? [{ label: "va último", value: lagging }] : []),
        ],
        action: moduleAction(module, porRevisar > 0 ? "Revisar alertas" : "Abrir monitoreo"),
        alert: porRevisar > 0 ? alertText : nodeAlert,
        summary,
      };
    }

    case "calc-muestra": {
      const calculation: HechosDeCalculo = facts.calc;
      // Territorial aleatorio: Cálculo sólo deriva a Hojas de ruta (modo
      // `territorial-handoff`, el mismo criterio que `inferDesk`). La tarjeta
      // dice el diseño que vive allí, no el n de un cálculo que no existe.
      if (calculation.macro_familia === "territorial") {
        return tarjetaDeEntregaTerritorial(module, facts.hojas, nodeState, nodeAlert, summary);
      }
      if (calculation.mode === "aulas") {
        return {
          state: nodeState,
          statusLabel: stateLabel(nodeState),
          emphasis: calculation.aulas_titulares > 0 ? undefined : "activity",
          viz: {
            kind: "stat",
            value:
              calculation.aulas_titulares > 0
                ? formatCount(calculation.aulas_titulares)
                : "Sin selección",
            label: "aulas titulares",
          },
          sub:
            calculation.aulas_titulares > 0
              ? "Selección de aulas registrada"
              : "Revisa el diseño para confirmar la selección",
          facts: [
            { label: "estudiantes", value: formatCount(calculation.students_covered) },
            { label: "facultades", value: formatCount(calculation.faculties_count) },
            { label: "n objetivo", value: formatCount(protocol.sample_target_n) },
          ],
          action: moduleAction(module, "Abrir cálculo"),
          alert: nodeAlert,
          summary,
        };
      }
      // `mode === "territorial"` sin macro familia territorial es un marco con
      // estratos: el backend cuenta `distribucion_estratos` como territorios.
      if (calculation.mode === "territorial" && !calculation.macro_familia) {
        return {
          state: nodeState,
          statusLabel: stateLabel(nodeState),
          emphasis: protocol.sample_target_n > 0 ? undefined : "activity",
          viz: {
            kind: "stat",
            value:
              protocol.sample_target_n > 0
                ? formatCount(protocol.sample_target_n)
                : "Sin cálculo",
            label: "n objetivo",
          },
          // "Trazable" sólo con una muestra calculada: junto a "Sin cálculo" se contradecía (acnur_acg, 8 dic).
          sub: nodeState === "ready" && protocol.sample_target_n > 0 ? "Diseño territorial trazable" : "Completa el diseño muestral",
          facts: [
            { label: "n operativo", value: formatCount(protocol.sample_operational_n) },
            { label: "territorios", value: formatCount(calculation.territories_count) },
            { label: "componentes", value: formatCount(protocol.sample_components_count) },
          ],
          action: moduleAction(module, "Abrir cálculo"),
          alert: nodeAlert,
          summary,
        };
      }
      const showActors = calculation.actors_count > 1;
      const metaDeMonitoreo = facts.monitoreo?.has_snapshot ? facts.monitoreo.target : 0;
      const seleccion = seleccionDelMarco(calculation);
      const estratos = calculation.strata_count ?? (calculation.mode === "territorial" ? calculation.territories_count : 0);
      return {
        state: nodeState,
        statusLabel: stateLabel(nodeState),
        emphasis: protocol.sample_target_n > 0 ? undefined : "activity",
        viz: {
          kind: "stat",
          value:
            protocol.sample_target_n > 0
              ? formatCount(protocol.sample_target_n)
              : "Sin cálculo",
          label: "n objetivo",
        },
        // La meta acordada vive en Monitoreo: si el cálculo propone otra, la tarjeta lo dice en vez de
        // mostrar dos metas distintas sin aviso (DCI: 3,800 en Cálculo, 2,340 en Monitoreo).
        sub: seleccion
          ? seleccion.sub
          : metaDeMonitoreo > 0 && protocol.sample_target_n > 0 && metaDeMonitoreo !== protocol.sample_target_n
            ? `Monitoreo trabaja con una meta de ${formatCount(metaDeMonitoreo)}`
            : nodeState === "ready" && protocol.sample_target_n > 0 ? "Diseño muestral trazable" : "Completa el diseño muestral",
        facts: seleccion
          ? seleccion.facts
          : [
              { label: calculation.censal ? "a invitar" : "n operativo", value: formatCount(protocol.sample_operational_n) },
              estratos > 0
                ? { label: pluralLabel(estratos, "estratos"), value: formatCount(estratos) }
                : { label: pluralLabel(protocol.sample_components_count, "componentes"), value: formatCount(protocol.sample_components_count) },
              {
                label: showActors ? "actores" : pluralLabel(calculation.techniques_count, "técnicas"),
                value: formatCount(showActors ? calculation.actors_count : calculation.techniques_count),
              },
            ],
        action: moduleAction(module, "Abrir cálculo"),
        alert: nodeAlert,
        summary,
      };
    }

    case "editor-xlsform": {
      const editor = facts.editor;
      const hasQuestions = editor.questions_count > 0;
      // Un estudio puede vincular varios instrumentos; el editor solo cuenta
      // las preguntas de UNO. Con más de uno, la cifra honesta es cuántos hay.
      const instruments = editor.instruments_count ?? 0;
      const multiInstrument = instruments > 1;
      const origin =
        FORM_ORIGIN_LABEL[editor.source_kind] ??
        (editor.source_kind ? capitalize(editor.source_kind) : "Sin origen registrado");
      return {
        state: nodeState,
        statusLabel: stateLabel(nodeState),
        emphasis: hasQuestions ? undefined : "activity",
        viz: multiInstrument
          ? { kind: "stat", value: formatCount(instruments), label: "instrumentos" }
          : hasQuestions
            ? { kind: "stat", value: formatCount(editor.questions_count), label: "preguntas" }
            : { kind: "stat", value: "Sin preguntas", label: "cuestionario" },
        sub: multiInstrument
          ? `${formatCount(editor.questions_count)} preguntas en el que estás editando`
          : hasQuestions
            ? subDelCuestionario(editor)
            : "Empieza o importa un formulario",
        facts: [
          // Un instrumento sin grupos no tiene secciones: "0 secciones" junto a "32 preguntas" se leía como falta.
          ...(editor.sections_count > 0 ? [{ label: editor.sections_count === 1 ? "sección" : "secciones", value: formatCount(editor.sections_count) }] : []),
          { label: editor.catalogs_count === 1 ? "catálogo" : "catálogos", value: formatCount(editor.catalogs_count) },
          { label: "origen", value: origin },
        ],
        // Sin preguntas, "Crear formulario" abre el espacio con "Cómo empezar" ya desplegado.
        action: hasQuestions
          ? moduleAction(module, "Editar formulario")
          : moduleAction(module, "Crear formulario", `${module.to ?? "/editor-xlsform"}?panel=nuevo-formulario`),
        alert: nodeAlert,
        summary,
      };
    }

    case "hojas-ruta": {
      const routes = facts.hojas;
      // ADR 0122 P2: un territorial por conveniencia no sortea UMP. Es un vacío legítimo, no un pendiente.
      if (routes.aplica === false) {
        return {
          state: "pending",
          statusLabel: "No aplica",
          viz: { kind: "stat", value: "No aplica", label: "en este estudio" },
          sub: "Este estudio no lleva selección de manzanas ni hojas de ruta.",
          facts: [],
          action: moduleAction(module, "Abrir hojas de ruta"),
          alert: null,
          summary: "No aplica en este estudio",
        };
      }
      // El tamaño objetivo de partida es de la app: sin rutas todavía no lo confirmó nadie.
      const conRutas = nodeState === "ready" || nodeState === "warning" || routes.blocks_count > 0;
      const routeFacts: ModuleCardFact[] = [
        { label: "distritos", value: formatCount(routes.districts_count) },
        routes.blocks_count > 0
          ? { label: "manzanas", value: formatCount(routes.blocks_count) }
          : { label: "cuotas", value: formatCount(routes.quota_assigned) },
      ];
      if (routes.interviews_count > 0) {
        routeFacts.push({ label: "entrevistas", value: formatCount(routes.interviews_count) });
      } else if (conRutas && routes.n_objetivo > 0) {
        routeFacts.push({ label: "n objetivo", value: formatCount(routes.n_objetivo) });
      } else {
        routeFacts.push({ label: "objetivo", value: "Sin definir" });
      }
      return {
        state: nodeState,
        statusLabel: stateLabel(nodeState),
        emphasis: nodeState === "ready" ? undefined : "activity",
        viz: {
          kind: "stat",
          value: routePhaseLabel(protocol.route_phase || routes.phase),
          label: "fase actual",
        },
        sub:
          nodeState === "ready"
            ? routes.from_pilot
              ? "A partir de la muestra del piloto"
              : "Rutas y cartografía generadas"
            : routes.districts_count > 0 ? "Falta generar las rutas" : "Falta elegir el territorio",
        facts: routeFacts,
        action: moduleAction(module, "Abrir hojas de ruta"),
        alert: nodeAlert,
        summary,
      };
    }

    case "material-campo": {
      // Un backend viejo publicaba este bloque como `recopiladores`;
      // `normalizeProjectOverview` ya lo movió a su clave vigente.
      const collectors = facts["material-campo"];
      const tagline = taglineDeMaterial(facts.monitoreo?.family);
      // ADR 0111 §9: con campañas, la tarjeta resume cada una con su avance.
      const porCampana = resumenDelInicio(collectors.campaigns);
      if (porCampana) {
        const estado: ModuleStatusState = nodeState === "warning" ? "warning" : porCampana.estado;
        return {
          state: estado,
          statusLabel: estado === "warning" ? "Requiere atención" : porCampana.statusLabel,
          viz: porCampana.viz,
          sub: porCampana.sub,
          facts: porCampana.facts,
          action: moduleAction(module, estado === "warning" ? "Revisar material de campo" : "Abrir material de campo"),
          alert: nodeAlert,
          summary,
          tagline,
        };
      }
      const planDeAulas = facts.calc.mode === "aulas";
      // Sin campañas, lo que sigue es el plan de aulas (titulares con enlace). Un estudio telefónico, territorial o
      // por correo no tiene ese plan: decía "Espera la selección de la muestra", el paso de un plan de aulas.
      const familia = facts.monitoreo?.family ?? "";
      const esDeAulas = familia === "aulas_universitarias" || planDeAulas || (!familia && collectors.titulares > 0);
      if (!esDeAulas) {
        const campana = CAMPANA_POR_FAMILIA[familia] ?? "la primera campaña";
        const estado: ModuleStatusState = nodeState === "warning" ? "warning" : "pending";
        return {
          state: estado,
          statusLabel: estado === "warning" ? "Requiere atención" : "Por iniciar",
          viz: { kind: "stat", value: "Sin campañas", label: "en el estudio" },
          sub: `Falta crear ${campana}`,
          facts: [],
          action: moduleAction(module, estado === "warning" ? "Revisar material de campo" : "Crear la campaña"),
          alert: nodeAlert,
          summary,
          tagline,
        };
      }
      const total = Math.max(0, collectors.titulares);
      const current = Math.max(0, collectors.with_link);
      const state: ModuleStatusState = nodeState === "warning"
        ? "warning"
        : total === 0
          ? "pending"
          : current >= total
            ? "ready"
            : "active";
      return {
        state,
        statusLabel:
          state === "warning"
            ? "Requiere atención"
            : state === "ready"
              ? "Titulares con enlace"
              : state === "active"
                ? "En preparación"
                : "Por iniciar",
        viz: total > 0
          ? {
              kind: "progress",
              current,
              total,
              display: `${current}/${total}`,
              // **«titulares», no «fichas».** El denominador es
              // `collectors.titulares` porque el operativo real se mide sobre
              // ellas —«las reservas son respaldo», dice el motor—, pero la
              // palabra «ficha» significa otra cosa a un click de aqui: en
              // Materiales las fichas son las **2.616** unidades del plan,
              // porque una reserva necesita la suya impresa el dia que su
              // titular cae. Medido el 2026-08-23: «193 fichas» aqui y «0 de
              // 2.616» alla, las dos correctas y la misma palabra.
              label: "titulares con enlace",
            }
          : { kind: "stat", value: "Sin unidades", label: "en el plan" },
        emphasis: total > 0 ? undefined : "activity",
        // Neutral al tipo de campo: la tarjeta habla de unidades. «Aulas» y
        // «facultades» son vocabulario de un plan de aulas y solo aparecen
        // cuando el cálculo del estudio lo es.
        sub:
          total === 0
            ? "Espera la selección de la muestra"
            : collectors.without_link > 0
              ? `${formatCount(collectors.without_link)} titulares requieren enlace`
              : "Todos los titulares tienen enlace",
        // Los pies dicen lo que la barra NO dice. Tenían «con enlace 0» y
        // «faltantes 193» debajo de una barra que ya marcaba «0/193» y de un
        // subtítulo que ya decía «193 fichas requieren enlace»: el mismo dato
        // tres veces, gastando las tres ranuras de la tarjeta. `total` —las
        // 2.616 unidades del plan, titulares más reservas más banco— no se
        // enseñaba en ninguna parte.
        //
        // Dos pies y no tres a propósito: el otro dato disponible,
        // `eligible_total`, cuenta los elegibles de las 2.616 unidades y la
        // tarjeta de Cálculo, a diez centímetros, dice «5.987 estudiantes»
        // contando los de las titulares. Dos denominadores en la misma pantalla
        // es peor que un hueco.
        facts: [
          { label: "unidades en el plan", value: formatCount(collectors.total) },
          ...(planDeAulas
            ? [{ label: "facultades", value: formatCount(collectors.faculties_count) }]
            : []),
        ],
        action: moduleAction(
          module,
          state === "warning"
            ? "Revisar material de campo"
            : collectors.without_link > 0
              ? "Completar enlaces"
              : "Abrir material de campo",
        ),
        alert: nodeAlert,
        summary,
        tagline,
      };
    }

    case "dashboard": {
      // La tarjeta cuenta el tablero (ADR 0151): Datos se da por hecho con el primer
      // guardado, Diseño con el primer bloque y Publicación con un enlace publicado.
      // El paquete exportado a carpeta no deja registro en el proyecto.
      const t = facts.dashboard.tablero ?? {
        revision: 0, paginas: 0, bloques: 0, recorridos: 0, filtros: 0,
        enlaces: 0, publicado_en: "", revision_publicada: 0,
      };
      const publicado = t.enlaces > 0;
      const conCambios = publicado && t.revision > t.revision_publicada;
      // Con cambios sin publicar, Publicación vuelve a quedar pendiente: el enlace
      // muestra una revisión anterior a la que se está editando.
      const current = publicado && !conCambios ? 3 : t.bloques > 0 ? 2 : t.revision > 0 ? 1 : 0;
      const state: ModuleStatusState =
        nodeState === "warning"
          ? "warning"
          : publicado && !conCambios
            ? "ready"
            : current > 0 || nodeState === "active"
              ? "active"
              : "pending";
      return {
        state,
        statusLabel:
          state === "warning"
            ? "Requiere atención"
            : publicado
              ? conCambios ? "Cambios sin publicar" : "Publicado"
              : t.bloques > 0
                ? "En diseño"
                : state === "active"
                  ? "En preparación"
                  : "Por iniciar",
        viz: {
          kind: "progress",
          current,
          total: 3,
          display: `${current}/3`,
          label: "etapas",
          steps: progressSteps(["Datos", "Dashboard", "Publicación"], current),
        },
        sub: conCambios
          ? `Cambios sin publicar desde el ${formatCutDate(t.publicado_en)}`
          : publicado
          ? `Publicado el ${formatCutDate(t.publicado_en)}`
          : t.bloques > 0
            ? "Falta publicar el tablero"
            : t.revision > 0
              ? "Falta armar las páginas"
              : "Elige las preguntas del tablero",
        facts: [
          { label: t.paginas === 1 ? "página" : "páginas", value: formatCount(t.paginas) },
          { label: t.bloques === 1 ? "bloque" : "bloques", value: formatCount(t.bloques) },
          { label: t.recorridos === 1 ? "recorrido" : "recorridos", value: formatCount(t.recorridos) },
        ],
        action:
          state === "warning"
            ? moduleAction(module, "Revisar el Dashboard")
            : publicado && !conCambios
              ? moduleAction(module, "Abrir el Dashboard")
              : t.bloques > 0
                ? moduleAction(module, "Publicar el Dashboard", "/tablero?seccion=publicacion")
                : t.revision > 0
                  ? moduleAction(module, "Armar el Dashboard", "/tablero?seccion=diseno")
                  : moduleAction(module, "Preparar el Dashboard"),
        alert: nodeAlert,
        summary,
      };
    }

    default:
      // Un slug sin tarjeta propia: el manifiesto ya no tiene Bitácora (ADR
      // 0124), y los slugs de legado sólo sobreviven en el tipo. Lectura
      // neutra, sin inventar datos.
      return {
        state: "pending",
        statusLabel: "Por iniciar",
        viz: { kind: "stat", value: "Sin lectura", label: "en este estudio" },
        sub: module.tagline,
        facts: [],
        action: moduleAction(module, `Abrir ${module.shortLabel}`),
        summary,
      };
  }
}

/**
 * La cifra dice lo mismo que la insignia de la cabecera ("No aplica" en el chip y en el cuerpo). La insignia
 * sale cuando la tarjeta está pendiente y sin alerta; si la cifra la repite, el cuerpo deja sólo la causa.
 */
export function cifraRepiteInsignia(view: ModuleCardView): boolean {
  if (view.viz.kind !== "stat" || view.alert || view.state !== "pending") return false;
  return view.viz.value.trim().toLowerCase() === view.statusLabel.trim().toLowerCase() && view.sub.trim() !== "";
}
