/**
 * Estado de cada sección en "Recorrido del estudio" (checklist QA aulas o3b,
 * ítem 8). La tabla decía Marco "Listo" mientras Selección pedía reconstruir el
 * marco: las dos superficies leían señales distintas. Aquí Marco se gradúa con
 * la MISMA función que usa Selección (`marcoCriteriosDesactualizado`, con la
 * configuración vigente normalizada y los mismos opcionales), así que no
 * pueden volver a contradecirse.
 */
import type { CalcMuestraAulasState, CalcMuestraWorkspace } from "../../../../api/client";
import type { ChromeStatusTone } from "../../../../components/ModuleCommandBar";
import type { GuideStatus } from "../../sharedCore";
import { marcoCriteriosDesactualizado } from "../shared/frame";
import { normalizeUniversityAulasConfig } from "../shared/study";

export type EstadoRecorrido = { tone: ChromeStatusTone; label: string };

export const SECCIONES_RECORRIDO = ["definicion", "marco", "calculo", "aulas", "salidas"] as const;
export type SeccionRecorrido = (typeof SECCIONES_RECORRIDO)[number];

const ESTADO: Record<GuideStatus, EstadoRecorrido> = {
  ready: { tone: "success", label: "Listo" },
  working: { tone: "warn", label: "En curso" },
  pending: { tone: "neutral", label: "Pendiente" },
};

const POR_RECONSTRUIR: EstadoRecorrido = { tone: "warn", label: "Por reconstruir" };

/**
 * true si el marco se construyó con criterios que ya no rigen: la misma
 * condición con que Selección deja de dar el marco por listo. Selección la
 * evalúa dos veces y basta una (`buildClassroomLabModel`): con los opcionales
 * activos del motor (la señal de la mesa) y con los que el workspace guardó en
 * `motor_recorrido.decisiones`.
 */
export function marcoDesactualizadoDelWorkspace(
  frame: CalcMuestraAulasState["frame"] | null | undefined,
  workspace: CalcMuestraWorkspace,
  opcionalesActivos: string[] | null | undefined,
): boolean {
  const config = normalizeUniversityAulasConfig(workspace.aulas_config);
  const conOpcionales = (opcionales: string[]) => marcoCriteriosDesactualizado(
    frame,
    config.criterios_seleccion,
    config.teacher_type_orden,
    { config, opcionalesActivos: opcionales },
  );
  const guardados = (workspace.motor_recorrido?.decisiones as Record<string, unknown> | undefined)?.opcionalesActivos;
  const opcionalesGuardados = Array.isArray(guardados)
    ? guardados.filter((item): item is string => typeof item === "string")
    : [];
  return conOpcionales(opcionalesActivos ?? []) || conOpcionales(opcionalesGuardados);
}

/** Chip de cada sección; Marco dice "Por reconstruir" si el marco quedó desactualizado. */
export function estadosDelRecorrido(
  estados: Record<string, GuideStatus>,
  marcoDesactualizado: boolean,
): Record<SeccionRecorrido, EstadoRecorrido> {
  const de = (id: SeccionRecorrido) => ESTADO[estados[id] ?? "pending"];
  return {
    definicion: de("definicion"),
    marco: marcoDesactualizado && estados.marco === "ready" ? POR_RECONSTRUIR : de("marco"),
    calculo: de("calculo"),
    aulas: de("aulas"),
    salidas: de("salidas"),
  };
}
