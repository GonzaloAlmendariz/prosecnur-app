import type { MonitoreoAulasDashboard, MonitoreoState } from "../../../../../api/client";
import type { ClaveDeTema } from "../../../../../api/monitoreoTemasRevisados";
import { formatoConteo } from "../../../../../lib/formatoNumero";
import { diasDesdeElCorte, estadoDelModo, respuestasCambiadas } from "../../../core/barraComun";

/**
 * Lo que un corte deja abierto antes de entregarlo. "Corte listo" solo miraba que el corte existiera y tuviera
 * respuestas válidas, mientras otras vistas del mismo módulo pedían revisar 14 discrepancias. Cada tema sale de la
 * misma función que la vista a la que lleva, para que la cifra de aquí y la de allá sean la misma.
 */
export type TemaDelCorte = {
  clave: ClaveDeTema;
  rotulo: string;
  /** El conteo con su unidad o su base: "14 casos", "0 de 4 públicos". */
  cifra: string;
  /** La vista donde se revisa; sin ella el tema se resuelve con Actualizar. */
  destino?: { seccion: string; pestana: string };
};

export type LecturaDeTemas = {
  /** El corte de Control o de la hoja telefónica. */
  consultas: MonitoreoState | null;
  /** El corte de Avance, si el modo lo necesita aparte. */
  avance?: MonitoreoState | null;
};

export const conteo = (n: number, uno: string, varios: string) => `${formatoConteo(n)} ${n === 1 ? uno : varios}`;

/** Los de cualquier modo: la antigüedad del corte y lo que cambió en la plataforma desde el anterior. */
export function temasComunes(state: MonitoreoState | null, ahora: Date = new Date()): TemaDelCorte[] {
  if (!state) return [];
  const temas: TemaDelCorte[] = [];
  const estado = estadoDelModo({
    actualizando: false, cargando: false, hayEstado: true, generationStatus: state.generation_status ?? "complete",
    pendienteDeRecalcular: false, error: "", corte: { ...state, cambios_del_corte: null }, ahora,
  });
  const dias = diasDesdeElCorte(state.synced_at, ahora);
  if (estado.clave === "antiguo" && dias != null) temas.push({ clave: "antiguedad", rotulo: "Antigüedad del corte", cifra: conteo(dias, "día", "días") });
  const cambiadas = respuestasCambiadas(state);
  if (cambiadas > 0) temas.push({ clave: "cambios", rotulo: "Cambios en respuestas ya leídas", cifra: conteo(cambiadas, "respuesta", "respuestas") });
  return temas;
}

export function temasDeAulas({ avance }: LecturaDeTemas): TemaDelCorte[] {
  const tablero = avance?.dashboard?.aulas_universitarias_reports as MonitoreoAulasDashboard | null | undefined;
  const diseno = (tablero?.refuerzos as { diseno?: { sin_resolver?: unknown } } | null | undefined)?.diseno;
  const titulares = Number(diseno?.sin_resolver ?? 0);
  return titulares > 0
    ? [{ clave: "titulares", rotulo: "Titulares por resolver", cifra: conteo(titulares, "aula", "aulas"), destino: { seccion: "control", pestana: "brechas" } }]
    : [];
}

export type FamiliaConTemas = "telefonico" | "acreditacion" | "territorial" | "aulas";

/** "3 temas por revisar", o vacío sin temas. */
export function rotuloDeTemas(n: number): string {
  return n > 0 ? conteo(n, "tema por revisar", "temas por revisar") : "";
}
