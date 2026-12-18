/**
 * Qué tipos de bloque admite cada pregunta y cómo se cambia de tipo sin perder
 * lo elegido (prototipo aprobado, `galeria.js`: `vistasPara`, `aplicarVista`).
 *
 * - `tiposParaPregunta` da, en orden, los tipos que sabe mostrar una pregunta
 *   según su tipo y cuántas preguntas lleva el bloque. El primero disponible es
 *   el de partida: lo usa la biblioteca al añadir una pregunta. Los que no
 *   sirven van con su causa en lenguaje llano, para que la galería los muestre
 *   apagados y diga por qué.
 * - `bloqueDePregunta` arma el bloque que crea una pregunta.
 * - `adaptarAlTipo` cambia el tipo de un bloque conservando pregunta,
 *   segmento, filtros, título y formato; solo ajusta la medida y recorta las
 *   preguntas que el tipo nuevo no admite.
 *
 * No consulta datos ni decide si un tipo ya tiene vista: eso lo dice la
 * interfaz (registro de bloques). Archivo puro: sin React, sin `src/lib`,
 * `src/api` ni `src/components`.
 */

import { CATALOGO } from "./catalogo";
import type { Bloque, Consulta, Medida, TipoBloque, TipoPregunta, VariableDeFuente } from "./tipos";

/**
 * Un tipo en la galería: `causa` dice por qué no sirve; `null`, que se puede
 * elegir. `completar` es cuántas preguntas de la misma escala faltan como
 * mínimo para que sirva (radar, mapa de calor, dispersión): la galería ofrece
 * sumarlas en el mismo gesto (prototipo, `completar-*`).
 */
export type TipoCompatible = { tipo: TipoBloque; causa: string | null; completar?: number };

export type PerfilDePregunta = {
  tipo: TipoPregunta;
  /** Preguntas que lleva el bloque (escala con varias, radar, mapa de calor). */
  preguntas: number;
  /** La pregunta es la variable territorial declarada del estudio. */
  esTerritorial: boolean;
  /** El estudio declara su pregunta territorial (Datos > Territorio): sin ella no hay mapas. Ausente se lee como sí. */
  conTerritorio?: boolean;
};

const SUMAN_MAS = "Las opciones suman más de 100 %";
const SOLO_ESCALA_RADAR = "El radar compara preguntas de escala; se marcan en Datos, Preguntas";
const SOLO_ESCALA_CALOR = "El mapa de calor compara preguntas de escala; se marcan en Datos, Preguntas";
const SOLO_ESCALA_LINEAS = "Las líneas comparan preguntas de escala; se marcan en Datos, Preguntas";
const NO_TERRITORIO = "La pregunta no es de territorio";
const SIN_TERRITORIO = "El estudio no declara su pregunta territorial";
const RESULTADO_POR_AREA = "Es la pregunta territorial: su mapa es el de cobertura";
const VARIAS_ESCALA = "Compara varias preguntas de la misma escala";
const UNA_PREGUNTA = "Muestra una sola pregunta";
const NUMERICA = "La pregunta es numérica: se resume con su promedio o su histograma";
const RADAR_TRES = "Compara al menos tres preguntas de la misma escala";
const CALOR_DOS = "Compara varias preguntas de la misma escala";
const DISPERSION_DOS = "Compara dos preguntas, una por eje";
const ORDEN = "La pregunta pide ordenar las opciones: se lee con su ranking";

/** Mínimo de preguntas de cada tipo de varias. */
export const MINIMO_DE_PREGUNTAS: Partial<Record<TipoBloque, number>> = { radar: 3, mapa_calor: 2, dispersion: 2 };
const porCompletar = (tipo: TipoBloque, causa: string, faltan: number): TipoCompatible => ({ tipo, causa, completar: faltan });

const disponible = (tipo: TipoBloque): TipoCompatible => ({ tipo, causa: null });
const apagado = (tipo: TipoBloque, causa: string): TipoCompatible => ({ tipo, causa });

/**
 * Tipos de bloque para una pregunta, en el orden en que se ofrecen. El primero
 * disponible es el recomendado.
 */
export function tiposParaPregunta(p: PerfilDePregunta): TipoCompatible[] {
  const sinTerritorio = p.conTerritorio === false;
  const territorio = sinTerritorio ? apagado("mapa_cobertura", SIN_TERRITORIO) : p.esTerritorial ? disponible("mapa_cobertura") : apagado("mapa_cobertura", NO_TERRITORIO);
  const areas = sinTerritorio ? apagado("areas", SIN_TERRITORIO) : p.esTerritorial ? disponible("areas") : apagado("areas", NO_TERRITORIO);
  // El resultado de una pregunta de una opción por área: cualquier pregunta que no sea la territorial.
  const resultado = sinTerritorio ? apagado("mapa_resultado", SIN_TERRITORIO) : p.esTerritorial ? apagado("mapa_resultado", RESULTADO_POR_AREA) : disponible("mapa_resultado");
  if (p.preguntas > 1) {
    const deEscala = p.tipo === "escala";
    return [
      disponible("escala"),
      disponible("tabla"),
      deEscala ? disponible("mapa_calor") : apagado("mapa_calor", SOLO_ESCALA_CALOR),
      !deEscala ? apagado("radar", SOLO_ESCALA_RADAR) : p.preguntas >= 3 ? disponible("radar") : porCompletar("radar", RADAR_TRES, 3 - p.preguntas),
      deEscala ? disponible("lineas") : apagado("lineas", SOLO_ESCALA_LINEAS),
      deEscala && p.preguntas === 2 ? disponible("dispersion") : apagado("dispersion", DISPERSION_DOS),
      apagado("barras", UNA_PREGUNTA),
      apagado("dona", UNA_PREGUNTA),
      apagado("cifra", UNA_PREGUNTA),
    ];
  }
  switch (p.tipo) {
    case "unica":
      return [
        disponible("barras"),
        disponible("dona"),
        disponible("ranking"),
        disponible("escala"),
        disponible("cruce"),
        disponible("cifra"),
        disponible("hallazgo"),
        disponible("tabla"),
        territorio,
        areas,
        resultado,
        apagado("radar", SOLO_ESCALA_RADAR),
        apagado("mapa_calor", SOLO_ESCALA_CALOR),
      ];
    case "escala":
      return [
        disponible("escala"),
        disponible("barras"),
        disponible("cruce"),
        disponible("lineas"),
        disponible("cifra"),
        disponible("hallazgo"),
        disponible("tabla"),
        resultado,
        porCompletar("radar", RADAR_TRES, 2),
        porCompletar("mapa_calor", CALOR_DOS, 1),
        porCompletar("dispersion", DISPERSION_DOS, 1),
      ];
    case "multiple":
      return [
        disponible("multiple"),
        disponible("ranking"),
        disponible("tabla"),
        apagado("dona", SUMAN_MAS),
        apagado("escala", SUMAN_MAS),
        territorio.causa ? territorio : apagado("mapa_cobertura", SUMAN_MAS),
      ];
    case "numerica":
      return [disponible("cifra"), disponible("histograma"), apagado("barras", NUMERICA), apagado("tabla", NUMERICA)];
    case "orden":
      return [disponible("ranking"), apagado("barras", ORDEN), apagado("dona", ORDEN), apagado("escala", ORDEN), apagado("tabla", ORDEN)];
  }
}

/** Tipo de partida de una pregunta: el primero disponible. */
export function tipoDePartida(p: PerfilDePregunta): TipoBloque {
  return tiposParaPregunta(p).find((t) => t.causa === null)?.tipo ?? "cifra";
}

/** ¿El tipo sirve para la pregunta? */
export function admite(p: PerfilDePregunta, tipo: TipoBloque): boolean {
  return tiposParaPregunta(p).some((t) => t.tipo === tipo && t.causa === null);
}

/** Medida que pide un tipo de bloque para un tipo de pregunta. */
export function medidaPara(tipo: TipoBloque, pregunta: TipoPregunta): Medida {
  if (pregunta === "numerica") return tipo === "histograma" ? "tramos" : "media";
  if (pregunta === "multiple") return "multiple";
  if (pregunta === "orden") return "orden";
  if (tipo === "cruce" || tipo === "mapa_calor" || tipo === "lineas" || tipo === "dispersion") return "cruce";
  return "frecuencia";
}

/** Perfil de una pregunta de la fuente, para un bloque de una sola pregunta. */
export function perfilDe(v: Pick<VariableDeFuente, "variable" | "tipo">, territorial: string | null, preguntas = 1): PerfilDePregunta {
  return { tipo: v.tipo, preguntas, esTerritorial: territorial !== null && v.variable === territorial, conTerritorio: territorial !== null };
}

/**
 * Consulta y aspecto del bloque que crea una pregunta al añadirla: el tipo de
 * partida, su medida y el enunciado como título (la vista lo muestra entero o
 * el rótulo del documento, si lo hay). Sin id ni posición: los pone quien lo
 * agrega (`operaciones.bloqueNuevo` y `agregarBloque`).
 */
export function bloqueDePregunta(
  v: Pick<VariableDeFuente, "variable" | "tipo" | "etiqueta">,
  territorial: string | null,
): { tipo: TipoBloque; consulta: Consulta; titulo: string } {
  const tipo = tipoDePartida(perfilDe(v, territorial));
  return {
    tipo,
    consulta: {
      medida: medidaPara(tipo, v.tipo),
      variables: [v.variable],
      cruce: null,
      cortes: true,
      filtro: null,
      items: [],
      comparar_total: false,
      base_datos: null,
    },
    titulo: v.etiqueta.trim() || v.variable,
  };
}

/** Tipos que llevan una sola pregunta: al cambiar a uno de ellos se conserva la primera. */
const DE_UNA_PREGUNTA: ReadonlySet<TipoBloque> = new Set<TipoBloque>(["histograma", "barras", "multiple", "ranking", "dona", "cifra", "hallazgo", "cruce", "mapa_cobertura", "mapa_resultado", "areas"]);

/**
 * El bloque con otro tipo, sin perder lo elegido: pregunta, segmento, filtro
 * fijo, respuesta a los filtros, título y formato. Cambia la medida si el tipo
 * nuevo la pide distinta y deja una sola pregunta si el tipo nuevo no admite
 * varias. La posición la ajusta `operaciones.cambiarTipo` con los mínimos del
 * tipo; aquí no se toca.
 */
export function adaptarAlTipo(bloque: Bloque, tipo: TipoBloque, pregunta: TipoPregunta | null): Bloque {
  const c = CATALOGO[tipo];
  if (!c.conConsulta || !bloque.consulta) return { ...bloque, tipo, consulta: c.conConsulta ? bloque.consulta : null };
  const anterior = bloque.consulta;
  const variables = DE_UNA_PREGUNTA.has(tipo) ? anterior.variables.slice(0, 1) : tipo === "dispersion" ? anterior.variables.slice(0, 2) : anterior.variables;
  const pedida = pregunta ? medidaPara(tipo, pregunta) : anterior.medida;
  // Una pregunta numérica conserva la mediana elegida donde el tipo nuevo pide la media.
  const medida = pedida === "media" && anterior.medida === "mediana" ? "mediana" : pedida;
  const conCruce = medida === "cruce";
  const consulta: Consulta = { ...anterior, medida, variables, cruce: conCruce ? anterior.cruce : null };
  return { ...bloque, tipo, consulta };
}

/** Tope de preguntas de un bloque de varias (Escala, Tabla): `TABLERO_MAX_PARTES` del motor. */
export const TOPE_DE_PREGUNTAS = 12;
/** Tope de cifras de una fila de cifras: `TABLERO_MAX_ITEMS` del motor. */
export const TOPE_DE_CIFRAS = 6;

/** Tipos que llevan varias preguntas a la vez. */
export const DE_VARIAS_PREGUNTAS: ReadonlySet<TipoBloque> = new Set<TipoBloque>(["escala", "tabla", "mapa_calor", "radar", "lineas", "dispersion"]);

/**
 * Preguntas que se pueden sumar a un bloque de varias: del mismo tipo y, si la
 * fuente lo dice, con la misma lista de opciones que la primera. Sin las que
 * ya tiene ni las excluidas del tablero.
 */
export function preguntasQueSeSuman(
  primera: Pick<VariableDeFuente, "tipo" | "lista"> | null,
  variables: readonly VariableDeFuente[],
  yaTiene: readonly string[],
  excluidas: readonly string[],
): VariableDeFuente[] {
  return variables.filter(
    (v) =>
      !yaTiene.includes(v.variable) &&
      !excluidas.includes(v.variable) &&
      v.tipo !== "numerica" &&
      v.tipo !== "multiple" &&
      v.tipo !== "orden" &&
      (!primera || (v.tipo === primera.tipo && (primera.lista === null || v.lista === primera.lista))),
  );
}

/**
 * ¿Se puede pedir el promedio de la pregunta? Solo si la fuente lo dice
 * (`admite_promedio`, contrato E3, decisión C: una opción con lista ordinal).
 * Sin el campo, no: el motor fallaría con `E_TABLERO_MEDIDA`.
 */
export function admitePromedio(v: Pick<VariableDeFuente, "admite_promedio">): boolean {
  return v.admite_promedio === true;
}
