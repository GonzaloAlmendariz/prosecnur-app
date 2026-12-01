import type { BootJobProgress } from "../../api/bootClient";
import type { ProyectoAbierto } from "../../features/project/types";
import {
  BACKEND_FASE_RELOJ,
  friendlyWarmupHeadline,
  isWarmupResult,
  titularDeCierre,
  warmupDisplaySteps,
  warmupPercent,
  type WarmupDisplayStep,
} from "./interpretarWarmup";

/**
 * La lectura de un proyecto abierto (ADR 0154): titular, porcentaje, fases y reloj, a partir del progreso crudo
 * que el proceso principal sondea en su backend. Usa las mismas funciones que la pantalla de carga de un solo
 * proyecto; lo único propio es de dónde salen los datos. El proceso principal sólo corre el warmup del backend, así
 * que no hay módulos de interfaz que precargar.
 */
export type LecturaProyecto = {
  titular: string;
  /** 0 a 100. En "abriendo" vale 0: la barra no tiene con qué medir. */
  porcentaje: number;
  fases: WarmupDisplayStep[];
  transcurridoMs: number;
};

/** `snap.progress` tal como llega de GET /api/jobs/<id>; lo demás no es progreso (BootGate hace la misma prueba). */
export function progresoDelJob(crudo: unknown): BootJobProgress | null {
  if (!crudo || typeof crudo !== "object" || Array.isArray(crudo)) return null;
  return "phase" in crudo ? (crudo as BootJobProgress) : null;
}

export function lecturaDeProyecto(proyecto: ProyectoAbierto, ahoraMs: number): LecturaProyecto {
  const inicio = proyecto.warmup.inicioMs ?? proyecto.abiertoEn;
  const transcurridoMs = Math.max(0, ahoraMs - inicio);
  const reloj = { ahoraMs, inicios: { [BACKEND_FASE_RELOJ]: inicio } };

  if (proyecto.estado === "abriendo" || proyecto.estado === "espera") {
    const fases = warmupDisplaySteps({
      projectPath: proyecto.estado === "abriendo" ? null : proyecto.path,
      frontendModules: {},
      backendTasks: [],
      backendProgress: null,
      backendEnabled: false,
      reloj,
    });
    return {
      titular: fases[0]?.label ?? "Abriendo el proyecto",
      porcentaje: 0,
      fases,
      transcurridoMs: proyecto.estado === "abriendo" ? Math.max(0, ahoraMs - proyecto.abiertoEn) : 0,
    };
  }

  const progreso = progresoDelJob(proyecto.warmup.progress);
  const tareas = isWarmupResult(proyecto.warmup.result) ? proyecto.warmup.result.tasks : [];
  const terminado = proyecto.estado === "listo";
  const fases = warmupDisplaySteps({
    projectPath: proyecto.path,
    frontendModules: {},
    backendTasks: tareas,
    backendProgress: progreso,
    backendEnabled: !terminado || tareas.length > 0,
    reloj,
  });
  const medido = warmupPercent({
    frontendModules: {},
    backendProgress: progreso,
    backendTasks: tareas,
    backendEnabled: true,
    frontendTotal: 0,
  });
  const porcentaje = terminado ? 100 : Math.max(1, Math.min(99, medido));
  const titular = titularDeCierre(
    friendlyWarmupHeadline(progreso?.message ?? "Preparando proyecto local...", "warming", porcentaje),
    fases,
  );
  return { titular, porcentaje, fases, transcurridoMs };
}

/** El que se prepara ahora (uno a la vez, regla 3 del ADR). */
export function proyectoQueSePrepara(lista: readonly ProyectoAbierto[]): ProyectoAbierto | null {
  return lista.find((p) => p.estado === "preparando") ?? null;
}

/** El abierto que se despliega en el lobby: el que se prepara o, si ninguno, el primero que se está abriendo. */
export function proyectoDesplegado(lista: readonly ProyectoAbierto[]): ProyectoAbierto | null {
  return proyectoQueSePrepara(lista) ?? lista.find((p) => p.estado === "abriendo") ?? null;
}

/** "En espera: empieza cuando termine X". */
export function textoEspera(lista: readonly ProyectoAbierto[]): string {
  const antes = proyectoQueSePrepara(lista);
  return `En espera: empieza cuando termine ${antes ? antes.nombre : "el anterior"}`;
}

export function ordenarAbiertos(lista: readonly ProyectoAbierto[]): ProyectoAbierto[] {
  return [...lista].sort((a, b) => a.abiertoEn - b.abiertoEn);
}

/** Los que pasaron a listo entre dos listas (para el aviso de dentro de un proyecto). */
export function recienListos(
  antes: readonly ProyectoAbierto[],
  ahora: readonly ProyectoAbierto[],
  excluirId: string | null,
): ProyectoAbierto[] {
  const previo = new Map(antes.map((p) => [p.id, p.estado]));
  return ahora.filter((p) => p.id !== excluirId && p.estado === "listo" && previo.has(p.id) && previo.get(p.id) !== "listo");
}

/** Archivo sin carpeta, para la línea monoespaciada del reciente. */
export function nombreDeArchivo(ruta: string): string {
  const normal = ruta.replace(/\\/g, "/");
  return normal.split("/").filter(Boolean).pop() ?? ruta;
}
