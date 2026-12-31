/**
 * Lo que la biblioteca dice de cada pregunta para ayudar a escogerla: su clase (los filtros de arriba), si es
 * territorial y con qué nivel, si es recodificada, si el instrumento la trae como variable construida, el gráfico con
 * que nace y el nombre de su sección como se escribe un título.
 *
 * - Territorial: la que el estudio declaró en Datos, Territorio, o la que el motor reconoce porque sus opciones
 *   nombran áreas del INEI (`territorial` de la fuente, `dashboard_tablero_fuente_territorial.R`).
 * - Recodificada: su nombre en el instrumento termina en `_recod` (la convención de Codificación).
 * - Construida: no se le preguntó a nadie. El instrumento no lo marca, así que se reconoce por dónde está: en una
 *   sección que el instrumento dedica a esas variables (su nombre o su identificador hablan del marco muestral, del
 *   padrón o de variables derivadas, construidas o calculadas) o fuera de toda sección y después de la última pregunta
 *   con sección (las que se añaden al final de la base). Una pregunta sin sección que va antes, como un
 *   consentimiento, sigue siendo una pregunta.
 *
 * Archivo puro: sin React. Lo prueba `clasesDePregunta.test.ts`.
 */

import { CATALOGO } from "../../modelo/catalogo";
import { perfilDe, tipoDePartida } from "../../modelo/compatibles";
import { baseDePagina } from "../../modelo/bases";
import type { NivelTerritorio, Pagina, Tablero, Territorio, VariableDeFuente } from "../../modelo/tipos";
import { esRecodificada } from "../../vista/fichas/nombresDistintos";

export { esRecodificada };

/**
 * La pregunta original de cada recodificada, por la variable recodificada. Las dos dicen lo mismo con cifras distintas:
 * la biblioteca lista la recodificada y la original se añade desde su tarjeta (falla 09-F3).
 */
export function originalesDeRecodificadas(preguntas: readonly VariableDeFuente[]): Map<string, VariableDeFuente> {
  const porNombre = new Map(preguntas.map((v) => [v.variable, v]));
  return new Map(
    preguntas.flatMap((v): [string, VariableDeFuente][] => {
      const original = esRecodificada(v.variable) ? porNombre.get(v.variable.replace(/_recod$/i, "")) : undefined;
      return original && original.seccion_raiz?.id === v.seccion_raiz?.id ? [[v.variable, original]] : [];
    }),
  );
}

export const CLASES_DE_PREGUNTA = ["unica", "multiple", "escala", "numerica", "territorial", "construida"] as const;
export type ClaseDePregunta = (typeof CLASES_DE_PREGUNTA)[number];

/** Nombre de cada clase en su filtro. */
export const NOMBRE_DE_CLASE: Readonly<Record<ClaseDePregunta, string>> = {
  unica: "Una opción",
  multiple: "Varias opciones",
  escala: "Escala o batería",
  numerica: "Numérica",
  territorial: "Territorial",
  construida: "Del marco o construidas",
};

/** Grupo de las variables sin sección que van al final de la base. */
export const VARIABLES_CONSTRUIDAS = "Variables construidas";

const sinTildes = (t: string) => t.toLocaleLowerCase("es").normalize("NFD").replace(/[̀-ͯ]/g, "");

/** Cómo nombra un instrumento la sección de lo que no se preguntó. */
const SECCION_DE_CONSTRUIDAS = /(marco muestral|del marco|padron|derivad|construid|calculad|ponderacion)/;

const hablaDeConstruidas = (s: VariableDeFuente["seccion"]): boolean =>
  s !== null && SECCION_DE_CONSTRUIDAS.test(sinTildes(`${s.id.replace(/_/g, " ")} ${s.etiqueta}`));

export type ContextoDeClases = {
  /** Variables sin sección que van después de la última pregunta con sección. */
  alFinal: ReadonlySet<string>;
  /** Pregunta territorial declarada en Datos, o `null`. */
  territorio: Pick<Territorio, "variable" | "nivel"> | null;
  /** Siglas que el estudio escribe en mayúsculas dentro de un texto en minúsculas ("TIC", "ONG"). */
  siglas: ReadonlySet<string>;
};

const SIGLA = /(?<![\p{L}\p{N}])\p{Lu}{2,6}(?![\p{L}\p{N}])/gu;

/** Lo que se lee una vez de la base para clasificar cada pregunta. */
export function contextoDeClases(variables: readonly VariableDeFuente[], territorio: Pick<Territorio, "variable" | "nivel"> | null = null): ContextoDeClases {
  let ultimaConSeccion = -1;
  variables.forEach((v, i) => {
    if (v.seccion_raiz) ultimaConSeccion = i;
  });
  const alFinal = new Set<string>();
  const siglas = new Set<string>();
  variables.forEach((v, i) => {
    if (!v.seccion_raiz && ultimaConSeccion >= 0 && i > ultimaConSeccion) alFinal.add(v.variable);
    const t = v.etiqueta;
    // Solo cuentan las mayúsculas de un texto que también tiene minúsculas: en un rótulo todo en mayúsculas no dicen nada.
    if (t !== t.toLocaleUpperCase("es")) for (const m of t.match(SIGLA) ?? []) siglas.add(m);
  });
  return { alFinal, territorio, siglas };
}

export function esConstruida(v: VariableDeFuente, ctx: Pick<ContextoDeClases, "alFinal">): boolean {
  if (esRecodificada(v.variable)) return false;
  return ctx.alFinal.has(v.variable) || hablaDeConstruidas(v.seccion_raiz) || hablaDeConstruidas(v.seccion);
}

/** Nivel del mapa de una pregunta territorial: el declarado en Datos o el que reconoce el motor. `null` si no lo es. */
export function nivelTerritorial(v: VariableDeFuente, territorio: ContextoDeClases["territorio"]): NivelTerritorio | null {
  if (territorio && territorio.variable === v.variable) return territorio.nivel;
  return v.territorial?.nivel ?? null;
}

/** ¿La pregunta es de la clase? Una de una opción que va en batería cuenta como escala o batería, no como una opción. */
export function esDeLaClase(v: VariableDeFuente, clase: ClaseDePregunta, ctx: ContextoDeClases): boolean {
  switch (clase) {
    case "unica":
      return v.tipo === "unica" && v.bateria < 2;
    case "multiple":
      return v.tipo === "multiple";
    case "escala":
      return v.tipo === "escala" || (v.tipo === "unica" && v.bateria >= 2);
    case "numerica":
      return v.tipo === "numerica";
    case "territorial":
      return nivelTerritorial(v, ctx.territorio) !== null;
    case "construida":
      return esConstruida(v, ctx);
  }
}

/** Cuántas preguntas ofrece el tablero de cada clase. */
export function cuentasPorClase(variables: readonly VariableDeFuente[], excluidas: readonly string[], ctx: ContextoDeClases): Record<ClaseDePregunta, number> {
  const out: Record<ClaseDePregunta, number> = { unica: 0, multiple: 0, escala: 0, numerica: 0, territorial: 0, construida: 0 };
  const ofrecidas = variables.filter((v) => !excluidas.includes(v.variable));
  const recodificadaDe = new Map([...originalesDeRecodificadas(ofrecidas)].map(([recod, v]) => [v.variable, recod]));
  for (const c of CLASES_DE_PREGUNTA) {
    const deLaClase = new Set(ofrecidas.filter((v) => esDeLaClase(v, c, ctx)).map((v) => v.variable));
    out[c] = [...deLaClase].filter((v) => !deLaClase.has(recodificadaDe.get(v) ?? "")).length;
  }
  return out;
}

/** Nombre del gráfico con que nace la pregunta al añadirla: el primero que la galería le ofrece. */
export function graficoDePartida(v: Pick<VariableDeFuente, "variable" | "tipo">, territorio: string | null): string {
  return CATALOGO[tipoDePartida(perfilDe(v, territorio))].nombre;
}

/** Numeral o letra que ordena una sección ("A.", "II.", "3)"): se deja como viene. */
const ORDINAL = /^(?:[ivxlcdm]{1,4}|\p{L})$/iu;

/**
 * El nombre de una sección como se escribe un título. El instrumento suele traerlo todo en mayúsculas ("MÓDULO A.
 * INFORMACIÓN GENERAL"); aquí va con mayúscula al inicio y tras un punto ("Módulo A. Información general"). Quedan en
 * mayúsculas la letra o el numeral que ordena la sección y las siglas del estudio. Un nombre que ya trae minúsculas
 * se deja como viene.
 */
export function nombreDeSeccion(etiqueta: string, siglas: ReadonlySet<string> = new Set()): string {
  const t = etiqueta.replace(/\s+/g, " ").trim();
  if (!/\p{Lu}{2}/u.test(t) || t !== t.toLocaleUpperCase("es")) return t;
  let inicio = true;
  return t
    .split(" ")
    .map((palabra) => {
      const m = /^(\P{L}*)([\p{L}\p{N}]+)(.*)$/u.exec(palabra);
      if (!m) return palabra;
      const [, antes, nucleo, despues] = m;
      const alInicio = inicio;
      inicio = /[.:]$/.test(palabra);
      if (siglas.has(nucleo)) return palabra;
      if (ORDINAL.test(nucleo) && /^[.):]/.test(despues)) return palabra;
      const minuscula = nucleo.toLocaleLowerCase("es");
      return `${antes}${alInicio ? minuscula.charAt(0).toLocaleUpperCase("es") + minuscula.slice(1) : minuscula}${despues.toLocaleLowerCase("es")}`;
    })
    .join(" ");
}

/**
 * El rótulo sin la marca "recodificada" que le suma la lista cuando dos preguntas se llaman igual: en la biblioteca
 * esa marca va aparte, en todas las recodificadas, y el rótulo no la repite.
 */
export function rotuloSinMarcaDeRecodificada(rotulo: string): string {
  const m = /^(.*\S)\s*\(([^()]*)\)$/.exec(rotulo);
  if (!m) return rotulo;
  const partes = m[2].split(", ");
  if (!partes.includes("recodificada")) return rotulo;
  const resto = partes.filter((p) => p !== "recodificada");
  return resto.length ? `${m[1]} (${resto.join(", ")})` : m[1];
}

/**
 * Las preguntas que ya usa otra página del tablero con la misma base que la abierta, cada una con el nombre de la
 * primera página donde está. `leer` da las preguntas de una página (`preguntasDeLaPagina`).
 */
export function preguntasEnOtrasPaginas(
  t: Tablero,
  abierta: Pagina,
  activa: string | null,
  leer: (t: Tablero, p: Pagina, activa: string | null) => ReadonlySet<string>,
): Map<string, string> {
  const base = baseDePagina(t, abierta, activa);
  const out = new Map<string, string>();
  for (const p of t.paginas) {
    if (p.id === abierta.id || baseDePagina(t, p, activa) !== base) continue;
    for (const variable of leer(t, p, activa)) if (!out.has(variable)) out.set(variable, p.nombre);
  }
  return out;
}
