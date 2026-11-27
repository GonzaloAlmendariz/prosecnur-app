/**
 * Zonas del territorio: áreas agrupadas que el mapa pinta por color (`api/R/dashboard_tablero_zonas.R`).
 *
 * - Declaración (`territorio.zonas` del documento): las preguntas que dicen el área de cada caso, con el ubigeo de cada
 *   opción, y las zonas con sus áreas por ubigeo. Una zona reúne áreas que pueden venir de varias preguntas (los
 *   distritos de una provincia en una pregunta y los de otra en la siguiente); por eso no es una agrupación de una
 *   pregunta. Se cruza por ubigeo, nunca por rótulo.
 * - Cifras (`territorio.zonas` del resultado de un mapa de cobertura): las calcula R con las reglas del resolver.
 * - Contornos (`zonas` de `/geo` y de `recursos/geo.json`): las áreas con la zona de cada una.
 *
 * Aquí no se calcula ninguna cifra: se lee lo que publica el motor y se decide qué color y qué texto lleva cada zona.
 * Puro: sin React ni la app. Lo prueba `zonas.test.ts`.
 */

import { formatoConteoYPorcentaje, formatoPorcentaje } from "./formato";
import { ESTADOS_CELDA, NIVELES_TERRITORIO, type Ambito, type Aviso, type EstadoCelda, type NivelTerritorio } from "./tipos";

/** Tope de zonas: los tonos de la paleta categórica del tablero, `--pulso-tablero-cat-1` a `-6` (`app/tokens-datos.css`). */
export const ZONAS_MAXIMAS = 6;
/** Gris neutro de las áreas y los casos fuera de las zonas. */
export const COLOR_FUERA_DE_ZONA = "var(--pulso-tablero-cat-residual)";

export type PreguntaDeZonas = { variable: string; ambitos: Ambito[] };
export type ZonaDeclarada = { id: string; etiqueta: string; areas: string[] };
export type ZonasDelTerritorio = { nivel: NivelTerritorio; preguntas: PreguntaDeZonas[]; grupos: ZonaDeclarada[] };

export type CifraDeZona = { valor: number | null; n: number | null; estado: EstadoCelda };
export type ZonaDelResultado = CifraDeZona & { id: string; etiqueta: string };
export type ZonasDelResultado = {
  nivel: NivelTerritorio;
  base: number | null;
  grupos: ZonaDelResultado[];
  /** Casos cuya área no está en ninguna zona; ausente si no hay ninguno. */
  sin_zona?: CifraDeZona;
  avisos: Aviso[];
};

export type AreaDeZonas = {
  ubigeo: string;
  nombre: string;
  /** Id de su zona; `null` si el área no está en ninguna (se dibuja como contexto). */
  zona: string | null;
  centro: [number, number] | null;
  anillos: number[][];
};
export type GeoDeZonas = {
  nivel: NivelTerritorio;
  vista: [number, number, number, number] | null;
  areas: AreaDeZonas[];
  grupos: { id: string; etiqueta: string }[];
};

type Crudo = Record<string, unknown>;
type Lanzar = (mensaje: string, campo: string) => never;
const lanzarError: Lanzar = (mensaje) => {
  throw new Error(mensaje);
};
const esObjeto = (x: unknown): x is Crudo => typeof x === "object" && x !== null && !Array.isArray(x);
const uno = (x: unknown): unknown => (Array.isArray(x) && x.length === 1 ? x[0] : x);
const esNulo = (x: unknown): boolean => x === undefined || x === null || (Array.isArray(x) ? x.length === 0 : esObjeto(x) && Object.keys(x).length === 0);
const lista = (x: unknown): unknown[] => (esNulo(x) ? [] : Array.isArray(x) ? x : [x]);
const texto = (x: unknown): string | null => {
  const v = uno(x);
  return typeof v === "string" ? v : typeof v === "number" && Number.isFinite(v) ? String(v) : null;
};
const numero = (x: unknown): number | null => {
  const v = uno(x);
  return typeof v === "number" && Number.isFinite(v) ? v : null;
};
const nivelDe = (x: unknown): NivelTerritorio | null => {
  const v = texto(x);
  return v !== null && (NIVELES_TERRITORIO as readonly string[]).includes(v) ? (v as NivelTerritorio) : null;
};
const DIGITOS: Readonly<Record<NivelTerritorio, number>> = { departamento: 2, provincia: 4, distrito: 6 };
const ID_VALIDO = /^[A-Za-z0-9_-]{1,64}$/;

function sinAjenas(x: Crudo, admitidas: readonly string[], que: string, lanzar: Lanzar): void {
  const ajena = Object.keys(x).find((k) => !admitidas.includes(k));
  if (ajena !== undefined) lanzar(`${que} trae un campo que no se conoce: '${ajena}'.`, ajena);
}

/** `.tablero_norm_zonas`. `null`: el territorio no declara zonas. */
export function normZonasDelTerritorio(x: unknown, lanzar: Lanzar = lanzarError): ZonasDelTerritorio | null {
  if (esNulo(x)) return null;
  if (!esObjeto(x)) return lanzar("'territorio.zonas' debe ser un objeto con nivel, preguntas y grupos.", "territorio.zonas");
  sinAjenas(x, ["nivel", "preguntas", "grupos"], "Las zonas del territorio", lanzar);
  const nivel = nivelDe(x.nivel) ?? lanzar("'territorio.zonas.nivel' tiene un valor que no se conoce.", "territorio.zonas.nivel");
  const ubigeoDe = (u: unknown, de: string): string => {
    const v = texto(u) ?? "";
    return new RegExp(`^[0-9]{${DIGITOS[nivel]}}$`).test(v) ? v : lanzar(`El ubigeo de ${de} debe tener ${DIGITOS[nivel]} dígitos para el nivel ${nivel}.`, "territorio.zonas");
  };
  const preguntas = lista(x.preguntas).map((p): PreguntaDeZonas => {
    if (!esObjeto(p)) return lanzar("Cada pregunta de las zonas debe ser un objeto con variable y áreas.", "territorio.zonas.preguntas");
    sinAjenas(p, ["variable", "ambitos"], "Una pregunta de las zonas", lanzar);
    const variable = (texto(p.variable) ?? "").trim();
    if (!variable) return lanzar("Cada pregunta de las zonas necesita su variable.", "territorio.zonas.preguntas.variable");
    const ambitos = lista(p.ambitos).map((a): Ambito => {
      if (!esObjeto(a)) return lanzar("Cada área de una pregunta de las zonas debe ser un objeto con código y ubigeo.", "territorio.zonas.preguntas.ambitos");
      sinAjenas(a, ["codigo", "ubigeo"], "Un área de las zonas", lanzar);
      const codigo = texto(a.codigo) ?? lanzar("Cada área de las zonas necesita el código de su opción.", "territorio.zonas.preguntas.ambitos");
      return { codigo, ubigeo: ubigeoDe(a.ubigeo, `'${codigo}' de '${variable}'`) };
    });
    if (new Set(ambitos.map((a) => a.codigo)).size !== ambitos.length) lanzar(`Dos áreas de '${variable}' en las zonas tienen el mismo código.`, "territorio.zonas.preguntas.ambitos");
    return { variable, ambitos };
  });
  if (new Set(preguntas.map((p) => p.variable)).size !== preguntas.length) lanzar("Dos preguntas de las zonas son la misma.", "territorio.zonas.preguntas");
  const grupos = lista(x.grupos).map((g): ZonaDeclarada => {
    if (!esObjeto(g)) return lanzar("Cada zona debe ser un objeto con identificador, nombre y áreas.", "territorio.zonas.grupos");
    sinAjenas(g, ["id", "etiqueta", "areas"], "Una zona", lanzar);
    const id = texto(g.id) ?? "";
    if (!ID_VALIDO.test(id)) return lanzar("El identificador de una zona falta o no es válido.", "territorio.zonas.grupos.id");
    const areas = [...new Set(lista(g.areas).map((u) => ubigeoDe(u, `la zona '${id}'`)))];
    return { id, etiqueta: (texto(g.etiqueta) ?? "").trim(), areas };
  });
  if (new Set(grupos.map((g) => g.id)).size !== grupos.length) lanzar("Dos zonas tienen el mismo identificador.", "territorio.zonas.grupos");
  if (grupos.length > ZONAS_MAXIMAS) lanzar(`El territorio admite hasta ${ZONAS_MAXIMAS} zonas.`, "territorio.zonas.grupos");
  const vistas = new Set<string>();
  for (const u of grupos.flatMap((g) => g.areas)) {
    if (vistas.has(u)) lanzar(`El área ${u} está en dos zonas: cada área va a una sola.`, "territorio.zonas.grupos.areas");
    vistas.add(u);
  }
  return { nivel, preguntas, grupos };
}

const avisoMinimo = (x: unknown): Aviso => {
  const o = esObjeto(x) ? x : {};
  return { codigo: texto(o.codigo) ?? "aviso", mensaje: texto(o.mensaje) ?? "", etiquetas: [], codigos: [], casos: null };
};

function cifraDeZona(o: Crudo): CifraDeZona {
  const crudo = texto(o.estado);
  const estado: EstadoCelda = crudo !== null && (ESTADOS_CELDA as readonly string[]).includes(crudo) ? (crudo as EstadoCelda) : "error";
  return { valor: estado === "publicable" ? numero(o.valor) : null, n: numero(o.n), estado };
}

/** `territorio.zonas` del resultado de un mapa. `null` si no llega o no dice su nivel; una zona sin id no se lee. */
export function normZonasDelResultado(x: unknown, aviso: (x: unknown) => Aviso = avisoMinimo): ZonasDelResultado | null {
  if (!esObjeto(x)) return null;
  const nivel = nivelDe(x.nivel);
  if (!nivel) return null;
  const grupos = lista(x.grupos).flatMap((g): ZonaDelResultado[] => {
    if (!esObjeto(g)) return [];
    const id = texto(g.id);
    return id ? [{ id, etiqueta: texto(g.etiqueta) || id, ...cifraDeZona(g) }] : [];
  });
  return {
    nivel,
    base: numero(x.base),
    grupos,
    ...(esObjeto(x.sin_zona) && Object.keys(x.sin_zona).length ? { sin_zona: cifraDeZona(x.sin_zona) } : {}),
    avisos: lista(x.avisos).map(aviso),
  };
}

/** `zonas` de `/geo` y de `recursos/geo.json`. Un área sin ubigeo o sin contorno no se dibuja. */
export function normGeoDeZonas(x: unknown): GeoDeZonas | null {
  if (!esObjeto(x)) return null;
  const nivel = nivelDe(x.nivel);
  if (!nivel) return null;
  const numeros = (v: unknown): number[] => (Array.isArray(v) ? v.filter((n): n is number => typeof n === "number" && Number.isFinite(n)) : []);
  const v = numeros(x.vista);
  const areas = lista(x.areas).flatMap((a): AreaDeZonas[] => {
    if (!esObjeto(a)) return [];
    const ubigeo = texto(a.ubigeo);
    const anillos = lista(a.anillos).map(numeros).filter((r) => r.length >= 6);
    if (!ubigeo || !anillos.length) return [];
    const c = numeros(a.centro);
    return [{ ubigeo, nombre: texto(a.nombre) ?? ubigeo, zona: texto(a.zona), centro: c.length === 2 ? [c[0], c[1]] : null, anillos }];
  });
  const grupos = lista(x.grupos).flatMap((g) => {
    if (!esObjeto(g)) return [];
    const id = texto(g.id);
    return id ? [{ id, etiqueta: texto(g.etiqueta) || id }] : [];
  });
  return { nivel, vista: v.length === 4 ? [v[0], v[1], v[2], v[3]] : null, areas, grupos };
}

/** Tonos de las zonas en su orden, uno por lugar (`app/tokens-datos.css`, con su versión del tema oscuro). */
const TONOS_DE_ZONA = [
  "var(--pulso-tablero-cat-1)",
  "var(--pulso-tablero-cat-2)",
  "var(--pulso-tablero-cat-3)",
  "var(--pulso-tablero-cat-4)",
  "var(--pulso-tablero-cat-5)",
  "var(--pulso-tablero-cat-6)",
] as const;

/** Color de la zona que ocupa el lugar `i` (desde 0) entre las declaradas; fuera de ellas, el gris neutro. */
export function colorDeZona(i: number): string {
  return Number.isInteger(i) && i >= 0 && i < TONOS_DE_ZONA.length ? TONOS_DE_ZONA[i] : COLOR_FUERA_DE_ZONA;
}

/** Lugar de la zona de cada área, por ubigeo. Un área sin zona, o con una zona que no está declarada, no entra. */
export function zonaDeCadaArea(geo: GeoDeZonas): Map<string, number> {
  const lugar = new Map(geo.grupos.map((g, i) => [g.id, i]));
  const out = new Map<string, number>();
  for (const a of geo.areas) {
    const i = a.zona === null ? undefined : lugar.get(a.zona);
    if (i !== undefined) out.set(a.ubigeo, i);
  }
  return out;
}

export type FilaDeZona = {
  id: string;
  etiqueta: string;
  /** "176 (44 %)" con conteo publicado; si no, solo el porcentaje; sin cifra, "Sin cifra". */
  texto: string;
  /** Solo el porcentaje: lo que la barra dice a quien no ve. */
  porcentaje: string;
  /** Largo de la barra, de 0 a 100, frente a la cifra mayor de la lista: la más larga llena la fila. */
  ancho: number;
  color: string;
  /** La fila de los casos fuera de las zonas. */
  fuera: boolean;
};

function filaDe(id: string, etiqueta: string, c: CifraDeZona, color: string, decimales: number, fuera: boolean, mayor: number): FilaDeZona {
  const porcentaje = c.valor === null ? "" : formatoPorcentaje(c.valor, decimales);
  const texto = c.valor === null ? "Sin cifra" : c.n !== null ? formatoConteoYPorcentaje(c.n, c.valor, decimales) : porcentaje;
  return { id, etiqueta, texto, porcentaje, ancho: c.valor === null || mayor <= 0 ? 0 : Math.max(0, Math.min(100, (c.valor / mayor) * 100)), color, fuera };
}

/** Una fila por zona, en el orden declarado; al final, la de los casos fuera de las zonas si los hay. */
export function filasDeZonas(z: ZonasDelResultado, decimales: number): FilaDeZona[] {
  const mayor = Math.max(0, ...[...z.grupos, ...(z.sin_zona ? [z.sin_zona] : [])].map((g) => g.valor ?? 0));
  const filas = z.grupos.map((g, i) => filaDe(g.id, g.etiqueta, g, colorDeZona(i), decimales, false, mayor));
  return z.sin_zona ? [...filas, filaDe("sin_zona", "Sin zona", z.sin_zona, COLOR_FUERA_DE_ZONA, decimales, true, mayor)] : filas;
}

/** Leyenda del mapa: una muestra por zona. Las áreas de fuera no llevan leyenda. */
export function leyendaDeZonas(z: ZonasDelResultado): { id: string; etiqueta: string; color: string }[] {
  return z.grupos.map((g, i) => ({ id: g.id, etiqueta: g.etiqueta, color: colorDeZona(i) }));
}

/** Las zonas con un área asignada a `zona` (o a ninguna, con `null`): el área sale de la zona donde estaba. */
export function asignarArea(z: ZonasDelTerritorio, ubigeo: string, zona: string | null): ZonasDelTerritorio {
  return {
    ...z,
    grupos: z.grupos.map((g) => {
      const sin = g.areas.filter((u) => u !== ubigeo);
      return { ...g, areas: g.id === zona ? [...sin, ubigeo] : sin };
    }),
  };
}

// --- Edición de la declaración (Datos > Territorio) ------------------------------------

/** Declaración vacía, del nivel del territorio. */
export const zonasVacias = (nivel: NivelTerritorio): ZonasDelTerritorio => ({ nivel, preguntas: [], grupos: [] });

/** Suma o quita una pregunta de las zonas. Al quitarla, las áreas que solo ella nombraba salen de sus zonas. */
export function conPregunta(z: ZonasDelTerritorio, variable: string, incluir: boolean): ZonasDelTerritorio {
  if (incluir) return z.preguntas.some((p) => p.variable === variable) ? z : { ...z, preguntas: [...z.preguntas, { variable, ambitos: [] }] };
  const preguntas = z.preguntas.filter((p) => p.variable !== variable);
  const quedan = new Set(preguntas.flatMap((p) => p.ambitos.map((a) => a.ubigeo)));
  return { ...z, preguntas, grupos: z.grupos.map((g) => ({ ...g, areas: g.areas.filter((u) => quedan.has(u)) })) };
}

/** Pone los códigos de área de unas opciones de una pregunta (los que el motor propone por nombre). */
export function conCodigosDeArea(z: ZonasDelTerritorio, codigos: readonly { variable: string; codigo: string; ubigeo: string }[]): ZonasDelTerritorio {
  return {
    ...z,
    preguntas: z.preguntas.map((p) => {
      const nuevos = codigos.filter((c) => c.variable === p.variable && !p.ambitos.some((a) => a.codigo === c.codigo));
      return nuevos.length ? { ...p, ambitos: [...p.ambitos, ...nuevos.map((c) => ({ codigo: c.codigo, ubigeo: c.ubigeo }))] } : p;
    }),
  };
}

/** Una zona nueva al final, con un identificador que no se repite. `null` si ya están todas las que caben. */
export function conZonaNueva(z: ZonasDelTerritorio): ZonasDelTerritorio | null {
  if (z.grupos.length >= ZONAS_MAXIMAS) return null;
  let n = z.grupos.length + 1;
  while (z.grupos.some((g) => g.id === `zona-${n}`)) n += 1;
  return { ...z, grupos: [...z.grupos, { id: `zona-${n}`, etiqueta: `Zona ${n}`, areas: [] }] };
}

export function conNombreDeZona(z: ZonasDelTerritorio, id: string, etiqueta: string): ZonasDelTerritorio {
  return { ...z, grupos: z.grupos.map((g) => (g.id === id ? { ...g, etiqueta } : g)) };
}

export function sinZona(z: ZonasDelTerritorio, id: string): ZonasDelTerritorio {
  return { ...z, grupos: z.grupos.filter((g) => g.id !== id) };
}

export type AreaPorAsignar = { ubigeo: string; nombre: string; zona: string | null };

/**
 * Las áreas que las preguntas nombran, una por ubigeo (dos opciones pueden ir a la misma), con su zona. `rotulo` da el
 * nombre de una opción; un área toma el de la primera opción que la nombra.
 */
export function areasPorAsignar(z: ZonasDelTerritorio, rotulo: (variable: string, codigo: string) => string): AreaPorAsignar[] {
  const zonaDe = new Map(z.grupos.flatMap((g) => g.areas.map((u) => [u, g.id] as const)));
  const vistas = new Map<string, AreaPorAsignar>();
  for (const p of z.preguntas) {
    for (const a of p.ambitos) {
      if (!vistas.has(a.ubigeo)) vistas.set(a.ubigeo, { ubigeo: a.ubigeo, nombre: rotulo(p.variable, a.codigo), zona: zonaDe.get(a.ubigeo) ?? null });
    }
  }
  return [...vistas.values()];
}

const sinMarcas = (s: string): string => s.normalize("NFD").replace(/[̀-ͯ]/g, "").toLocaleLowerCase("es").replace(/\s+/g, " ").trim();

/**
 * Zonas escritas como texto, una por línea: "Nombre | área, área". Los nombres de las áreas se buscan entre las que las
 * preguntas ya nombran (sin distinguir tildes ni mayúsculas) y se guardan por su ubigeo. Devuelve la declaración con
 * esas zonas en lugar de las que tenía y los nombres que no encontró o que quedaron en dos zonas: nada se descarta callado.
 */
export function zonasDesdeTexto(z: ZonasDelTerritorio, textoPegado: string, rotulo: (variable: string, codigo: string) => string): { zonas: ZonasDelTerritorio; sinArea: string[]; lineasMalas: string[] } {
  const porNombre = new Map(areasPorAsignar(z, rotulo).map((a) => [sinMarcas(a.nombre), a.ubigeo]));
  const usadas = new Set<string>();
  const sinArea: string[] = [];
  const lineasMalas: string[] = [];
  const grupos: ZonaDeclarada[] = [];
  for (const linea of textoPegado.split("\n").map((l) => l.trim()).filter(Boolean)) {
    const corte = linea.indexOf("|");
    const etiqueta = corte > 0 ? linea.slice(0, corte).trim() : "";
    if (!etiqueta || grupos.length >= ZONAS_MAXIMAS) {
      lineasMalas.push(linea);
      continue;
    }
    const areas: string[] = [];
    for (const nombre of linea.slice(corte + 1).split(",").map((n) => n.trim()).filter(Boolean)) {
      const ubigeo = porNombre.get(sinMarcas(nombre));
      if (!ubigeo || usadas.has(ubigeo)) sinArea.push(nombre);
      else {
        usadas.add(ubigeo);
        areas.push(ubigeo);
      }
    }
    grupos.push({ id: `zona-${grupos.length + 1}`, etiqueta, areas });
  }
  return { zonas: { ...z, grupos }, sinArea, lineasMalas };
}
