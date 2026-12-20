/**
 * Los gráficos de resumen en la galería de tipos (diseño `docs/qa/diseno-graficos-de-resumen-2026-11-25.md`,
 * pregunta 3 opción A): entran con su nombre de Gráficos y abren un paso para completar lo que piden.
 *
 * - Brecha entre grupos: las preguntas y la variable de grupo. Se guarda como mapa de calor (`medida: "cruce"`,
 *   varias preguntas, `cruce`) con `brecha: true` (`CATALOGO_DE_RESUMENES.brecha`).
 * - Pregunta filtro y subpregunta: la subpregunta y la respuesta que la habilita (una sola). Se guarda como barras
 *   con `variables: [filtro]` y `salto` (`CATALOGO_DE_RESUMENES.salto`).
 * - Panorama de públicos y Fortalezas y alertas: una batería de 2 a 12 preguntas (la de la tabla de capacidad). Se
 *   guardan como escala en frecuencia con `panorama: {referencia}` o `extremos: {n}`, con los valores de partida del
 *   motor (`PANORAMA_REFERENCIA`, `EXTREMOS_N`); se cambian después en el inspector.
 * - Total y línea por nivel: la pregunta de niveles (`cruce`). Se guarda como líneas con `lineas_nivel` y sin
 *   series (el motor toma la primera agrupación); las series se eligen después en el inspector.
 * - Cobertura y participación: no pide nada. Deja sin preguntas, sin filtros y sin comparar el bloque, con `cobertura`
 *   y medida conteo; las bases son las del estudio.
 * - Barras agrupadas y Multiapiladas: ya existen en el tablero como el bloque comparado por otra pregunta (un Cruce,
 *   agrupado o apilado al 100 %); piden la variable de grupo.
 * - Puntos comparativos: en el tablero es la lista de una cifra comparada, que se arma en Recorridos. Aquí se dice.
 *
 * Lo que falta se dice en una frase corta y la entrada va apagada. Los límites son los de la tabla de capacidad
 * y del motor (`BRECHA_GRUPOS`); aquí no se escribe otro número.
 *
 * Archivo puro: sin React.
 */

import { enunciadoGuardado } from "../../bloques/partes";
import { CAPACIDAD_DE_RESUMENES } from "../../modelo/capacidadDeTipos";
import { variableDaGrupos } from "../../modelo/consultasEnVivo";
import { esEnunciado } from "../../modelo/rotulos";
import { CATALOGO_DE_RESUMENES, resumenDe } from "../../modelo/catalogo";
import { BRECHA_GRUPOS, EXTREMOS_N, PANORAMA_REFERENCIA, type Bloque, type Filtro, type ObjetoLibre, type TipoBloque, type VariableDeFuente } from "../../modelo/tipos";
import { bloqueQueComparaPor, preguntasConCategorias, segmentoPosible, TIPO_ANTES_DEL_CRUCE, TIPOS_QUE_PASAN_A_CRUCE } from "../inspector/modeloInspector";

export const CLAVES_DE_RESUMEN = ["brecha", "salto", "panorama", "fortalezas", "lineas_nivel", "cobertura", "agrupadas", "multiapiladas", "puntos"] as const;
export type ClaveDeResumen = (typeof CLAVES_DE_RESUMEN)[number];

/** Lo que pide el paso de completar. */
export type LoQuePide = "grupo" | "salto" | "preguntas" | "niveles" | "bases";

export type OpcionDeResumen = {
  clave: ClaveDeResumen;
  nombre: string;
  /** Tipo con que se dibuja su tarjeta (el del bloque que queda). */
  tipo: TipoBloque;
  estado: "elegida" | "disponible" | "apagada";
  causa: string | null;
  pide: LoQuePide | null;
};

export const NOMBRES_DE_RESUMEN: Readonly<Record<ClaveDeResumen, string>> = {
  brecha: CATALOGO_DE_RESUMENES.brecha.nombre,
  salto: CATALOGO_DE_RESUMENES.salto.nombre,
  panorama: CATALOGO_DE_RESUMENES.panorama.nombre,
  fortalezas: CATALOGO_DE_RESUMENES.fortalezas.nombre,
  lineas_nivel: CATALOGO_DE_RESUMENES.lineas_nivel.nombre,
  cobertura: CATALOGO_DE_RESUMENES.cobertura.nombre,
  agrupadas: "Barras agrupadas",
  multiapiladas: "Multiapiladas",
  puntos: "Puntos comparativos",
};

/** Lo que dice la tarjeta de lo que pide. */
export const TEXTO_DE_LO_QUE_PIDE: Readonly<Record<LoQuePide, string>> = {
  grupo: "Pide los grupos",
  salto: "Pide la subpregunta",
  preguntas: "Pide las preguntas",
  niveles: "Pide los niveles",
  bases: "Usa las bases del estudio",
};

export type EntradaDeResumenes = {
  bloque: Pick<Bloque, "tipo" | "consulta" | "aspecto">;
  /** Preguntas del estudio que el tablero ofrece (sin las excluidas), con las escalas confirmadas. */
  variables: readonly VariableDeFuente[];
  filtroDePagina: Filtro | null;
  /** Preguntas de la misma escala que el estudio tiene para sumar al bloque (una batería). */
  candidatas?: number;
  /** Cuántas bases tiene el estudio; sin el dato, la cobertura se ofrece. */
  bases?: number;
};

const CAUSA_ENTRE_BASES = "No aplica a un gráfico que compara entre bases.";
export const CAUSA_PUNTOS = "Se arma en Recorridos, al comparar una cifra.";
export const SIN_OTRAS_DE_LA_ESCALA = "El estudio no tiene otras preguntas de esta escala.";

/** La primera pregunta del bloque en la fuente. */
function primeraDe(e: EntradaDeResumenes): VariableDeFuente | null {
  const v = e.bloque.consulta?.variables[0];
  return v ? (e.variables.find((x) => x.variable === v) ?? null) : null;
}

/**
 * Las preguntas que definen los grupos de una brecha: con 2 a 4 categorías, con casos en al menos dos (`variableDaGrupos`,
 * la regla de "Comparar por" en vivo) y que el bloque admite como segmento.
 */
export function gruposDeBrecha(e: EntradaDeResumenes): VariableDeFuente[] {
  const b = e.bloque;
  return preguntasConGrupos(e.variables).filter(
    (v) => v.categorias.length >= BRECHA_GRUPOS.minimo && v.categorias.length <= BRECHA_GRUPOS.maximo && segmentoPosible(b as Bloque, e.filtroDePagina, v.variable).ok,
  );
}

/** Las preguntas con categorías que parten la base en dos grupos o más: sin la que tiene todos sus casos en una opción. */
const preguntasConGrupos = (variables: readonly VariableDeFuente[]): VariableDeFuente[] => preguntasConCategorias(variables).filter(variableDaGrupos);

const NIVELES_DE_LINEA = { minimo: CAPACIDAD_DE_RESUMENES.lineas_nivel.topes.grupos?.minimo ?? 2, maximo: CAPACIDAD_DE_RESUMENES.lineas_nivel.topes.grupos?.maximo ?? 12 };

/** Las preguntas que pueden partir el bloque en grupos (Barras agrupadas, Multiapiladas). */
export function gruposDelCruce(e: EntradaDeResumenes): VariableDeFuente[] {
  return preguntasConGrupos(e.variables).filter((v) => segmentoPosible(e.bloque as Bloque, e.filtroDePagina, v.variable).ok);
}

/**
 * Las preguntas que pueden ser los niveles de una línea: con los niveles que admite la tabla de capacidad. Que estén
 * ordenados lo decide quien arma el gráfico: la lista de una pregunta no siempre declara su orden (`ordinal` nulo o
 * falso en muchos estudios) y el motor ordena las columnas como el instrumento.
 */
export function nivelesDeLinea(e: EntradaDeResumenes): VariableDeFuente[] {
  return preguntasConGrupos(e.variables).filter(
    (v) =>
      v.categorias.length >= NIVELES_DE_LINEA.minimo &&
      v.categorias.length <= NIVELES_DE_LINEA.maximo &&
      segmentoPosible(e.bloque as Bloque, e.filtroDePagina, v.variable).ok,
  );
}

/** Las preguntas que pueden ser la subpregunta de un salto: cualquier otra que no sea numérica. */
export function subpreguntas(e: EntradaDeResumenes): VariableDeFuente[] {
  const filtro = e.bloque.consulta?.variables[0];
  return e.variables.filter((v) => v.variable !== filtro && v.tipo !== "numerica" && v.opciones.length > 0);
}

function estadoDe(clave: ClaveDeResumen, b: EntradaDeResumenes["bloque"]): "elegida" | null {
  const r = resumenDe(b);
  if (clave === "brecha" || clave === "salto" || clave === "panorama" || clave === "fortalezas" || clave === "lineas_nivel" || clave === "cobertura") return r === clave ? "elegida" : null;
  if (r || b.tipo !== "cruce") return null;
  const agrupadas = b.aspecto.modo_cruce === "agrupadas";
  if (clave === "agrupadas") return agrupadas ? "elegida" : null;
  if (clave === "multiapiladas") return !agrupadas && b.aspecto.modo_cruce !== "calor" ? "elegida" : null;
  return null;
}

function opcion(clave: ClaveDeResumen, tipo: TipoBloque, b: EntradaDeResumenes["bloque"], causa: string | null, pide: LoQuePide | null): OpcionDeResumen {
  const elegida = estadoDe(clave, b);
  return { clave, nombre: NOMBRES_DE_RESUMEN[clave], tipo, estado: elegida ?? (causa ? "apagada" : "disponible"), causa: elegida ? null : causa, pide };
}

/** Los gráficos de resumen que ofrece la galería para el bloque, con lo que piden o la causa por la que no se ofrecen. */
export function ofertaDeResumenes(e: EntradaDeResumenes): OpcionDeResumen[] {
  const b = e.bloque;
  const c = b.consulta;
  const primera = primeraDe(e);
  const entreBases = (c?.comparar_bases?.length ?? 0) > 0;
  const deUna = !!c && c.variables.length === 1 && c.items.length === 0;

  const causaBrecha = entreBases
    ? CAUSA_ENTRE_BASES
    : !primera || !CATALOGO_DE_RESUMENES.brecha.acepta.includes(primera.tipo)
      ? "Pide una pregunta de una opción o de escala."
      : !gruposDeBrecha(e).length
        ? `El estudio no tiene una pregunta de ${BRECHA_GRUPOS.minimo} a ${BRECHA_GRUPOS.maximo} grupos.`
        : null;

  const causaSalto = entreBases
    ? CAUSA_ENTRE_BASES
    : !deUna || !primera || !CATALOGO_DE_RESUMENES.salto.acepta.includes(primera.tipo)
      ? "Pide una sola pregunta filtro de una opción."
      : primera.opciones.length < 2
        ? "La pregunta filtro tiene una sola respuesta."
        : !subpreguntas(e).length
          ? "El estudio no tiene otra pregunta para la subpregunta."
          : null;

  const causaCruce = entreBases
    ? CAUSA_ENTRE_BASES
    : !deUna || !primera || (primera.tipo !== "unica" && primera.tipo !== "escala" && primera.tipo !== "multiple") || (b.tipo !== "cruce" && !TIPOS_QUE_PASAN_A_CRUCE.includes(b.tipo))
      ? "Pide una sola pregunta de una opción, de escala o de opción múltiple."
      : !gruposDelCruce(e).length
        ? "El estudio no tiene otra pregunta con grupos."
        : null;

  // Una batería: la pregunta del bloque y las de su misma escala; el tope de preguntas es el de la tabla.
  const causaBateria = (clave: "panorama" | "fortalezas"): string | null => {
    const tope = CAPACIDAD_DE_RESUMENES[clave].topes.preguntas;
    if (entreBases) return CAUSA_ENTRE_BASES;
    if (!c || !primera || c.items.length || !CATALOGO_DE_RESUMENES[clave].acepta.includes(primera.tipo)) {
      return clave === "panorama" ? "Pide preguntas de escala." : "Pide preguntas de una opción o de escala.";
    }
    if (tope?.minimo !== undefined && c.variables.length + (e.candidatas ?? 0) < tope.minimo) return SIN_OTRAS_DE_LA_ESCALA;
    return null;
  };

  const causaLinea = entreBases
    ? CAUSA_ENTRE_BASES
    : !deUna || !primera || !CATALOGO_DE_RESUMENES.lineas_nivel.acepta.includes(primera.tipo)
      ? "Pide una sola pregunta de una opción o de escala."
      : !nivelesDeLinea(e).length
        ? `El estudio no tiene una pregunta de ${NIVELES_DE_LINEA.minimo} a ${NIVELES_DE_LINEA.maximo} niveles.`
        : null;

  const causaCobertura = e.bases === 0 ? "El estudio no tiene bases cargadas." : null;

  return [
    opcion("brecha", CATALOGO_DE_RESUMENES.brecha.tipo, b, causaBrecha, "grupo"),
    opcion("salto", CATALOGO_DE_RESUMENES.salto.tipo, b, causaSalto, "salto"),
    opcion("panorama", CATALOGO_DE_RESUMENES.panorama.tipo, b, causaBateria("panorama"), "preguntas"),
    opcion("fortalezas", CATALOGO_DE_RESUMENES.fortalezas.tipo, b, causaBateria("fortalezas"), "preguntas"),
    opcion("lineas_nivel", CATALOGO_DE_RESUMENES.lineas_nivel.tipo, b, causaLinea, "niveles"),
    opcion("cobertura", CATALOGO_DE_RESUMENES.cobertura.tipo, b, causaCobertura, "bases"),
    opcion("agrupadas", "cruce", b, causaCruce, "grupo"),
    opcion("multiapiladas", "cruce", b, causaCruce, "grupo"),
    opcion("puntos", "dispersion", b, CAUSA_PUNTOS, null),
  ];
}

/** Lo que se eligió en el paso de completar. */
export type EleccionDeResumen =
  | { clave: "brecha"; grupo: string; preguntas: readonly string[]; enunciados: Readonly<Record<string, string>> }
  | { clave: "salto"; subpregunta: string; habilita: string; enunciado: string }
  | { clave: "panorama" | "fortalezas"; preguntas: readonly string[]; enunciados: Readonly<Record<string, string>> }
  | { clave: "lineas_nivel"; niveles: string }
  | { clave: "cobertura" }
  | { clave: "agrupadas" | "multiapiladas"; grupo: string };

function conEnunciados(aspecto: ObjetoLibre, nuevos: Readonly<Record<string, string>>): ObjetoLibre {
  const previos = aspecto.enunciados;
  const base = previos && typeof previos === "object" && !Array.isArray(previos) ? previos : {};
  const limpios = Object.fromEntries(Object.entries(nuevos).filter(([, e]) => e.trim() !== ""));
  return Object.keys(limpios).length ? { ...aspecto, enunciados: { ...base, ...limpios } } : aspecto;
}

const normal = (t: string) => t.replace(/\s+/g, " ").trim();

/**
 * ¿El título del bloque es el de partida, el enunciado de una de sus preguntas que puso el editor? El que coincide con el
 * enunciado que el bloque guardó (`aspecto.enunciados`) o, en un bloque que no lo guardó, uno con forma de enunciado: la
 * regla de `BloqueMarco` (`tituloCompletoDelBloque`). Un título escrito por el analista no lo es.
 */
function tituloDePartida(b: Pick<Bloque, "consulta" | "aspecto">): boolean {
  const titulo = typeof b.aspecto.titulo === "string" ? normal(b.aspecto.titulo) : "";
  if (!titulo) return false;
  return (b.consulta?.variables ?? []).some((v) => {
    const guardado = enunciadoGuardado(b as Bloque, v);
    return guardado == null ? esEnunciado(titulo) : normal(guardado) === titulo;
  });
}

/**
 * El bloque con el gráfico de resumen elegido: su tipo, su consulta y su aspecto. Conserva la pregunta, el título y
 * los textos; la cobertura deja las preguntas y, con ellas, el título de partida (el que el analista escribió queda).
 * Quien lo aplica acomoda la rejilla (`reemplazarBloque`).
 */
export function bloqueConResumen(b: Pick<Bloque, "tipo" | "consulta" | "aspecto">, e: EleccionDeResumen): Pick<Bloque, "tipo" | "consulta" | "aspecto"> {
  const c = b.consulta;
  if (!c) return { tipo: b.tipo, consulta: c, aspecto: b.aspecto };
  const { brecha: _b, salto: _s, panorama: _p, extremos: _x, lineas_nivel: _l, cobertura: _c, ...limpia } = c;
  const { [TIPO_ANTES_DEL_CRUCE]: _previo, modo_cruce: _modo, ...aspectoLimpio } = b.aspecto;
  if (e.clave === "brecha") {
    const variables = [...new Set([...c.variables, ...e.preguntas])];
    return {
      tipo: CATALOGO_DE_RESUMENES.brecha.tipo,
      consulta: { ...limpia, medida: CATALOGO_DE_RESUMENES.brecha.medida, variables, cruce: e.grupo, brecha: true },
      aspecto: conEnunciados(aspectoLimpio, e.enunciados),
    };
  }
  if (e.clave === "salto") {
    return {
      tipo: CATALOGO_DE_RESUMENES.salto.tipo,
      consulta: {
        ...limpia,
        medida: CATALOGO_DE_RESUMENES.salto.medida,
        variables: c.variables.slice(0, 1),
        cruce: null,
        filtro: null,
        comparar_total: false,
        salto: { subpregunta: e.subpregunta, habilita: [e.habilita] },
      },
      aspecto: conEnunciados(aspectoLimpio, { [e.subpregunta]: e.enunciado }),
    };
  }
  if (e.clave === "lineas_nivel") {
    const entrada = CATALOGO_DE_RESUMENES.lineas_nivel;
    const { comparar_bases: _cb, ...sinBases } = limpia;
    return {
      tipo: entrada.tipo,
      consulta: { ...sinBases, medida: entrada.medida, variables: c.variables.slice(0, 1), cruce: e.niveles, items: [], comparar_total: false, lineas_nivel: { series: [] } },
      aspecto: aspectoLimpio,
    };
  }
  if (e.clave === "cobertura") {
    const entrada = CATALOGO_DE_RESUMENES.cobertura;
    const { comparar_bases: _cb, ...sinBases } = limpia;
    const { titulo: _t, ...sinTitulo } = aspectoLimpio;
    return {
      tipo: entrada.tipo,
      consulta: { ...sinBases, medida: entrada.medida, variables: [], cruce: null, filtro: null, items: [], comparar_total: false, cobertura: true },
      aspecto: tituloDePartida(b) ? sinTitulo : aspectoLimpio,
    };
  }
  if (e.clave === "panorama" || e.clave === "fortalezas") {
    const entrada = CATALOGO_DE_RESUMENES[e.clave];
    const variables = [...new Set([...c.variables, ...e.preguntas])];
    const base = { ...limpia, medida: entrada.medida, variables, cruce: null, items: [], comparar_total: false };
    return {
      tipo: entrada.tipo,
      consulta: e.clave === "panorama" ? { ...base, panorama: { referencia: PANORAMA_REFERENCIA } } : { ...base, extremos: { n: EXTREMOS_N.defecto } },
      aspecto: conEnunciados(aspectoLimpio, e.enunciados),
    };
  }
  // Barras agrupadas y Multiapiladas: el bloque comparado por la pregunta de grupo, como "Comparar por". (Una clave
  // que es unión de dos literales no estrecha la unión: se mira el campo.)
  if (!("grupo" in e)) return { tipo: b.tipo, consulta: c, aspecto: b.aspecto };
  const comparado = bloqueQueComparaPor({ ...b, consulta: limpia } as Bloque, e.grupo);
  const { modo_cruce: _m, ...sinModo } = comparado.aspecto;
  return { ...comparado, aspecto: e.clave === "agrupadas" ? { ...sinModo, modo_cruce: "agrupadas" } : sinModo };
}
