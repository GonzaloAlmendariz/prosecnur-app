import {
  BarChart3,
  Calculator,
  Check,
  Database,
  FileText,
  RefreshCw,
  Table2,
  type LucideIcon,
} from "lucide-react";
import { PulsoButton } from "../../../../components/PulsoButton";
import { fmtInt, rowsFrom } from "../../sharedCore";
import { promesaDeLaPestana, recorridoDeLaCausa } from "./recorridoEtapa";
import "./recorridoEtapa.css";
import { classroomRowNumber, classroomRowText } from "../shared/format";
import type { ClassroomLabModel } from "./classroomLabModel";
import { classroomMethodLabel } from "./classroomLabels";
import { fechaDeCorrida } from "../../../recopiladores/fechaDeCorrida";

export type AulasNavigate = (section: string, tab?: string) => void;
export type AulasSurfaceStage =
  | "objetivo"
  | "metodo"
  | "laboratorio"
  | "seleccion"
  | "relato"
  | "reemplazos"
  | "auditoria"
  /* Las pestañas de Salida consumían este resolutor: escribían su propio vacío
     a mano y al hacerlo perdían la salida. Medido el 2026-08-21: los 4 vacíos
     de Salida no pasaban `onAction` ni destino, con la cadena ya resuelta acá. */
  | "salidas-monitoreo";

export type AulasStageNoticeModel = {
  kind:
    | "missing-frame"
    | "missing-objective"
    | "stored-unaccredited"
    | "missing-comparison"
    | "missing-selection"
    | "missing-replacements";
  icon: LucideIcon;
  eyebrow: string;
  title: string;
  detail: string;
  actionLabel: string;
  destination?: { section: string; tab: string };
  localAction?: "compare" | "select" | "replace";
  /** La pestaña que pinta el aviso: con ella el aviso dice qué se verá ahí. */
  etapa?: AulasSurfaceStage;
  /** Referencia técnica (el id de una corrida guardada): va aparte, no dentro de la frase. */
  referencia?: string;
};

function storedSelectionSummary(model: ClassroomLabModel) {
  const stored = model.storedSelection;
  if (!stored) return "";
  const rows = rowsFrom<Record<string, unknown>>(stored.selection);
  const titularCount = rows.filter((row) => {
    const role = classroomRowText(row, ["sample_role"]);
    const wave = classroomRowText(row, ["wave"]);
    return role === "titular" || wave === "M1";
  }).length;
  if (titularCount && rows.length > titularCount) return `${fmtInt(titularCount)} titulares de ${fmtInt(rows.length)} filas del plan`;
  if (titularCount) return `${fmtInt(titularCount)} titulares`;
  return rows.length ? `${fmtInt(rows.length)} filas` : "sin filas legibles";
}

function storedSelectionRunId(model: ClassroomLabModel): string {
  const runId = String(model.storedSelection?.selection_run_id ?? "").trim();
  const fecha = fechaDeCorrida(runId);
  return fecha ? `Selección guardada el ${fecha}` : "Selección guardada sin fecha registrada";
}

/**
 * Resuelve una sola causa accionable por pestaña. El orden es deliberado:
 * Marco → Cálculo → Método → Selección → Reemplazos. Una corrida cruda puede
 * explicar el estado, pero nunca salta los guards de vigencia del modelo.
 */
export function resolveAulasStageNotice(
  model: ClassroomLabModel,
  stage: AulasSurfaceStage,
): AulasStageNoticeModel | null {
  const notice = resolverCausa(model, stage);
  return notice ? { ...notice, etapa: stage } : null;
}

function resolverCausa(
  model: ClassroomLabModel,
  stage: AulasSurfaceStage,
): AulasStageNoticeModel | null {
  if (!model.frameReady) {
    return {
      kind: "missing-frame",
      icon: Database,
      eyebrow: "Marco",
      title: model.marcoDesactualizado
        ? "El marco de cursos-horario necesita reconstruirse"
        : "Falta el marco de cursos-horario",
      detail: model.marcoDesactualizado
        ? "Los criterios cambiaron después de construir el marco. Reconstrúyelo en Marco › Cursos-horario antes de acreditar cálculos o selecciones."
        : "Constrúyelo en Marco › Cursos-horario. Sin esa base no hay unidades elegibles que comparar ni seleccionar.",
      actionLabel: "Ir a Marco",
      destination: { section: "marco", tab: "marco-aulas" },
    };
  }

  if (!model.selectedResultReady || model.currentAulasTarget <= 0) {
    const scenario = model.aulasScenario === "e2"
      ? "Propuesta 2 (por facultad)"
      : "Propuesta 1 (universidad)";
    if (model.hasStoredSelection) {
      const summary = storedSelectionSummary(model);
      return {
        kind: "stored-unaccredited",
        icon: Calculator,
        eyebrow: "Cálculo",
        title: "La selección existe. Falta acreditar el objetivo",
        detail: `Hay una selección guardada (${summary}), pero no se publica como vigente: ${scenario} todavía no tiene un objetivo de cursos-horario. Calcula esa propuesta. La selección guardada no se borra ni se sustituye.`,
        referencia: storedSelectionRunId(model),
        actionLabel: "Ir a Cálculo",
        destination: { section: "calculo", tab: "calculo-propuestas" },
      };
    }
    return {
      kind: "missing-objective",
      icon: Calculator,
      eyebrow: "Cálculo",
      title: "Falta calcular el objetivo de cursos-horario",
      detail: `${scenario} todavía no entrega el n objetivo, el n operativo ni los cursos-horario titulares. Complétala en Cálculo › Propuestas.`,
      actionLabel: "Ir a Cálculo",
      destination: { section: "calculo", tab: "calculo-propuestas" },
    };
  }

  if (stage === "objetivo") return null;

  // La comparacion de metodos es prerrequisito de EJECUTAR un sorteo nuevo, no
  // de LEER uno hecho. Decision de Gonzalo (2026-08-27), textual: «lo segundo».
  //
  // Medido sobre HSVG26ULT, con su seleccion de 174 aulas completa y verificada:
  // CUATRO de las seis pestañas de Aulas —Seleccion, Reemplazos, Auditoria y
  // Relato— decian «vuelve a comparar metodos» sobre una seleccion correcta. Y
  // de las cuatro claves que invalidaban la comparacion, dos (`monte_carlo_n` y
  // `simulation_runs`) ni siquiera cambian que aulas salen. Re-comparar tampoco
  // lo arreglaba: el campo desactualizado vive en el workspace, que es la
  // mordida 1 del ADR 0080.
  //
  // Sin seleccion valida el aviso vuelve, porque entonces no hay nada que leer.
  //
  // Y sin selección tampoco la exige si ya hay un método elegido (Gonzalo,
  // 2026-11-01: «Sí, que deje sortear»): el aviso pasa a «Generar selección»
  // con ese método. Sin método elegido sigue pidiendo elegir o comparar.
  const etapaEjecuta = stage === "metodo" || stage === "laboratorio";
  if (!model.comparisonReady && (etapaEjecuta || (!model.selectionReady && !model.metodoElegido))) {
    const stored = model.hasStoredComparison || model.hasStoredSelection;
    const partialSimulation = stage === "laboratorio" && hasAulasSimulationEvidence(model);
    // En Simulación, con un método ya elegido, la comparación no es lo que
    // falta para avanzar (Selección ya sortea): lo que falta son las corridas.
    if (stage === "laboratorio" && model.metodoElegido && !stored && !partialSimulation) {
      return {
        kind: "missing-comparison",
        icon: BarChart3,
        eyebrow: "Simulación",
        title: "Faltan las repeticiones de simulación",
        detail: "La selección aleatoria ya puede correrse con el método elegido. Las repeticiones miden, además, la estabilidad de los pesos, la frecuencia con que sale cada aula y la variabilidad del diseño frente a los otros métodos.",
        actionLabel: "Ejecutar repeticiones",
        localAction: "compare",
      };
    }
    return {
      kind: "missing-comparison",
      icon: BarChart3,
      eyebrow: partialSimulation ? "Simulación" : "Método",
      title: partialSimulation
        ? "Hay evidencia parcial; falta la comparación vigente"
        : stored
        ? "La evidencia almacenada no acredita la comparación vigente"
        : "Falta comparar los métodos",
      detail: partialSimulation
        // «probabilidades Monte Carlo» exige saber qué es Monte Carlo. Este
        // aviso no se ve con un proyecto completo, así que el barrido de
        // pantalla no lo alcanzaba y el contrato de copy no miraba este archivo.
        ? "La estabilidad de pesos o la frecuencia con que sale cada aula al repetir la selección sí están acreditadas y se muestran abajo. Compara métodos para completar el resumen sin ocultar esa evidencia."
        : stored
        /* El aviso dice la causa, no solo el hecho: la mordida del workspace
           (n_aulas 202/MC 500 contra la corrida 203/0) fue indiagnosticable
           porque este texto mandaba a re-comparar sin decir qué campo — y
           re-comparar no reparaba el workspace. Sin diff (difiere el marco o
           el objetivo, no la config), el texto genérico sigue siendo veraz. */
        ? (model.comparisonConfigDiff?.length
          ? `Existe una comparación previa, pero difiere de la firma vigente en: ${model.comparisonConfigDiff.join("; ")}. Vuelve a comparar sin publicar esa evidencia como actual.`
          : "Existe una comparación previa, pero su comparación no coincide con el objetivo o la firma vigente. Vuelve a comparar sin publicar esa evidencia como actual.")
        : "Compara representatividad, balance, cobertura, repetidos y riesgos sobre el marco y el objetivo vigentes.",
      actionLabel: stage === "metodo" || stage === "laboratorio"
        ? "Comparar métodos"
        : "Ir a Método",
      ...(stage === "metodo" || stage === "laboratorio"
        ? { localAction: "compare" as const }
        : { destination: { section: "aulas", tab: "metodo" } }),
    };
  }

  if (stage === "laboratorio" && !model.simulationRows.length) {
    const partial = hasAulasSimulationEvidence(model);
    return {
      kind: "missing-comparison",
      icon: BarChart3,
      eyebrow: "Simulación",
      title: partial
        ? "Hay evidencia parcial; falta el resumen por método"
        : "Faltan las repeticiones de simulación",
      detail: partial
        ? "La estabilidad de pesos o la frecuencia con que sale cada aula al repetir la selección sí están acreditadas y se muestran abajo. Vuelve a comparar para completar el resumen sin ocultar esa evidencia."
        : "Vuelve a comparar con repeticiones de auditoría para medir estabilidad, probabilidades y variabilidad del diseño.",
      actionLabel: "Ejecutar repeticiones",
      localAction: "compare",
    };
  }

  if (stage === "metodo" || stage === "laboratorio") return null;

  if (!model.selectionReady) {
    return {
      kind: "missing-selection",
      icon: Table2,
      eyebrow: "Selección",
      title: model.hasStoredSelection
        ? "La selección almacenada no es vigente"
        : "Falta generar la selección",
      detail: model.hasStoredSelection
        ? "La selección permanece guardada, pero no coincide con el objetivo o la firma vigente. Regenera titulares sin relajar la validación."
        : model.comparisonReady
          ? "El método ya está comparado. Genera los cursos-horario titulares y sus reservas con esa recomendación."
          : `Se selecciona con ${classroomMethodLabel(model.metodoParaSortear)}, el método elegido. Comparar los cuatro sigue disponible en Método, pero no hace falta para seleccionar.`,
      actionLabel: stage === "seleccion" ? "Generar selección" : "Ir a Selección",
      ...(stage === "seleccion"
        ? { localAction: "select" as const }
        : { destination: { section: "aulas", tab: "seleccion" } }),
    };
  }

  // El relato (ADR 0067) narra la selección persistida: con ella acreditada no
  // exige nada más — las cadenas M2+ ya viajan en las filas de la selección.
  if (stage === "seleccion" || stage === "relato") return null;

  if (!model.replacementReady) {
    return {
      kind: "missing-replacements",
      icon: RefreshCw,
      eyebrow: "Reemplazos",
      title: model.hasStoredReplacementSimulation
        ? "La simulación almacenada no acredita estos reemplazos"
        : "Falta simular los reemplazos",
      detail: model.hasStoredReplacementSimulation
        ? "La simulación previa se conserva, pero no corresponde a la selección vigente. Vuelve a simular las rutas antes de usarlas en campo."
        : "La selección ya existe. Simula profundidad por celda, balance y aporte neto de cada ruta de reemplazo.",
      actionLabel: stage === "reemplazos" ? "Simular reemplazos" : "Ir a Reemplazos",
      ...(stage === "reemplazos"
        ? { localAction: "replace" as const }
        : { destination: { section: "aulas", tab: "reemplazos" } }),
    };
  }

  return null;
}

export function hasAulasSimulationEvidence(model: ClassroomLabModel) {
  return Boolean(model.weightStability) || model.probabilityRows.some(
    (row) => classroomRowNumber(row, ["pi_mc"]) > 0,
  );
}

export function AulasStageNotice({
  notice,
  onNavigate,
  onAction,
  disabled,
  disabledReason,
}: {
  notice: AulasStageNoticeModel;
  onNavigate?: AulasNavigate;
  onAction?: () => void;
  disabled?: boolean;
  /**
   * F38 · Por qué el remedio está apagado.
   *
   * Medido en Titulares: el aviso ordenaba «regenera titulares» y su botón
   * estaba deshabilitado **sin `title`, sin `aria-describedby` y sin texto** —la
   * superficie nombraba el problema y apagaba su solución en silencio—. Un
   * control inalcanzable sin causa visible no pasa la prueba del hueco: el
   * usuario no puede saber si esperar, volver atrás o si la app se rompió.
   */
  disabledReason?: string;
}) {
  const Icon = notice.icon ?? FileText;
  const canAct = Boolean(notice.destination ? onNavigate : onAction);
  const recorrido = recorridoDeLaCausa(notice.kind);
  const promesa = promesaDeLaPestana(notice.etapa);
  return (
    <section
      className={`cmv2-aulas-stage-notice is-${notice.kind}`}
      data-aulas-blocker={notice.kind}
      aria-live="polite"
    >
      {/* El camino completo, con la causa en su sitio: lo anterior hecho, esto
          falta, lo demás espera (recorridoEtapa.ts). */}
      <ol className="cmv2-aulas-recorrido" aria-label="Recorrido de la selección">
        {recorrido.map((paso, i) => (
          <li key={paso.id} data-estado={paso.estado} aria-current={paso.estado === "falta" ? "step" : undefined}>
            <span className="cmv2-aulas-recorrido-marca" aria-hidden="true">
              {paso.estado === "hecho" ? <Check size={12} strokeWidth={2.5} /> : i + 1}
            </span>
            <span className="cmv2-aulas-recorrido-rotulo">{paso.label}</span>
            <span className="pulso-sr-only">
              {paso.estado === "hecho" ? ", hecho" : paso.estado === "falta" ? ", falta" : ", espera"}
            </span>
          </li>
        ))}
      </ol>
      <div className="cmv2-aulas-stage-cuerpo">
        <span className="cmv2-aulas-stage-icon" aria-hidden="true"><Icon size={18} /></span>
        <div className="cmv2-aulas-stage-copy">
          <small>Siguiente condición: {notice.eyebrow}</small>
          <strong>{notice.title}</strong>
          <p>{notice.detail}</p>
          {notice.referencia ? <p className="cmv2-aulas-stage-referencia">{notice.referencia}</p> : null}
          {disabled && disabledReason ? (
            <p className="cmv2-aulas-stage-blocked">{disabledReason}</p>
          ) : null}
        </div>
        {canAct && (
          <PulsoButton
            variant="primary"
            nav={Boolean(notice.destination)}
            disabled={disabled}
            title={disabled ? disabledReason : undefined}
            onClick={() => {
              if (notice.destination) {
                onNavigate?.(notice.destination.section, notice.destination.tab);
              } else {
                onAction?.();
              }
            }}
          >
            {notice.actionLabel}
          </PulsoButton>
        )}
      </div>
      {promesa ? (
        <p className="cmv2-aulas-stage-promesa">
          <span>Cuando esté listo, aquí verás</span> {promesa.charAt(0).toLowerCase()}{promesa.slice(1)}
        </p>
      ) : null}
    </section>
  );
}
