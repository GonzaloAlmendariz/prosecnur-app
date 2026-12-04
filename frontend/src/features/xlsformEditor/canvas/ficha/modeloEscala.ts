// Inicio, fin y paso de una escala numérica (`range`), leídos y escritos en la columna `parameters`. Antes solo se
// cambiaban en el Editor XLSForm y la escala quedaba de 1 a 10 (capacitación del 2026-12-04).

export type Escala = { start: number; end: number; step: number };

/** Lo que usa la plataforma de campo cuando `parameters` viene vacío. */
export const ESCALA_POR_DEFECTO: Escala = { start: 1, end: 10, step: 1 };

const CLAVES = ["start", "end", "step"] as const;

function pares(raw: string | undefined): [string, string][] {
  return (raw ?? "").split(/[;,\s]+/).filter(Boolean).map((p) => {
    const i = p.indexOf("=");
    return i < 0 ? [p, ""] : [p.slice(0, i), p.slice(i + 1)];
  });
}

export function leerEscala(parameters: string | undefined): Escala {
  const out = { ...ESCALA_POR_DEFECTO };
  for (const [k, v] of pares(parameters)) {
    const n = Number(v);
    if ((CLAVES as readonly string[]).includes(k) && v !== "" && Number.isFinite(n)) out[k as keyof Escala] = n;
  }
  return out;
}

/** Escribe inicio, fin y paso, y conserva cualquier otro parámetro que ya tuviera la fila. */
export function escribirEscala(escala: Escala, anterior?: string): string {
  const otros = pares(anterior).filter(([k]) => !(CLAVES as readonly string[]).includes(k)).map(([k, v]) => (v ? `${k}=${v}` : k));
  return [`start=${escala.start}`, `end=${escala.end}`, `step=${escala.step}`, ...otros].join(" ");
}

/** Por qué la escala no se puede usar así, o null si está bien. */
export function avisoEscala(escala: Escala): string | null {
  if (!(escala.step > 0)) return "El intervalo debe ser mayor que 0.";
  if (escala.end <= escala.start) return "El máximo debe ser mayor que el mínimo.";
  return null;
}

/** Los valores que ve el encuestado, para la vista previa. Una escala larga se resume: los tres primeros y el último. */
export function valoresEscala(escala: Escala, tope = 21): (number | null)[] {
  if (avisoEscala(escala)) return [];
  const n = Math.floor((escala.end - escala.start) / escala.step + 1e-9) + 1;
  const valor = (i: number) => Math.round((escala.start + i * escala.step) * 1e6) / 1e6;
  if (n <= tope) return Array.from({ length: n }, (_, i) => valor(i));
  return [valor(0), valor(1), valor(2), null, valor(n - 1)];
}
