/**
 * En qué forma se convierte cada gráfico al comparar ("Comparar por"). Es la regla del prototipo aprobado
 * (`tmp/revamp-comparar/js/formas.js`) llevada a la app tal cual: árbol de decisión por familias, formas admisibles con
 * su causa, umbrales en unidades de lámina (1280 x 720) y elección de hasta 12 grupos. Diseño:
 * `docs/qa/diseno-comparar-graficos-2026-11-24.md`, secciones 2 y 3.
 *
 * La regla no sabe qué dibuja la app. `formaEnLaApp` la cruza con las formas ya construidas (sección 8: barras
 * pegadas, barras apiladas y mapa de calor en la tanda 1; donas en la 2; puntos y lista en la 3; tabla y radar
 * superpuesto en la 4; cifras en la 5; paneles, puntos unidos, líneas superpuestas, sustitución y la tabla de una fila
 * de cifras en la 6). Una forma que no se dibujara dejaría el gráfico sin comparar con su motivo.
 *
 * Dos o más gráficos comparados de la misma familia en una escena toman la misma forma: la del que admite menos
 * (`formaDeDos` del prototipo, generalizada en `formaDeLaEscena`).
 *
 * La forma sale del número de grupos y de respuestas que publica el motor, del largo de sus rótulos y del lugar: no se
 * calcula ninguna cifra. Archivo puro: lo prueba `formaComparada.test.ts` con los casos de `probar-formas.cjs`.
 */

export const MAX_GRUPOS = 12;
const MAX_DONAS = 3;
/** Tope de respuestas de una dona (decisión del dueño del producto; tabla de capacidad, `91b6e72e1`). */
const MAX_RESPUESTAS_EN_DONAS = 5;

export type TipoDeComparar =
  | "cifra"
  | "promedio"
  | "media"
  | "hallazgo"
  | "fila"
  | "dona"
  | "escala"
  | "barras"
  | "multiple"
  | "ranking"
  | "tabla"
  | "bateria"
  | "tablaBateria"
  | "radar"
  | "mapaCalor"
  | "lineas"
  | "lineasVarias"
  | "dispersion"
  | "mapa"
  | "cobertura"
  | "areas"
  | "areasCobertura"
  | "cruce";

export type FormaDeComparar =
  | "pegadas"
  | "puntos"
  | "apiladas"
  | "donas"
  | "calor"
  | "calorGirado"
  | "cifras"
  | "lista"
  | "superpuestas"
  | "paneles"
  | "tabla"
  | "emparejados"
  | "sustitucion";

export type Familia = "cifra" | "fila" | "division" | "opciones" | "bateria" | "plano";

export const NOMBRES: Readonly<Record<Exclude<FormaDeComparar, "sustitucion">, string>> = {
  pegadas: "Barras pegadas",
  puntos: "Puntos",
  apiladas: "Barras apiladas",
  donas: "Donas",
  calor: "Mapa de calor",
  calorGirado: "Mapa de calor",
  cifras: "Cifras",
  lista: "Lista",
  superpuestas: "Superpuestas",
  paneles: "Paneles",
  tabla: "Tabla",
  emparejados: "Puntos unidos",
};

export const FAMILIA: Readonly<Record<TipoDeComparar, Familia>> = {
  cifra: "cifra",
  promedio: "cifra",
  media: "cifra",
  hallazgo: "cifra",
  fila: "fila",
  dona: "division",
  escala: "division",
  barras: "opciones",
  multiple: "opciones",
  ranking: "opciones",
  tabla: "opciones",
  bateria: "bateria",
  tablaBateria: "bateria",
  radar: "bateria",
  mapaCalor: "bateria",
  lineas: "plano",
  lineasVarias: "plano",
  dispersion: "plano",
  mapa: "plano",
  cobertura: "plano",
  areas: "plano",
  areasCobertura: "plano",
  cruce: "plano",
};

/** Lugares de referencia del prototipo, en unidades de lámina. */
export const LUGARES = { foco: { w: 1136, h: 464 }, uno: { w: 909, h: 436 }, dos: { w: 548, h: 464 }, tarjeta: { w: 664, h: 464 } } as const;

/**
 * Lo que la regla necesita de un gráfico comparado. `g` grupos con casos, `k` respuestas (filas), `w` y `h` el lugar en
 * unidades de lámina. `letras`: largo del rótulo de cada grupo; `palabra`: la palabra más larga de los grupos;
 * `palabraOp` y `opLetras`: la palabra y el rótulo más largos de las respuestas. Los demás campos son de tipos
 * concretos (ítems de una batería, series de unas líneas, segmentos de un cruce).
 */
export type ContextoDeForma = {
  tipo: TipoDeComparar;
  g: number;
  k: number;
  w: number;
  h: number;
  multiple?: boolean;
  letras?: readonly number[];
  palabra?: number;
  palabraOp?: number;
  opLetras?: number;
  items?: number;
  series?: number;
  categorias?: number;
  segmentos?: number;
  columnas?: number;
};

/** Forma automática: `forma` o, si no se puede, `forma: null` con su causa. */
export type FormaElegida = { forma: FormaDeComparar | null; causa?: string };

// Un campo que el tipo no trae vale NaN, como `undefined` en el prototipo: toda comparación con él es falsa.
const n = (x: number | undefined): number => (x === undefined ? Number.NaN : x);

/** Diámetro que toca a cada dona con `g` grupos en el lugar. */
export const diametroDeDonas = (c: ContextoDeForma): number =>
  c.g === 2 && c.w >= 900
    ? Math.min((c.w - 510) / 2, c.h - 130)
    : Math.min((c.w - (c.w >= 900 ? 272 : 0)) / c.g - 28, c.h - (c.w >= 900 ? 124 : 152) - 26 * c.k);

export function mediana(l: readonly number[] | undefined): number {
  if (!l || !l.length) return 0;
  const o = [...l].sort((a, b) => a - b);
  return o[Math.floor((o.length - 1) / 2)] + (o.length % 2 ? 0 : (o[o.length / 2] - o[o.length / 2 - 1]) / 2);
}

/** Ancho mínimo de líneas superpuestas: por debajo, las cifras de su tabla se pisan (en "Tres en fila", 361). */
const ANCHO_MINIMO_DE_LINEAS = 500;
/** Diámetro mínimo con que un radar superpuesto se lee, en unidades de lámina. */
const DIAMETRO_MINIMO_DE_RADAR = 120;

/**
 * Diámetro estimado del radar superpuesto: el marco ocupa un 42 % del lugar y deja a cada lado el ancho del nombre de eje
 * más largo (`anchoDeLosEjes`, hasta 7 em de 19); en un lugar angosto (menos de 1000), con pocos ejes la tabla es baja y el marco también (unos 40 por eje); en el foco la escena agranda la letra y no se acota.
 * Medido en el arnés (2026-11-25): un gráfico con 3 ejes largos, 93; con 5, 186; el foco con 3, 202.
 */
export const diametroDeRadar = (c: ContextoDeForma): number => {
  const rot = Math.min(7, (c.opLetras ?? 0) * 0.52 + 0.4);
  const ancho = c.w * 0.42 - 2 * Math.max(0, rot * 0.92 - 1) * 19;
  const alto = Number.isFinite(c.items) && c.w < 1000 ? 40 * (c.items as number) - 27 : Infinity;
  return Math.min(ancho, alto, c.h - 16);
};

const columnaDeCalor = (c: ContextoDeForma): number => (c.w - Math.min(260, c.w * (c.g > 8 ? 0.2 : 0.28))) / (c.g + 1);

type MinimoDePanel = readonly [number, number, boolean?];
const MIN_PANEL: Readonly<Record<"mapa" | "cobertura" | "radar" | "otro", MinimoDePanel>> = { mapa: [320, 180], cobertura: [320, 180], radar: [250, 220, true], otro: [340, 170] };

/**
 * Alto mínimo del lugar para las cifras por grupo: el título y el pie del bloque más el Total y una fila de cifras en
 * su piso (`cifras.css`). Por debajo, las cifras pasan a la lista, una barra corta por grupo: nunca se cortan.
 */
export const ALTO_MINIMO_DE_CIFRAS = 200;

/** Geometría mínima de cada forma, en unidades de lámina. */
export const cabe = {
  pegadas: (c: ContextoDeForma): boolean => c.g <= 4 && c.k * (20 * c.g + 8) + 72 <= c.h,
  puntos: (c: ContextoDeForma): boolean => c.g <= 5 && c.w >= 436 + 56 * c.g && 34 * c.k + 72 <= c.h,
  apiladas: (c: ContextoDeForma): boolean => c.k <= 7 && (c.g + 1) * 28 + 72 <= c.h,
  donas: (c: ContextoDeForma): boolean => c.g <= (c.w < 900 ? 2 : MAX_DONAS) && c.k <= MAX_RESPUESTAS_EN_DONAS && diametroDeDonas(c) >= 150,
  calor: (c: ContextoDeForma): boolean => c.g <= MAX_GRUPOS && columnaDeCalor(c) >= 50,
  paneles: (c: ContextoDeForma, min: MinimoDePanel): boolean => {
    const g = c.g;
    const col = g <= 3 ? g : g === 4 ? (c.w / 4 >= min[0] && min[2] ? 4 : 2) : 3;
    const fil = Math.ceil(g / col);
    return g <= 6 && (c.w - 24 * (col - 1)) / col >= min[0] && (c.h - 56 - 16 * (fil - 1)) / fil >= min[1];
  },
};

/* El mapa derecho necesita que cada nombre de grupo entre en su columna; el girado, que entre cada respuesta en la suya. */
const derechoCabe = (c: ContextoDeForma): boolean => cabe.calor(c) && (c.palabra ?? 0) * 6.9 <= columnaDeCalor(c) + 4;
const giradoCabe = (c: ContextoDeForma): boolean =>
  c.k <= 8 &&
  (c.w - Math.min(c.w * 0.34, Math.max(0, ...(c.letras ?? [])) * 8.2 + 14) - 124) / c.k >= Math.max(64, (c.palabraOp ?? 0) * 8) &&
  (c.g + 1) * 24 + 110 <= c.h;

/** Mapa de calor derecho (grupos en columnas) o girado (grupos en filas, si sus rótulos son largos o no entran). */
export const calorDe = (c: ContextoDeForma): "calor" | "calorGirado" =>
  mediana(c.letras) > 14 && c.k <= 8 && giradoCabe(c) ? "calorGirado" : derechoCabe(c) ? "calor" : giradoCabe(c) ? "calorGirado" : "calor";

/** La tabla, con los grupos en columnas; si no entran, en filas. `null` si no cabe. */
export function tablaDe(c: ContextoDeForma): "recta" | "girada" | null {
  const nn = c.g + 1;
  const col = Math.min(c.w < 700 ? 88 : 132, Math.max(62, (c.w * 0.7) / nn));
  const e = c.tipo === "fila" ? 0.72 : 0.8;
  const recta =
    c.w - col * nn >= Math.max(c.w * (1 - e), ((c.opLetras ?? 0) * 7.2) / ((c.h - 140) / c.k >= 32 ? 2 : 1) + 24) &&
    (c.palabra ?? 0) * 7.4 <= col - 2 &&
    (mediana(c.letras) <= 30 || col >= 110);
  return recta ? "recta" : giradoCabe(c) ? "girada" : null;
}

const calorCabe = (c: ContextoDeForma): boolean => calorDe(c) === "calorGirado" || derechoCabe(c);
// `calorDe` se usa también en el respaldo temporal, más abajo.
const conItems = (c: ContextoDeForma): ContextoDeForma => ({ ...c, k: n(c.items) });
const esDeItems = (c: ContextoDeForma): boolean => c.tipo === "bateria" || c.tipo === "radar";

function deOpciones(c: ContextoDeForma, sinPegadas = false): FormaDeComparar {
  if (!sinPegadas && c.g <= 3 && cabe.pegadas(c)) return "pegadas";
  if (c.g <= 5 && cabe.puntos(c)) return "puntos";
  return calorDe(c);
}

/** Forma de la matriz (sección 2.3), antes de mirar si el mapa de calor o la tabla caben en el ancho. */
function matriz(c: ContextoDeForma): FormaElegida {
  const t = c.tipo;
  const enAlto = c.h >= ALTO_MINIMO_DE_CIFRAS;
  if (t === "cifra" || t === "media") return { forma: c.g <= 4 && enAlto ? "cifras" : "lista" };
  if (t === "promedio") return { forma: c.g <= 3 && enAlto ? "cifras" : "lista" };
  if (t === "hallazgo") return { forma: c.g <= 4 && enAlto ? "cifras" : "lista" };
  if (t === "fila") return { forma: "tabla" };
  if (t === "dona") return { forma: cabe.donas(c) ? "donas" : c.k <= 7 ? "apiladas" : deOpciones(c) };
  if (t === "escala") return { forma: c.k <= 7 ? "apiladas" : deOpciones(c) };
  if (t === "barras" || t === "multiple") return { forma: deOpciones(c) };
  if (t === "ranking") return { forma: deOpciones(c, true) };
  if (t === "tabla") return { forma: c.g <= 8 ? "tabla" : calorDe(c) };
  if (t === "tablaBateria") return { forma: c.g <= 5 ? "tabla" : calorDe(c) };
  if (t === "bateria") return { forma: n(c.items) * c.g <= 12 && c.w >= 900 ? "apiladas" : cabe.puntos(conItems(c)) ? "puntos" : calorDe(conItems(c)) };
  if (t === "radar") {
    const e = conItems(c);
    if (c.g <= 3 && n(c.items) <= 8 && c.w >= 900 && diametroDeRadar(c) >= DIAMETRO_MINIMO_DE_RADAR) return { forma: "superpuestas" };
    if (c.g === 4 && cabe.paneles(c, MIN_PANEL.radar)) return { forma: "paneles" };
    return { forma: c.g <= 5 && cabe.puntos(e) ? "puntos" : calorDe(e) };
  }
  if (t === "lineas") return { forma: c.g <= 5 && c.w >= ANCHO_MINIMO_DE_LINEAS ? "superpuestas" : calorDe(c) };
  if (t === "lineasVarias") {
    const max = n(c.series) <= 3 ? 6 : 4;
    return c.g <= max ? { forma: "paneles" } : { forma: null, causa: `Hasta ${max} grupos.` };
  }
  if (t === "dispersion") return c.g === 2 && n(c.categorias) <= 12 ? { forma: "emparejados" } : c.g <= 6 ? { forma: "paneles" } : { forma: null, causa: "Hasta 6 grupos." };
  if (t === "mapa") return { forma: c.g <= 3 && cabe.paneles(c, MIN_PANEL.mapa) ? "paneles" : c.g === 4 && c.w >= 1100 ? "paneles" : calorDe(c) };
  if (t === "cobertura") return { forma: c.g <= 3 && cabe.paneles(c, MIN_PANEL.cobertura) ? "paneles" : calorDe(c) };
  if (t === "areas") return { forma: c.g <= 5 && cabe.puntos(c) ? "puntos" : calorDe(c) };
  if (t === "areasCobertura") return { forma: c.g === 2 && cabe.pegadas(c) ? "pegadas" : c.g <= 5 && cabe.puntos(c) ? "puntos" : calorDe(c) };
  if (t === "cruce") return { forma: (c.g === 2 && n(c.segmentos) <= 6) || (c.g === 3 && n(c.segmentos) <= 4) ? "paneles" : "sustitucion" };
  if (t === "mapaCalor") return { forma: (c.g === 2 && n(c.columnas) <= 4) || (c.g === 3 && n(c.columnas) <= 3) ? "paneles" : "sustitucion" };
  return { forma: null, causa: "Este gráfico no se compara." };
}

/** Forma automática: la de la matriz; la última palabra la tiene el ancho. */
export function automatica(c: ContextoDeForma): FormaElegida {
  const a = matriz(c);
  const e = esDeItems(c) ? conItems(c) : c;
  return (a.forma !== null && a.forma.startsWith("calor") && !calorCabe(e)) || (a.forma === "tabla" && !tablaDe(e)) ? { forma: null, causa: `No caben los ${c.g} grupos en este ancho.` } : a;
}

type Ofrecida = "donas" | "pegadas" | "puntos" | "apiladas" | "calor" | "tabla" | "cifras" | "lista" | "superpuestas" | "paneles";

/** Formas que la lista "Forma" muestra en cada tipo, con su causa cuando no se puede. */
const OFRECE: Partial<Record<TipoDeComparar, readonly Ofrecida[]>> = {
  dona: ["donas", "pegadas", "puntos", "apiladas", "calor", "tabla"],
  barras: ["pegadas", "puntos", "apiladas", "calor", "tabla"],
  multiple: ["pegadas", "puntos", "apiladas", "calor", "tabla"],
  ranking: ["puntos", "pegadas", "calor", "tabla"],
  escala: ["apiladas", "pegadas", "puntos", "calor", "tabla"],
  bateria: ["apiladas", "puntos", "calor", "tabla"],
  cifra: ["cifras", "lista"],
  promedio: ["cifras", "lista"],
  media: ["cifras", "lista"],
  hallazgo: ["cifras", "lista"],
  fila: ["tabla"],
  tabla: ["tabla", "pegadas", "puntos", "calor"],
  radar: ["superpuestas", "puntos", "calor", "tabla"],
  lineas: ["superpuestas", "calor", "tabla"],
  mapa: ["paneles", "puntos", "calor", "tabla"],
  areas: ["puntos", "pegadas", "calor", "tabla"],
};

const num = (x: number, uno: string, muchos: string): string => `${x} ${x === 1 ? uno : muchos}`;

/** Por qué una forma no se puede en este gráfico; `null` si se puede. */
export function causaDe(forma: Ofrecida, c: ContextoDeForma): string | null {
  const bat = esDeItems(c);
  const e = bat ? conItems(c) : c;
  const quien: [string, string] = c.tipo === "mapa" || c.tipo === "areas" ? ["área", "áreas"] : bat ? ["pregunta", "preguntas"] : ["respuesta", "respuestas"];
  if ((forma === "donas" || forma === "apiladas") && c.multiple) return "Cada persona pudo marcar varias respuestas: no suman 100 %.";
  if (forma === "donas") return c.g > MAX_DONAS ? "Hasta 3 grupos." : c.k > MAX_RESPUESTAS_EN_DONAS ? "Hasta 5 respuestas." : cabe.donas(c) ? null : "No caben en este ancho.";
  if (forma === "apiladas") {
    if (c.tipo === "bateria") return n(c.items) * c.g > 12 ? `Son ${n(c.items) * c.g} filas: hasta 12.` : c.w < 900 ? "No caben en este ancho." : null;
    return c.k > 7 ? "Hasta 7 respuestas." : cabe.apiladas(c) ? null : "No caben en este alto.";
  }
  if (forma === "pegadas") return cabe.pegadas(e) && !bat ? null : c.g > 4 ? "Hasta 4 grupos." : `No caben las ${num(e.k, ...quien)} con ${num(c.g, "grupo", "grupos")}.`;
  if (forma === "puntos") return cabe.puntos(e) ? null : c.g > 5 ? "Hasta 5 grupos." : c.w < 436 + 56 * c.g ? "No caben en este ancho." : `No caben las ${num(e.k, ...quien)}.`;
  if (forma === "cifras") return c.g > 4 ? "Hasta 4 grupos." : c.h < ALTO_MINIMO_DE_CIFRAS ? "No caben en este alto." : null;
  if (forma === "superpuestas") return c.tipo === "radar" ? (c.g > 3 ? "Hasta 3 grupos." : c.w < 900 || diametroDeRadar(c) < DIAMETRO_MINIMO_DE_RADAR ? "No caben en este ancho." : null) : c.g > 5 ? "Hasta 5 grupos." : c.w < ANCHO_MINIMO_DE_LINEAS ? "No caben en este ancho." : null;
  if (forma === "paneles") return automatica(c).forma === "paneles" ? null : c.tipo === "mapa" ? (c.g > 4 ? "Hasta 4 grupos." : "No caben en este ancho.") : "Hasta 4 grupos.";
  if (forma === "calor") return calorCabe(e) ? null : `No caben los ${c.g} grupos.`;
  if (forma === "tabla") return !tablaDe(e) ? `No caben los ${c.g} grupos.` : c.g > 12 ? "Hasta 12 grupos." : null;
  return null;
}

export type FormaOfrecida = { forma: FormaDeComparar; nombre: string; causa: string | null; auto: boolean };

/** La lista "Ver como" de un gráfico: cada forma que ofrece su tipo, con su causa y la automática marcada. */
export function verComo(c: ContextoDeForma): FormaOfrecida[] {
  const auto = automatica(c).forma;
  return (OFRECE[c.tipo] ?? []).map((f) => {
    const forma: FormaDeComparar = f === "calor" ? calorDe(esDeItems(c) ? conItems(c) : c) : f;
    return { forma, nombre: NOMBRES[f], causa: causaDe(f, c), auto: forma === auto };
  });
}

/** La forma que se dibuja: la pedida si se puede; si no, la automática. */
export function elegir(c: ContextoDeForma, pedida?: FormaDeComparar | "auto" | null): FormaElegida {
  const a = automatica(c);
  if (!pedida || pedida === "auto" || !a.forma) return a;
  const o = verComo(c).find((x) => x.forma === pedida || (pedida === "calor" && x.forma === "calorGirado") || (pedida === "calorGirado" && x.forma === "calor"));
  return o && !o.causa ? { forma: o.forma } : a;
}

/**
 * Grupos que se comparan. Con más de 12, los 12 de mayor base, en el orden del cuestionario; nunca por su cifra.
 * `elegidos`: los que marcó el lector (con dos o más con casos valen esos).
 */
export function gruposElegidos<T extends { cod: string; base: number }>(grupos: readonly T[], elegidos?: readonly string[] | null): T[] {
  const con = grupos.filter((g) => g.base > 0);
  if (elegidos && elegidos.length) {
    const s = con.filter((g) => elegidos.includes(g.cod));
    if (s.length >= 2) return s.slice(0, MAX_GRUPOS);
  }
  if (con.length <= MAX_GRUPOS) return con;
  const dentro = new Set(
    [...con]
      .sort((a, b) => b.base - a.base)
      .slice(0, MAX_GRUPOS)
      .map((g) => g.cod),
  );
  return con.filter((g) => dentro.has(g.cod));
}

const admite = (f: FormaDeComparar | null, c: ContextoDeForma): boolean => f !== null && verComo(c).some((x) => x.forma === f && !x.causa);

/** Dos gráficos de la misma familia toman la misma forma: la del que admite menos. */
export function formaDeDos(c1: ContextoDeForma, c2: ContextoDeForma): [FormaDeComparar | null, FormaDeComparar | null] {
  const a = automatica(c1).forma;
  const b = automatica(c2).forma;
  if (FAMILIA[c1.tipo] !== FAMILIA[c2.tipo] || a === b) return [a, b];
  if (admite(a, c2)) return [a, a];
  if (admite(b, c1)) return [b, b];
  return [a, b];
}

// --- En la app ------------------------------------------------------------------------------------------------

/**
 * Formas que la app ya dibuja: pegadas, apiladas y mapa de calor (tanda 1), donas (tanda 2), puntos y lista (tanda 3),
 * tabla y superpuestas (tanda 4), cifras (tanda 5), y paneles, puntos unidos y sustitución (tanda 6). Con la tanda 6,
 * toda celda de la regla con forma se dibuja; quedan sin comparar las que la regla deja sin forma, con su causa.
 */
export type FormaDibujada = "pegadas" | "apiladas" | "calor" | "calorGirado" | "puntos" | "lista" | "cifras" | "donas" | "tabla" | "superpuestas" | "paneles" | "emparejados" | "sustitucion";

export const FORMAS_EN_LA_APP: ReadonlySet<FormaDeComparar> = new Set<FormaDibujada>(["pegadas", "apiladas", "calor", "calorGirado", "puntos", "lista", "cifras", "donas", "tabla", "superpuestas", "paneles", "emparejados", "sustitucion"]);

/**
 * Formas que la app dibuja solo en algunos tipos: superpuestas en el radar y en las líneas; la tabla en los que salen de
 * un cruce (una pregunta o varias) y en una fila de cifras. "Ver como" la ofrece en la dona, las barras, la múltiple,
 * el ranking, la escala, la batería y el radar (tanda 7): la tabla comparada lee el mismo cruce que sus barras.
 */
const SOLO_EN: Readonly<Partial<Record<FormaDibujada, ReadonlySet<TipoDeComparar>>>> = {
  superpuestas: new Set<TipoDeComparar>(["radar", "lineas"]),
  tabla: new Set<TipoDeComparar>(["tabla", "tablaBateria", "fila", "dona", "barras", "multiple", "ranking", "escala", "bateria", "radar"]),
};

/** ¿La app dibuja la forma `f` en este tipo? */
export const esDibujadaEn = (f: FormaDeComparar, tipo: TipoDeComparar): f is FormaDibujada => {
  if (!FORMAS_EN_LA_APP.has(f)) return false;
  const solo = SOLO_EN[f as FormaDibujada];
  return !solo || solo.has(tipo);
};

/** Tanda de la sección 8 en que llega cada forma que la app todavía no dibuja: ninguna, desde la tanda 6. */
export const TANDA_DE_FORMA: Readonly<Partial<Record<FormaDeComparar, number>>> = {};

/** Tanda de un tipo cuya forma ya existe en otro: ninguno, desde la tanda 6. */
const TANDA_DEL_TIPO: Readonly<Partial<Record<TipoDeComparar, number>>> = {};

/** Cómo se nombra cada forma pendiente en la nota del gráfico que queda sin comparar. */
const PENDIENTE: Readonly<Partial<Record<FormaDeComparar, string>>> = {
  superpuestas: "líneas superpuestas",
  tabla: "tabla",
  paneles: "paneles",
  emparejados: "puntos unidos",
};

/*
 * RESPALDO TEMPORAL (decisión del lead tras la tanda 1: no retroceder). Antes de la tanda 1 todo gráfico comparable de
 * frecuencia o múltiple se comparaba en barras agrupadas o en mapa de calor. Si la regla pide una forma que la app aún
 * no dibuja, ese gráfico se sigue comparando como entonces, con el Total, la leyenda con casos y la base pequeña de la
 * tanda 1, y sin nota. La tanda 2 retiró el de las donas y la 4 el de la tabla: sus formas ya se dibujan. Queda el de
 * una cifra o un hallazgo sin la cifra que se compara (`conRespaldo`). Lo fija `formaComparada.test.ts`.
 *
 * Solo los tipos que antes de la tanda 1 llegaban a compararse en barras agrupadas o mapa de calor. El promedio no
 * entra: entonces se dibujaba como barras por grupo, y sus dos formas (cifras y lista) ya se dibujan. Los demás tipos
 * (mapas, batería, cruce, líneas) no se comparaban: conservan la nota.
 */
export const TIPOS_CON_RESPALDO: ReadonlySet<TipoDeComparar> = new Set<TipoDeComparar>(["cifra", "hallazgo", "escala", "barras", "multiple", "ranking"]);

/** Regla de antes de la tanda 1 (`formaComparada` de 6b21018af^): mapa de calor con 4 grupos o más, o si las barras no caben. */
const GRUPOS_PARA_CALOR_DE_TANDA_1 = 4;
const cabenLasAgrupadasDeTanda1 = (c: ContextoDeForma): boolean => c.k * (Math.max(1, c.g) * 20 + 8) + 72 <= c.h;

/**
 * La forma de respaldo de un gráfico cuya forma aún no se dibuja: barras pegadas (las agrupadas de antes) o mapa de
 * calor, que se orienta como en la tanda 1 (girado con rótulos de grupo largos). `null` si el tipo no tiene respaldo.
 */
export function respaldoDeTanda1(c: ContextoDeForma): "pegadas" | "calor" | "calorGirado" | null {
  if (!TIPOS_CON_RESPALDO.has(c.tipo)) return null;
  if (c.g < GRUPOS_PARA_CALOR_DE_TANDA_1 && cabenLasAgrupadasDeTanda1(c)) return "pegadas";
  return calorDe(c);
}

/** La forma de un gráfico comparado en la app. */
export type FormaComparada = {
  /** La forma de la regla; `null` si no hay ninguna. */
  forma: FormaDeComparar | null;
  /** Lo que la app dibuja: la forma de la regla o, si aún no la dibuja, la de respaldo. `null`: queda sin comparar. */
  dibujo: FormaDibujada | null;
  /** Se dibuja con la forma de respaldo (`respaldoDeTanda1`), no con la de la regla. */
  respaldo: boolean;
  /** Se dibuja comparado. Si no, el gráfico queda como está y `motivo` dice por qué. */
  enLaApp: boolean;
  motivo: string | null;
  /** Tanda en que llega la forma, si es una que la app todavía no dibuja (con respaldo o sin comparar). */
  tanda: number | null;
  contexto: ContextoDeForma;
};

/** Con la forma de la regla pendiente: el respaldo si el tipo lo tiene; si no, sin comparar con su motivo. */
function pendiente(forma: FormaDeComparar, c: ContextoDeForma): FormaComparada {
  const tanda = TANDA_DE_FORMA[forma] ?? TANDA_DEL_TIPO[c.tipo] ?? null;
  const r = forma === "sustitucion" ? null : respaldoDeTanda1(c);
  if (r) return { forma, dibujo: r, respaldo: true, enLaApp: true, motivo: null, tanda, contexto: c };
  const motivo = forma === "sustitucion" ? "Aún no se compara un gráfico partido por otra pregunta." : `Aún no se compara en ${PENDIENTE[forma] ?? forma}.`;
  return { forma, dibujo: null, respaldo: false, enLaApp: false, motivo, tanda, contexto: c };
}

/** La forma del gráfico en la app: la de la regla (o la común de la escena) si ya se dibuja; si no, su respaldo o su motivo. */
export function formaEnLaApp(c: ContextoDeForma, comun?: FormaDeComparar | null): FormaComparada {
  const e = elegir(c, comun ?? null);
  if (e.forma === null) return { forma: null, dibujo: null, respaldo: false, enLaApp: false, motivo: e.causa ?? "Este gráfico no se compara.", tanda: null, contexto: c };
  if (esDibujadaEn(e.forma, c.tipo)) return { forma: e.forma, dibujo: e.forma, respaldo: false, enLaApp: true, motivo: null, tanda: null, contexto: c };
  return pendiente(e.forma, c);
}

/**
 * La forma de la regla no se puede dibujar con las cifras que llegaron (una cifra sin la opción que se compara): se
 * dibuja el respaldo, como si la forma aún no existiera.
 */
export function conRespaldo(f: FormaComparada): FormaComparada {
  return f.forma === null || f.respaldo ? f : pendiente(f.forma, f.contexto);
}

/** Forma común de cada familia en la escena. */
export type FormasDeLaEscena = ReadonlyMap<Familia, FormaDeComparar>;

/**
 * La forma común de los gráficos comparados de una escena, por familia: la automática de alguno que todos los de su
 * familia admiten, empezando por el primero (con dos es `formaDeDos`). Una familia sin forma común no figura: cada
 * gráfico toma la suya. `null` si no hay ninguno.
 */
export function formaDeLaEscena(formas: readonly FormaComparada[]): FormasDeLaEscena | null {
  if (!formas.length) return null;
  const porFamilia = new Map<Familia, ContextoDeForma[]>();
  for (const f of formas) {
    const fam = FAMILIA[f.contexto.tipo];
    porFamilia.set(fam, [...(porFamilia.get(fam) ?? []), f.contexto]);
  }
  const out = new Map<Familia, FormaDeComparar>();
  for (const [fam, ctxs] of porFamilia) {
    if (ctxs.length < 2) continue;
    const autos = ctxs.map((c) => automatica(c).forma);
    if (ctxs.length === 2) {
      const [a, b] = formaDeDos(ctxs[0], ctxs[1]);
      if (a !== null && a === b) out.set(fam, a);
      continue;
    }
    const comun = autos.find((f) => f !== null && ctxs.every((c, i) => autos[i] === f || admite(f, c)));
    if (comun) out.set(fam, comun);
  }
  return out;
}
