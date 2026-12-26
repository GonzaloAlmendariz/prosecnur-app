/**
 * La unidad y los límites de cada parámetro numérico del Cálculo de muestra.
 *
 * El motor guarda proporciones (0.05). La persona escribe y lee en la unidad
 * del oficio: 5 puntos, 60 %, 30 casos. Aquí vive la conversión, para que el
 * mismo dato no se escriba de dos maneras según la pantalla.
 *
 * `posible` son los límites del motor (`.cm_normalize_parametros`): fuera de
 * ellos reemplazaría el número por su valor inicial, así que no se le envía.
 * `habitual` es más angosto: lo escrito vale, pero el campo propone otro.
 */
export type ClaveDeMagnitud =
  | "e" | "e_media" | "p" | "tasa_respuesta" | "oversample_pct" | "cobertura_objetivo" | "tau"
  | "tasa_contacto" | "tasa_elegibilidad" | "confianza" | "deff" | "z" | "cv"
  | "n_minimo_estrato" | "tope_operativo" | "promedio_conglomerado";

export type Magnitud = {
  /** Se lee dentro del campo, a la derecha. Vacía si el número no tiene unidad. */
  unidad: "" | "%" | "puntos" | "casos" | "personas";
  /** Factor entre el valor guardado y el del campo. */
  factor: 1 | 100;
  entero?: boolean;
  /** Límites en la unidad del campo. */
  posible: readonly [number, number];
  habitual: readonly [number, number];
};

const porcentaje = (posible: readonly [number, number], habitual = posible): Magnitud =>
  ({ unidad: "%", factor: 100, posible, habitual });

const MAGNITUDES: Record<ClaveDeMagnitud, Magnitud> = {
  e: { unidad: "puntos", factor: 100, posible: [0.1, 50], habitual: [0.5, 20] },
  e_media: porcentaje([0.1, 50], [0.5, 30]),
  p: porcentaje([0.0001, 99.9999], [1, 99]),
  tasa_respuesta: porcentaje([1, 100]),
  tasa_contacto: porcentaje([1, 100]),
  tasa_elegibilidad: porcentaje([1, 100]),
  cobertura_objetivo: porcentaje([1, 100]),
  tau: porcentaje([0, 100], [1, 100]),
  oversample_pct: porcentaje([0, 200], [1, 100]),
  confianza: porcentaje([50, 99.99], [80, 99.9]),
  deff: { unidad: "", factor: 1, posible: [1, 10], habitual: [1, 5] },
  z: { unidad: "", factor: 1, posible: [0.5, 5], habitual: [1.2, 3.3] },
  cv: { unidad: "", factor: 1, posible: [0.01, 10], habitual: [0.05, 3] },
  n_minimo_estrato: { unidad: "casos", factor: 1, entero: true, posible: [0, 10000], habitual: [0, 1000] },
  tope_operativo: { unidad: "casos", factor: 1, entero: true, posible: [0, 100000], habitual: [0, 100000] },
  promedio_conglomerado: { unidad: "personas", factor: 1, entero: true, posible: [1, 1000], habitual: [2, 500] },
};

const LIBRE: Magnitud = { unidad: "", factor: 1, posible: [-Infinity, Infinity], habitual: [-Infinity, Infinity] };

export function magnitudDe(clave: string): Magnitud {
  return (MAGNITUDES as Record<string, Magnitud | undefined>)[clave] ?? LIBRE;
}

const redondo = (n: number, digitos = 8) => Number(n.toFixed(digitos));

/** Lo guardado, en la unidad del campo: 0.05 se lee "5". */
export function enUnidad(valor: number | null | undefined, m: Magnitud): string {
  return typeof valor === "number" && Number.isFinite(valor) ? String(redondo(valor * m.factor, 4)) : "";
}

/** "7", "7,5", "7 %" o "7 puntos". Null mientras está incompleto o no es un número. */
export function leerNumero(texto: string): number | null {
  const t = texto.trim().replace(/\s*(%|pp|puntos?|casos?|personas?)$/i, "").replace(",", ".");
  return /^-?\d+(\.\d+)?$/.test(t) ? Number(t) : null;
}

export type Lectura =
  | { estado: "ilegible" }
  | {
    estado: "bien" | "inusual" | "imposible";
    /** En la forma en que se guarda. */
    guardar: number;
    aviso: string | null;
    /** El valor probable, en la unidad del campo. Se aplica solo con su botón. */
    probable: number | null;
  };

const dentro = (n: number, [min, max]: readonly [number, number]) => n >= min && n <= max;

export function conUnidad(n: number, m: Magnitud): string {
  return m.unidad ? `${redondo(n, 4)} ${m.unidad === "puntos" && n === 1 ? "punto" : m.unidad}` : String(redondo(n, 4));
}

/** Lee lo escrito y lo compara con los límites, sin cambiarlo. */
export function leer(texto: string, m: Magnitud): Lectura {
  const leido = leerNumero(texto);
  if (leido == null) return { estado: "ilegible" };
  const n = m.entero ? Math.round(leido) : leido;
  const guardar = redondo(n / m.factor);
  // Sin sobremuestra, sin mínimo o sin tope son decisiones, no errores de unidad.
  if (dentro(n, m.habitual) || (n === 0 && m.posible[0] === 0)) return { estado: "bien", guardar, aviso: null, probable: null };
  const posible = dentro(n, m.posible);
  const [min, max] = posible ? m.habitual : m.posible;
  const plural = m.unidad !== "" && m.unidad !== "%" && n !== 1;
  const candidato = m.factor === 100 ? redondo(n < min ? n * 100 : n / 100, 4) : null;
  return {
    estado: posible ? "inusual" : "imposible",
    guardar,
    aviso: n < min
      ? `${conUnidad(n, m)} ${plural ? "son inferiores" : "es inferior"} a ${conUnidad(min, m)}`
      : `${conUnidad(n, m)} ${plural ? "son superiores" : "es superior"} a ${conUnidad(max, m)}`,
    probable: candidato != null && dentro(candidato, m.habitual) ? candidato : null,
  };
}
