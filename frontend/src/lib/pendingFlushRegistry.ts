// =============================================================================
// pendingFlushRegistry — flushes pendientes de sincronización cliente→backend
// =============================================================================
// Guardar o duplicar un proyecto serializa la sesión del backend TAL CUAL está
// en ese instante. Cualquier autosave debounced (editor XLSForm, plan de
// gráficos, …) que todavía no despachó su POST deja el .pulso con estado viejo:
// en el path original localStorage lo enmascara, pero la copia duplicada nace
// sin ese amortiguador y el trabajo "desaparece" (G-13).
//
// Las features con autosave registran aquí un flusher; los flujos de guardado
// (`useProject.save/saveAs/duplicate`) los esperan ANTES de llamar a la API.
// Un flusher debe ser idempotente y resolver aunque no tenga nada pendiente.

type PendingFlusher = () => Promise<unknown>;

type Registro = { flusher: PendingFlusher; area: string };
const flushers = new Set<Registro>();

/** Registra un flusher y devuelve la función para des-registrarlo. `area` es
 *  el módulo que se nombra si su envío falla. */
export function registerPendingFlush(flusher: PendingFlusher, area = ""): () => void {
  const registro = { flusher, area };
  flushers.add(registro);
  return () => {
    flushers.delete(registro);
  };
}

/** Espera todos los flushes registrados. Nunca rechaza: un flusher caído no
 *  debe bloquear el guardado del proyecto. Devuelve las áreas cuyo envío
 *  falló, para decir qué quedó fuera del archivo. */
export async function flushPendingSyncs(): Promise<string[]> {
  const registros = [...flushers];
  const resultados = await Promise.allSettled(registros.map((r) => r.flusher()));
  const fallidas = registros.filter((r, i) => r.area && resultados[i].status === "rejected").map((r) => r.area);
  return [...new Set(fallidas)];
}

/** Solo para tests: vacía el registro. */
export function __resetPendingFlushRegistry(): void {
  flushers.clear();
}
