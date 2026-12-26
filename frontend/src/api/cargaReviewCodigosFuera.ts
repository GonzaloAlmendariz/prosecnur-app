// Carga › Revisión: códigos de la base que la lista de su pregunta no tiene
// (`.carga_review_codigos_fuera`, recorrido del 10-12). Antes la comprobación
// "Códigos de las opciones" decía "Coinciden con su lista" sin mirar los valores,
// y un 7 en una escala de 1 a 4 llegaba a la base limpia. Avisa, no bloquea.

export type CargaReviewCodigoFuera = {
  /** La pregunta (name del formulario). */
  variable: string;
  /** La lista de opciones de la pregunta. */
  lista: string;
  /** Hasta cinco códigos distintos que la lista no tiene. */
  codigos: string[];
  /** Casos con al menos uno de esos códigos. */
  casos: number;
  /** Ya se decidió en Validación y la base está cerrada. */
  resuelta?: boolean;
};

export type CargaReviewCodigosFuera = {
  /** Preguntas por decidir. */
  n: number;
  /** Cuándo se cerró la base con las preguntas resueltas (UTC), o "" si no hay ninguna. */
  resueltoEn?: string;
  preguntas: CargaReviewCodigoFuera[];
};

function registro(value: unknown): Record<string, unknown> {
  return value && typeof value === "object" && !Array.isArray(value) ? (value as Record<string, unknown>) : {};
}

// R puede entregar un escalar como vector de largo uno.
function escalar(value: unknown): unknown {
  return Array.isArray(value) && value.length === 1 ? value[0] : value;
}

function texto(value: unknown): string {
  const v = escalar(value);
  return typeof v === "string" ? v.trim() : typeof v === "number" ? String(v) : "";
}

function entero(value: unknown): number {
  const v = Number(escalar(value));
  return Number.isFinite(v) && v > 0 ? Math.round(v) : 0;
}

/** `null` cuando el motor no pudo leer el instrumento; `{ n: 0 }` cuando leyó y todo está en su lista. */
export function normalizeCargaReviewCodigosFuera(raw: unknown): CargaReviewCodigosFuera | null {
  if (raw == null) return null;
  const r = registro(raw);
  if (!("preguntas" in r) && !("n" in r)) return null;
  const filas = Array.isArray(r.preguntas) ? r.preguntas : [];
  const preguntas = filas
    .map((fila) => registro(fila))
    .map((fila): CargaReviewCodigoFuera => ({
      variable: texto(fila.variable),
      lista: texto(fila.lista),
      codigos: (Array.isArray(fila.codigos) ? fila.codigos : [fila.codigos]).map(texto).filter(Boolean),
      casos: entero(fila.casos),
      resuelta: escalar(fila.resuelta) === true,
    }))
    .filter((fila) => fila.variable.length > 0 && fila.casos > 0);
  return { n: preguntas.filter((p) => !p.resuelta).length, resueltoEn: texto(r.resuelto_en), preguntas };
}
