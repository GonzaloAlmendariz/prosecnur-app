/**
 * Curvas y llegadas de la reproducción sobre el lienzo de Monitoreo. Puras: el
 * tiempo entra como argumento (`ahora`, en ms de `performance.now()`), así que
 * se prueban sin reloj.
 *
 * API (Recorrido por GPS y GPS de la jornada):
 * - `suaveSalida(k)`: ease-out cúbica, 0→1.
 * - `rebote(k)`: ease-out-back, pasa de 1 y vuelve (el marcador que llega).
 * - `progreso(t0, ahora, demora, dura)`: 0→1 de una animación que empezó en
 *   `t0` tras `demora` ms; `t0` nulo (no llegó en esta reproducción) da 1.
 * - `RegistroDeLlegadas`: cuándo llegó cada formulario, el último y si alguno
 *   sigue animándose.
 */

export function suaveSalida(k: number): number {
  const x = Math.max(0, Math.min(1, k));
  return 1 - Math.pow(1 - x, 3);
}

/** easeOutBack: sube a ≈ 1.1 y se asienta en 1. */
export function rebote(k: number): number {
  const x = Math.max(0, Math.min(1, k));
  const c1 = 2.2;
  const c3 = c1 + 1;
  return 1 + c3 * Math.pow(x - 1, 3) + c1 * Math.pow(x - 1, 2);
}

export function progreso(t0: number | null | undefined, ahora: number, demora: number, dura: number): number {
  if (t0 == null) return 1;
  return Math.max(0, Math.min(1, (ahora - t0 - demora) / Math.max(1, dura)));
}

/** Lo que dura, en ms, la animación más larga de una llegada (tramo, rebote, onda y tarjeta). */
export const DURACION_DE_LLEGADA_MS = 3300;

export class RegistroDeLlegadas {
  private readonly llegadas = new Map<string, number>();

  marcar(id: string, ahora: number) {
    this.llegadas.set(id, ahora);
  }

  limpiar() {
    this.llegadas.clear();
  }

  t0(id: string): number | null {
    return this.llegadas.get(id) ?? null;
  }

  /** El último que llegó: el único con tarjeta emergente. */
  ultima(): string | null {
    let id: string | null = null;
    let t = -Infinity;
    for (const [clave, valor] of this.llegadas) {
      if (valor >= t) {
        t = valor;
        id = clave;
      }
    }
    return id;
  }

  /** ¿Alguna llegada sigue animándose? Mientras sí, el lienzo se repinta. */
  animando(ahora: number, ventana = DURACION_DE_LLEGADA_MS): boolean {
    for (const valor of this.llegadas.values()) if (ahora - valor < ventana) return true;
    return false;
  }

  /** ¿Llegó hace menos de `ms`? (la casilla y la marca del horario hacen su pulso). */
  reciente(id: string, ahora: number, ms = 700): boolean {
    const t0 = this.llegadas.get(id);
    return t0 != null && ahora - t0 < ms;
  }
}
