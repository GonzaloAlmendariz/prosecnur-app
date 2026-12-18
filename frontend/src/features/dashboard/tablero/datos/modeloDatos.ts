/**
 * Lecturas de la sección Datos (etapa E3): qué preguntas se listan, cuáles pueden
 * ser filtro, qué escalas admiten extremos y qué ejemplos reales sirven para explicar
 * el mínimo de casos. Todo sale de la fuente que da R (`GET /fuente`) y del
 * documento; nada se calcula aquí.
 *
 * Puro: lo prueba `modeloDatos.test.ts`.
 */

import { extremosDeEscala } from "../modelo/operaciones";
import type { Agrupacion, Celda, CategoriaDeCorte, Consulta, FuenteDelTablero, MinimoCasos, Proteccion, Resultado, Tablero, VariableDeFuente } from "../modelo/tipos";
import type { CapasDeBase } from "../modelo/bases";
import { rotuloCorto } from "../modelo/rotulos";

export const NOMBRE_TIPO: Record<VariableDeFuente["tipo"], string> = {
  unica: "Una opción",
  multiple: "Varias opciones",
  escala: "Escala",
  numerica: "Numérica",
  orden: "Ordenamiento",
};

export type GrupoDePreguntas = { id: string; seccion: string; preguntas: VariableDeFuente[] };

const sinTildes = (s: string) => s.normalize("NFD").replace(/[̀-ͯ]/g, "").toLowerCase();

/** Nombre del grupo de las preguntas que no están en ninguna sección del cuestionario (D6). */
export const PREGUNTAS_SIN_SECCION = "Preguntas sin sección";

/** Preguntas por sección del cuestionario, en el orden de la fuente, filtradas por la búsqueda. */
export function preguntasPorSeccion(fuente: FuenteDelTablero, tablero: Pick<CapasDeBase, "rotulos">, busqueda: string): GrupoDePreguntas[] {
  const q = sinTildes(busqueda.trim());
  const grupos = new Map<string, GrupoDePreguntas>();
  for (const v of fuente.variables) {
    const seccion = v.seccion_raiz?.etiqueta?.trim() || PREGUNTAS_SIN_SECCION;
    const texto = sinTildes([v.etiqueta, tablero.rotulos[v.variable] ?? "", seccion, NOMBRE_TIPO[v.tipo]].join(" "));
    if (q && !texto.includes(q)) continue;
    const id = v.seccion_raiz?.id ?? "";
    let g = grupos.get(id);
    if (!g) {
      g = { id, seccion, preguntas: [] };
      grupos.set(id, g);
    }
    g.preguntas.push(v);
  }
  return [...grupos.values()];
}

/** Preguntas que R acepta como filtro del lector (`sirve_como_corte`). */
export function filtrosCandidatos(fuente: FuenteDelTablero): VariableDeFuente[] {
  return fuente.variables.filter((v) => v.sirve_como_corte);
}

/**
 * Categorías de un filtro con pocos casos (`menos_del_minimo` de R). Con la regla de
 * partida (`aviso`) son las de menos de `minimo_casos.insuficiente` casos y se pueden
 * elegir; en modo estricto, las de menos de `suprimir`, que el lector no puede elegir.
 */
export function categoriasChicas(v: VariableDeFuente): CategoriaDeCorte[] {
  return v.categorias.filter((c) => c.menos_del_minimo);
}

/** ¿El lector puede elegir esta categoría? Con la regla de partida, siempre (sección 11 del contrato E3). */
export function categoriaElegible(c: CategoriaDeCorte, proteccion: Proteccion): boolean {
  return proteccion === "aviso" || !c.menos_del_minimo;
}

/** Aviso de Datos > Filtros sobre las categorías chicas de los filtros declarados. */
export function avisoDeCategoriasChicas(cuantas: number, proteccion: Proteccion, minimo: MinimoCasos): { titulo: string; detalle: string } {
  const umbral = proteccion === "aviso" ? minimo.insuficiente : minimo.suprimir;
  const titulo = `${cuantas === 1 ? "1 categoría" : `${cuantas} categorías`} con menos de ${umbral} casos`;
  if (proteccion === "aviso") return { titulo, detalle: "se muestran con la nota de base pequeña" };
  return { titulo, detalle: cuantas === 1 ? "el lector no la puede elegir" : "el lector no las puede elegir" };
}

/** Nombre de una pregunta para el analista: el rótulo del tablero o el enunciado. */
export function nombreDe(v: VariableDeFuente, tablero: Pick<CapasDeBase, "rotulos">): string {
  return tablero.rotulos[v.variable] ?? v.etiqueta ?? v.variable;
}

export type EscalaConExtremos = {
  /** Lista de opciones que comparten las preguntas (o la pregunta, si no declara lista). */
  clave: string;
  preguntas: VariableDeFuente[];
  extremos: { favorable: Agrupacion; desfavorable: Agrupacion };
};

/**
 * Listas que son escala (`escala_detectada`), con las preguntas que
 * las comparten: las listas que Analítica tiene por ordinales. Se declaran allí, no en el Dashboard.
 */
export function propuestasDeEscala(fuente: FuenteDelTablero): Map<string, string[]> {
  const porLista = new Map<string, string[]>();
  for (const v of fuente.variables) {
    if (v.escala_detectada !== true || !v.lista) continue;
    porLista.set(v.lista, [...(porLista.get(v.lista) ?? []), v.variable]);
  }
  return porLista;
}

/** Una lista de opciones que la app propone como escala o que el analista ya confirmó: se decide una vez por lista. */
/**
 * Una lista de opciones que se puede confirmar como escala: sus puntos (`opciones`, en orden) y, aparte, las opciones
 * que quedan fuera de la escala ("No sabe", "Sin información"; `no_sustantiva` de la fuente), que no son un punto más.
 */
export type ListaDeEscala = { lista: string; opciones: string[]; fuera: string[]; preguntas: VariableDeFuente[]; confirmada: boolean };

/**
 * Las listas que se pueden confirmar como escala, en el orden de su primera pregunta: las que la app propone y las
 * que el analista ya confirmó. La decisión vale para todas las preguntas de la lista.
 */
export function listasDeEscala(fuente: FuenteDelTablero, tablero: Pick<CapasDeBase, "escalas">): ListaDeEscala[] {
  const propuestas = propuestasDeEscala(fuente);
  const confirmadas = new Set(tablero.escalas.confirmadas);
  const porLista = new Map<string, ListaDeEscala>();
  for (const v of fuente.variables) {
    if (!v.lista || (!propuestas.has(v.lista) && !confirmadas.has(v.lista))) continue;
    const previa = porLista.get(v.lista);
    if (previa) previa.preguntas.push(v);
    else
      porLista.set(v.lista, {
        lista: v.lista,
        opciones: v.opciones.filter((o) => o.no_sustantiva !== true).map((o) => o.etiqueta),
        fuera: v.opciones.filter((o) => o.no_sustantiva === true).map((o) => o.etiqueta),
        preguntas: [v],
        confirmada: confirmadas.has(v.lista),
      });
  }
  return [...porLista.values()];
}

/** Preguntas que comparten una lista de opciones. */
export function preguntasDeLaLista(fuente: FuenteDelTablero, lista: string): string[] {
  return fuente.variables.filter((v) => v.lista === lista).map((v) => v.variable);
}

/**
 * Escalas a las que se les pueden sumar los extremos: solo listas que el analista
 * confirmó en Datos (decisión del dueño: la app propone, el analista confirma) y que
 * tienen de 3 a 7 puntos sustantivos seguidos, con los extremos que salen de sus códigos.
 */
export function escalasConExtremos(fuente: FuenteDelTablero, tablero: Pick<CapasDeBase, "escalas">): EscalaConExtremos[] {
  const confirmadas = new Set(tablero.escalas.confirmadas);
  const porLista = new Map<string, EscalaConExtremos>();
  for (const v of fuente.variables) {
    if (!v.lista || !confirmadas.has(v.lista) || (v.tipo !== "escala" && v.tipo !== "unica")) continue;
    const extremos = extremosDeEscala(v.opciones);
    if (!extremos) continue;
    const clave = v.lista;
    const ya = porLista.get(clave);
    if (ya) ya.preguntas.push(v);
    else porLista.set(clave, { clave, preguntas: [v], extremos });
  }
  return [...porLista.values()];
}

/** Códigos de las opciones no sustantivas de una pregunta, según la fuente. */
export function codigosNoSustantivos(v: Pick<VariableDeFuente, "opciones">): ReadonlySet<string> {
  return new Set(v.opciones.filter((o) => o.no_sustantiva === true).map((o) => o.codigo));
}

/** Consulta de la distribución de una pregunta en todo el estudio, sin filtros. */
export function consultaDeFrecuencia(variable: string): Consulta {
  return { medida: "frecuencia", variables: [variable], cruce: null, cortes: false, filtro: null, items: [], comparar_total: false, base_datos: null };
}

/** Opciones que el tablero publicado oculta en todo el estudio por tener de 1 a 4 casos. */
export function opcionesOcultas(r: Resultado | null | undefined): string[] {
  if (!r) return [];
  return r.celdas.filter((c) => c.estado === "suprimida" && c.codigo !== null && !c.segmento_codigo).map((c) => c.codigo as string);
}

/**
 * Casos de una opción del total: los que manda R (`n`, solo con `mostrar_casos` o en
 * modo estricto) o, si no los manda, la proporción por la base, redondeada. Sirve solo
 * para proponer agrupaciones al analista; ninguna pantalla del lector lo publica.
 */
export function casosDeOpcion(c: Celda, base: number | null): number | null {
  if (c.n !== null) return c.n;
  if (c.valor === null || base === null) return null;
  return Math.round(c.valor * base);
}

/**
 * Opciones del total que se pueden juntar en "Otros", a elección del analista. Con la
 * regla de partida, las que tienen de 1 a `umbral - 1` casos (menos de 30 respuestas con
 * los umbrales de partida), solo si son dos o más y quedan al menos otras dos fuera del
 * grupo; en modo estricto, las que el tablero oculta.
 *
 * Una opción no sustantiva ("No sabe", "Sin información"; `no_sustantiva` de la fuente) nunca entra en la unión:
 * sumarla a opciones con contenido daría una fila que mezcla respuestas con falta de respuesta.
 */
export function opcionesConPocosCasos(r: Resultado | null | undefined, proteccion: Proteccion, umbral: number, noSustantivas: ReadonlySet<string> = new Set()): string[] {
  if (!r) return [];
  if (proteccion === "estricta") return opcionesOcultas(r).filter((c) => !noSustantivas.has(c));
  const opciones = r.celdas.filter((c) => c.estado === "publicable" && c.codigo !== null && !c.segmento_codigo);
  const chicas = opciones
    .filter((c) => {
      if (noSustantivas.has(c.codigo as string)) return false;
      const casos = casosDeOpcion(c, r.base);
      return casos !== null && casos > 0 && casos < umbral;
    })
    .map((c) => c.codigo as string);
  // "Otros" junta al menos dos opciones y deja al menos dos fuera; si no, la pregunta se leería peor que antes.
  return chicas.length >= 2 && opciones.length - chicas.length >= 2 ? chicas : [];
}

/**
 * Un ejemplo real del aviso de base pequeña: la primera categoría de un filtro (las
 * declaradas primero) con casos y menos de `umbral`. `null` si el estudio no tiene una.
 */
export function ejemploDeBasePequena(
  fuente: FuenteDelTablero,
  tablero: Pick<CapasDeBase, "rotulos"> & Pick<Tablero, "cortes">,
  umbral: number,
): EjemploDelMinimo | null {
  const orden = [
    ...tablero.cortes.variables.map((v) => fuente.variables.find((x) => x.variable === v)).filter((v): v is VariableDeFuente => !!v),
    ...filtrosCandidatos(fuente),
  ];
  for (const v of orden) {
    const c = v.categorias.find((x) => x.n > 0 && x.n < umbral);
    if (c) return { pregunta: nombreDe(v, tablero), categoria: c.etiqueta ?? c.codigo, casos: c.n };
  }
  return null;
}

export type EjemploDelMinimo = { pregunta: string; categoria: string; casos: number | null };

/**
 * Ejemplos reales para explicar el mínimo de casos, tomados de las categorías de los
 * filtros (las únicas con su número de casos en la fuente): una con menos de
 * `suprimir`, una entre `suprimir` e `insuficiente` y una con `insuficiente` o más.
 */
export function ejemplosDelMinimo(
  fuente: FuenteDelTablero,
  tablero: Pick<CapasDeBase, "rotulos"> & Pick<Tablero, "cortes">,
  minimo: MinimoCasos,
): { chica: EjemploDelMinimo | null; media: EjemploDelMinimo | null; grande: EjemploDelMinimo | null } {
  const orden = [
    ...tablero.cortes.variables.map((v) => fuente.variables.find((x) => x.variable === v)).filter((v): v is VariableDeFuente => !!v),
    // De las candidatas, solo las que el lector podría usar: dos o más categorías con casos.
    ...filtrosCandidatos(fuente).filter((v) => v.categorias.filter((c) => !c.menos_del_minimo).length >= 2),
  ];
  const buscar = (cumple: (c: CategoriaDeCorte) => boolean): EjemploDelMinimo | null => {
    for (const v of orden) {
      const c = v.categorias.find(cumple);
      if (c) return { pregunta: nombreDe(v, tablero), categoria: c.etiqueta ?? c.codigo, casos: c.menos_del_minimo ? null : c.n };
    }
    return null;
  };
  return {
    chica: buscar((c) => c.menos_del_minimo || (c.n > 0 && c.n < minimo.suprimir)),
    media: buscar((c) => !c.menos_del_minimo && c.n >= minimo.suprimir && c.n < minimo.insuficiente),
    grande: buscar((c) => !c.menos_del_minimo && c.n >= minimo.insuficiente),
  };
}

/** Una pregunta que puede ser filtro con sus categorías de base pequeña (las que R marca `menos_del_minimo`). */
export type FiltroConBasePequena = { variable: string; pregunta: string; enLaBarra: boolean; mayor: number; categorias: { codigo: string; etiqueta: string; n: number }[] };

/**
 * Las categorías de base pequeña de cada pregunta que puede ser filtro, con los filtros de la barra primero: son las
 * combinaciones cuyas cifras llevan la nota (o, en modo estricto, no se pueden elegir). La marca y los casos son los
 * de R (`menos_del_minimo`, `n`); `mayor` es la categoría con más casos de la pregunta, para dibujar a su escala.
 */
export function filtrosConBasePequena(
  fuente: FuenteDelTablero,
  tablero: Pick<CapasDeBase, "rotulos"> & Pick<Tablero, "cortes">,
): FiltroConBasePequena[] {
  const declarados = new Set(tablero.cortes.variables);
  const out = filtrosCandidatos(fuente)
    .map((v) => ({
      variable: v.variable,
      // El nombre con que el lector ve el filtro: el rótulo del tablero o el corto del enunciado.
      pregunta: tablero.rotulos[v.variable] ?? rotuloCorto(v.etiqueta ?? v.variable),
      enLaBarra: declarados.has(v.variable),
      mayor: Math.max(0, ...v.categorias.map((c) => c.n)),
      categorias: categoriasChicas(v).filter((c) => c.n > 0).map((c) => ({ codigo: c.codigo, etiqueta: c.etiqueta ?? c.codigo, n: c.n })),
    }))
    .filter((x) => x.categorias.length > 0);
  return [...out.filter((x) => x.enLaBarra), ...out.filter((x) => !x.enLaBarra)];
}
