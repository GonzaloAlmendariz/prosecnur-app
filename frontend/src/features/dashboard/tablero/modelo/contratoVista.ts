/**
 * Interfaz que comparten la app y el visor publicado (diseño, sección 2: "un solo
 * componente, dos orígenes de datos"; ADR 0151 §11).
 *
 * - `OrigenDeResultados` es la frontera de datos: en la app la implementa R en
 *   vivo (`POST /api/dashboard/tablero/resolver`), en el visor los archivos
 *   `datos/<pagina>/<estado>.json` del paquete. Ninguna implementación calcula
 *   cifras: entrega resultados ya resueltos, con el mínimo de casos aplicado.
 * - `PaginaRenderProps` y `BloqueProps` son las props de `vista/PaginaRender.tsx`
 *   y de cada componente de `bloques/`. Un bloque recibe su resultado y su
 *   aspecto por props y no lee ningún store (contrato `bloquesSinStore`).
 *
 * Archivo puro: solo tipos. No importa React; los componentes devuelven su
 * propio `ReactNode` y aquí solo se declara lo que reciben.
 */

import { baseDeLectura, basesComparadas, capasDe, rotuloDeBase, rotuloPropioDelFiltro } from "./bases";
import type { GeoDelTablero } from "./geo";
import { opcionesALaVez } from "./opcionesALaVez";
import type { Bloque, Celda, Filtro, MinimoCasos, Pagina, PaletasDeBase, Resultado, ResultadosPorBloque, Tablero, Territorio } from "./tipos";

/** Hasta dos filtros activos del lector, con variables distintas (ADR 0151 §7). */
export type FiltroActivo = readonly Filtro[];

/** De dónde salen los resultados de una página. */
export interface OrigenDeResultados {
  /**
   * Resultados de los bloques de una página con el filtro del lector. Cada
   * bloque que no responde a los filtros (`consulta.cortes = false`) llega con
   * su resultado sin filtro. `null` en los bloques sin consulta.
   */
  resultadosDePagina(pagina: Pagina, filtro: FiltroActivo, senal?: AbortSignal): Promise<ResultadosPorBloque>;
}

/** Camino para resolver la causa de un error (en la app, por ejemplo a Datos > Preguntas). */
export type EnlaceDeCausa = { texto: string; href: string };

/**
 * Estado de carga de un bloque. `error` lleva la causa en lenguaje llano y, si la
 * causa se resuelve en otra parte de la app, el enlace (aditivo, E3).
 */
export type CargaDeBloque =
  | { estado: "cargando" }
  /** `esperando`: la cifra es la del filtro anterior y la nueva está en camino (el bloque se atenúa mientras llega). */
  | { estado: "listo"; resultado: Resultado | null; esperando?: boolean }
  | { estado: "error"; mensaje: string; enlace?: EnlaceDeCausa };

/** Dónde se dibuja: el lienzo del editor, la vista previa y el visor, o una lámina. */
export type ModoDeVista = "editor" | "lector" | "lamina";

/** Columnas de la rejilla según el ancho: escritorio, tableta y teléfono. */
export type ColumnasDeRejilla = 12 | 6 | 1;

/** Una categoría resaltada por el lector (pasar el puntero o hacer clic en una barra). */
export type Resaltado = { variable: string; codigo: string } | null;

/**
 * Rótulo de cada categoría de los filtros, por variable y código (de la fuente
 * en la app, del índice del paquete en el visor). Lo usan las notas al pie
 * para nombrar la categoría de un filtro ("Sexo, Hombre") sin mostrar códigos.
 */
export type EtiquetasDeCategorias = Readonly<Record<string, Readonly<Record<string, string>>>>;

/** Lo que un bloque necesita del documento, sin recibir el documento entero. */
export type ContextoDeBloque = {
  /** Un mapa en foco en la presentación: se acerca con sus botones y se arrastra. Sin esto, en una lámina queda quieto. */
  acercar?: boolean;
  /** El pie de la escena ya dice qué es la raya del total y su base: el bloque no lo repite. */
  totalEnElPie?: boolean;
  /** Rótulos y colores de la base del bloque (las capas del documento van por base; contrato E3, 15.1). */
  rotulos: Readonly<Record<string, string>>;
  paletas: PaletasDeBase;
  /**
   * La base del bloque y su rótulo visible, solo en un estudio con varias bases. Sin él (una sola base) ningún
   * bloque nombra su base.
   */
  base?: { base_datos: string; rotulo: string };
  /** Rótulo visible de cada base, para las series de un bloque que compara bases. */
  rotulosDeBases?: Readonly<Record<string, string>>;
  /** Rótulo de cada filtro del lector, de la base de la que es el filtro (puede no ser la del bloque). */
  rotulosDeFiltros?: Readonly<Record<string, string>>;
  tema: Tablero["tema"];
  minimo: MinimoCasos;
  filtro: FiltroActivo;
  modo: ModoDeVista;
  /** `prefers-reduced-motion` ya resuelto por quien monta la vista. */
  movimientoReducido: boolean;
  /**
   * Filtro fijo de la página del bloque (E1, carril B). Con él y con `territorio`
   * el bloque sabe qué filtro aplica y cuál ignora (`modelo/corteDeBloque.ts`).
   * Opcionales para no romper a quien ya arma el contexto a mano.
   */
  filtroDePagina?: Filtro | null;
  territorio?: Territorio | null;
  /** Rótulos de las categorías de los filtros (E3, carril B). Sin ellos, las notas no nombran la categoría. */
  categorias?: EtiquetasDeCategorias;
  /** Dirección de cada imagen por su id (logos de la identidad), resuelta por quien monta la vista (E4). */
  imagenes?: Readonly<Record<string, string>>;
  /** `cortes.cruzar_dos` del documento, para el bloque de Filtro (E4). */
  cruzarDos?: boolean;
  /** Cuántas opciones a la vez admite cada filtro (`modelo/opcionesALaVez.ts`), para el bloque de Filtro. */
  opcionesALaVez?: Readonly<Record<string, number>>;
  /** `mostrar_casos` del documento (sección 11): sin él, el detalle del puntero no da casos por opción (E5). */
  mostrarCasos?: boolean;
  /**
   * Entrega el PNG de un bloque (acciones del bloque, E5): la app con el kit de entregables, el visor con lo
   * suyo. Sin él, el bloque no ofrece la imagen.
   */
  entregarImagen?: (png: Blob, nombre: string) => void;
  /**
   * Geometría del territorio (contrato E6, 12.2): de `GET /geo` en la app y de `recursos/geo.json` en el
   * visor. `undefined`: quien monta la vista todavía no la pide; `null`: no hay geometría.
   */
  geo?: GeoDelTablero | null;
  /** Por qué no llegaron los contornos (en la app, la causa en llano de `GET /geo`). Con él, `geo` no se espera. */
  errorDeGeo?: string;
  /**
   * Lista de opciones de cada pregunta (colores por lista, E5): en la app sale de la fuente; el paquete
   * publicado todavía no la trae y el visor pinta con los colores de partida de cada bloque.
   */
  listas?: ListasDePreguntas;
};

/** La lista de opciones de una pregunta: su nombre, si el analista la confirmó como escala y sus códigos en orden. */
export type ListaDePregunta = {
  lista: string;
  escala: boolean;
  opciones: readonly string[];
  /** Opciones que quedan fuera de la escala ("No sabe", "No responde"; contrato E3, 14.1): van en un color neutro. */
  noSustantivas?: readonly string[];
  /** Lista ordenada sin polos (una frecuencia): su paleta de partida es la secuencial (`modelo/paletas.ts`). */
  ordinal?: boolean;
  /** La nota que abre la batería de la pregunta: nombra un bloque de varias preguntas sin título propio. */
  contexto?: string;
  /** El grupo del cuestionario que contiene la pregunta, con el mismo uso. */
  seccion?: { id: string; etiqueta: string };
};

/** Lista de opciones por pregunta (`variable`). */
export type ListasDePreguntas = Readonly<Record<string, ListaDePregunta>>;

export type BloqueProps = {
  bloque: Bloque;
  carga: CargaDeBloque;
  contexto: ContextoDeBloque;
  resaltado: Resaltado;
  /**
   * El lector resalta una categoría; `null` la suelta. La marca también dice su celda (la opción pulsada en Presentar
   * lee de ella su cifra y su grupo); quien no la necesita la ignora.
   */
  alResaltar?: (r: Resaltado, celda?: Celda) => void;
  /** El lector filtra la página por una categoría del bloque (interacción "filtra"). */
  alFiltrar?: (f: Filtro) => void;
  /** Cambia el filtro del lector desde un bloque de Filtro colocado en la página (E4, carril B). */
  alCambiarFiltro?: (f: FiltroActivo) => void;
};

export type PaginaRenderProps = {
  tablero: Tablero;
  pagina: Pagina;
  /** Estado de carga por id de bloque. Un bloque sin entrada se dibuja como cargando. */
  cargas: Readonly<Record<string, CargaDeBloque>>;
  filtro: FiltroActivo;
  columnas: ColumnasDeRejilla;
  modo: ModoDeVista;
  movimientoReducido: boolean;
  resaltado: Resaltado;
  /**
   * Resaltado de cada bloque, por id (E5, `lector/publicado/Resaltado.ts`): respeta lo que cada bloque declara
   * ("No afecta", "Filtra"). Con él, `resaltado` no se usa; un bloque sin entrada no resalta nada.
   */
  resaltados?: Readonly<Record<string, Resaltado>>;
  alResaltar?: (r: Resaltado) => void;
  /** Cambia el filtro del lector. Lo dueña quien monta la página (la app o el visor). */
  alCambiarFiltro?: (f: FiltroActivo) => void;
  /** Solo en el editor: el bloque con el foco (`foco` de la dirección). */
  bloqueEnFoco?: string | null;
  /** Rótulos de las categorías de los filtros, para las notas al pie. */
  categorias?: EtiquetasDeCategorias;
  /** Dirección de cada imagen por su id (logos), para el bloque Imagen. */
  imagenes?: Readonly<Record<string, string>>;
  /** Entrega el PNG de un bloque desde sus acciones (E5). Sin él, los bloques no ofrecen la imagen. */
  entregarImagen?: (png: Blob, nombre: string) => void;
  /** Geometría del territorio para los mapas (E6). */
  geo?: GeoDelTablero | null;
  /** Causa en llano de que los contornos no llegaran. */
  errorDeGeo?: string;
  /** Lista de opciones de cada pregunta, para los colores por lista. */
  listas?: ListasDePreguntas;
  /** Varias bases (contrato E3, sección 15): lo que cada base trae aparte. Sin ello, todo es de una sola base. */
  bases?: BasesDeLaVista;
};

/**
 * Lo que la vista necesita saber de las bases del estudio. Lo arma quien monta la vista: la app con la fuente
 * de cada base, el visor con el índice del paquete.
 */
export type BasesDeLaVista = {
  /** La base con que calcula el tablero cuando el documento no fija la suya (la activa que dice el motor). */
  activa?: string | null;
  /** El estudio tiene más de una base: solo entonces un bloque nombra la suya. */
  varias: boolean;
  /** Rótulo visible de cada base cuando el documento no le puso uno. */
  rotulos?: Readonly<Record<string, string>>;
  /** Lista de opciones de cada pregunta, por base (un mismo nombre es otra pregunta en otra base). */
  listas?: Readonly<Record<string, ListasDePreguntas>>;
  /** Nombre con que la barra muestra cada filtro que el tablero no rotuló (el corto de su enunciado). */
  filtros?: Readonly<Record<string, string>>;
  /** Contornos del territorio de cada base con mapas. */
  geo?: Readonly<Record<string, GeoDelTablero | null | undefined>>;
};

/**
 * Listas de opciones para una vista que no pide el contexto por bloque (las escenas de un recorrido y la sala de la
 * Vista previa): las de la base activa y, para las preguntas que esa base no tiene, las de las otras bases. Sin eso, un
 * gráfico de otra base (la satisfacción de los estudiantes en un tablero que parte de Docentes) no encontraba su lista,
 * se pintaba con los tonos por posición y "Sin información" tomaba el más oscuro de la escala. Ante una misma pregunta
 * en dos bases gana la activa, y entre las demás, la primera.
 */
export function listasDeLaVista(bases: Pick<BasesDeLaVista, "activa" | "listas">): ListasDePreguntas | undefined {
  const porBase = bases.listas ?? {};
  const activa = bases.activa ?? "";
  const otras = Object.keys(porBase).filter((b) => b !== activa);
  if (!otras.length) return porBase[activa];
  const out: Record<string, ListaDePregunta> = {};
  for (const b of [...otras].reverse()) Object.assign(out, porBase[b]);
  Object.assign(out, porBase[activa] ?? {});
  return out;
}

type PropsDeContexto = Pick<
  PaginaRenderProps,
  "tablero" | "filtro" | "modo" | "movimientoReducido" | "categorias" | "imagenes" | "entregarImagen" | "geo" | "errorDeGeo" | "listas" | "bases"
> & { pagina?: Pagina; bloque?: Bloque };

/**
 * Las listas de la base de lectura más la de cada pregunta comparada que no está en ella. Un bloque que compara
 * bases se pinta con la pregunta de la primera base (`bloqueComoCruce`), que puede no existir en la base de la
 * página (la de Estudiantes en un tablero que lee Docentes): sin su lista, la escala caía en la secuencia de un
 * solo tono y la no respuesta no iba en gris. La pregunta de la base de lectura, si existe, no se reemplaza.
 */
export function listasConLasComparadas(
  listas: ListasDePreguntas | undefined,
  bloque: Pick<Bloque, "consulta"> | undefined,
  porBase: Readonly<Record<string, ListasDePreguntas>> | undefined,
): ListasDePreguntas | undefined {
  const comparadas = bloque ? basesComparadas(bloque) : [];
  if (!comparadas.length || !porBase) return listas;
  let out = listas;
  for (const c of comparadas) {
    if (out?.[c.variable]) continue;
    const propia = porBase[c.base_datos]?.[c.variable];
    if (propia) out = { ...(out ?? {}), [c.variable]: propia };
  }
  return out;
}

/**
 * El contexto de un bloque a partir de las props de su página. Con `bloque`, el de su base (la de su consulta o
 * la de su página); sin él, el de la base de la página.
 */
export function contextoDeBloque(p: PropsDeContexto): ContextoDeBloque {
  const activa = p.bases?.activa ?? null;
  const base = baseDeLectura(p.tablero, p.pagina, p.bloque ?? { consulta: null }, activa);
  const capas = capasDe(p.tablero, base);
  const rotulos = p.bases?.rotulos;
  const listas = listasConLasComparadas(p.bases?.listas?.[base] ?? p.listas, p.bloque, p.bases?.listas);
  const geoDeBase = p.bases?.geo && base in p.bases.geo ? p.bases.geo[base] : p.geo;
  const deFiltros: Record<string, string> = {};
  for (const v of p.tablero.cortes.variables) {
    const propio = rotuloPropioDelFiltro(p.tablero, v, activa) ?? p.bases?.filtros?.[v];
    if (propio) deFiltros[v] = propio;
  }
  const nombradas = p.bloque ? basesComparadas(p.bloque).map((c) => c.base_datos) : [];
  return {
    rotulos: capas.rotulos,
    paletas: capas.paletas,
    ...(p.bases?.varias ? { base: { base_datos: base, rotulo: rotuloDeBase(p.tablero, base, rotulos) } } : {}),
    ...(nombradas.length ? { rotulosDeBases: Object.fromEntries(nombradas.map((b) => [b, rotuloDeBase(p.tablero, b, rotulos)])) } : {}),
    ...(Object.keys(deFiltros).length ? { rotulosDeFiltros: deFiltros } : {}),
    tema: p.tablero.tema,
    minimo: p.tablero.minimo_casos,
    filtro: p.filtro,
    modo: p.modo,
    movimientoReducido: p.movimientoReducido,
    filtroDePagina: p.pagina?.filtro ?? null,
    territorio: capas.territorio,
    ...(p.categorias ? { categorias: p.categorias } : {}),
    ...(p.imagenes ? { imagenes: p.imagenes } : {}),
    cruzarDos: p.tablero.cortes.cruzar_dos,
    ...(p.categorias
      ? {
          opcionesALaVez: opcionesALaVez(
            p.tablero.cortes.variables.map((v) => ({ variable: v, categorias: Object.keys(p.categorias?.[v] ?? {}).length })),
            p.tablero.cortes.cruzar_dos,
            p.tablero.proteccion,
            p.tablero.cortes.varias_opciones === true,
          ),
        }
      : {}),
    mostrarCasos: p.tablero.mostrar_casos === true,
    ...(p.entregarImagen ? { entregarImagen: p.entregarImagen } : {}),
    ...(geoDeBase !== undefined ? { geo: geoDeBase } : {}),
    ...(p.errorDeGeo ? { errorDeGeo: p.errorDeGeo } : {}),
    ...(listas ? { listas } : {}),
  };
}

/**
 * El contexto de cada bloque de una página, por su base: los bloques de la misma base comparten el objeto, así
 * que un bloque no vuelve a dibujarse porque otro cambie de base.
 */
export function contextosDePagina(p: Omit<PropsDeContexto, "bloque">): (bloque: Bloque) => ContextoDeBloque {
  const memo = new Map<string, ContextoDeBloque>();
  const activa = p.bases?.activa ?? null;
  return (bloque) => {
    const comparadas = basesComparadas(bloque);
    const clave = comparadas.length ? `c|${comparadas.map((c) => `${c.base_datos}:${c.variable}`).join("|")}` : `b|${baseDeLectura(p.tablero, p.pagina, bloque, activa)}`;
    let c = memo.get(clave);
    if (!c) {
      c = contextoDeBloque({ ...p, bloque });
      memo.set(clave, c);
    }
    return c;
  };
}

/** Rótulos de categorías a partir de listas `{variable, categorias[{codigo, etiqueta}]}`. */
export function etiquetasDeCategorias(
  filtros: readonly { variable: string; categorias: readonly { codigo: string; etiqueta: string | null }[] }[],
): EtiquetasDeCategorias {
  const out: Record<string, Record<string, string>> = {};
  for (const f of filtros) {
    const m: Record<string, string> = {};
    for (const c of f.categorias) if (c.etiqueta) m[c.codigo] = c.etiqueta;
    out[f.variable] = m;
  }
  return out;
}
