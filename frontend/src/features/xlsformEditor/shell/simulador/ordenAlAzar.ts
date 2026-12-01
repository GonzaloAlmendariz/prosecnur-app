// Probar formulario con el orden al azar de las opciones (mejora 3 del contraste con el manual, 2026-12-01). Una
// pregunta con `randomize=true` en `parameters` muestra sus opciones barajadas, como en la plataforma. El orden es
// estable durante la prueba: sale de `seed=${x}` si lo tiene (la misma semilla da el mismo orden) o de la semilla de
// la prueba y la fila; "Reiniciar" pide otra semilla y otro orden.

const ALEATORIO = /(^|\s)randomize=(true|yes)(\s|$)/i;
const SEMILLA = /(^|\s)seed=\$\{([^}]+)\}/;

/** ¿La pregunta pide sus opciones en orden al azar? */
export const pideOrdenAlAzar = (parameters: string | undefined) => ALEATORIO.test(parameters ?? "");

function generador(semilla: number): () => number {
  let a = semilla >>> 0 || 1;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

/**
 * Las opciones en el orden que verá el encuestado. Sin `randomize`, tal cual. `valores` trae las respuestas y cálculos
 * de la prueba (para leer la semilla de `seed=${x}`).
 */
export function opcionesEnOrden<T>(
  opciones: readonly T[],
  parameters: string | undefined,
  valores: Readonly<Record<string, unknown>>,
  semillaPrueba: number,
  fila: number,
): T[] {
  if (!pideOrdenAlAzar(parameters)) return [...opciones];
  const nombre = SEMILLA.exec(parameters ?? "")?.[2];
  const propia = nombre != null ? Number(valores[nombre]) : NaN;
  const azar = generador(Number.isFinite(propia) ? Math.floor(propia) : semillaPrueba + fila * 7919);
  const out = [...opciones];
  for (let i = out.length - 1; i > 0; i--) {
    const j = Math.floor(azar() * (i + 1));
    [out[i], out[j]] = [out[j]!, out[i]!];
  }
  return out;
}
