/**
 * Normalizadores del tablero: documento, resultado, fuente y paquete (ADR 0151).
 *
 * Dos trabajos distintos, en el mismo archivo porque la app y el visor los comparten:
 *
 * 1. **Leer lo que manda R.** El serializador general de la API
 *    (`serializer_unboxed_json(na = "null")`) escribe un `NULL` de R como `{}`; las
 *    rutas del tablero ya mandan `null` (golden `documento-v1-completo.get.json`).
 *    Este lector acepta las dos formas. Una lista vacía puede llegar como `[]`
 *    también donde se esperaba un objeto, y un `NA` llega como `null`. Un escalar puede llegar envuelto en
 *    un arreglo de largo 1 si pasó por otro serializador. Aquí todo eso se lleva a
 *    la forma de `tipos.ts`.
 * 2. **Validar el documento con las reglas de R** (`.tablero_normalizar`,
 *    `api/R/dashboard_tablero_modelo.R` y `dashboard_tablero_modelo_capas.R`):
 *    mismos códigos `E_TABLERO_*`, mismas listas cerradas de claves y de valores
 *    (`normalizar.test.ts` las compara con R en los dos sentidos), mismas reglas de
 *    rejilla, identificadores y referencias. Nada se descarta en silencio: un campo,
 *    un tipo de bloque o una medida que el modelo no conoce lanza `ErrorDeTablero`.
 *
 * **Lectura tolerante; quien valida el guardado es R.** La regla que no se puede
 * romper es la de un solo sentido: lo que R acepta, este normalizador lo lee (por
 * eso un `{}` o un `[]` vale null en todo campo que R lee como null, también en
 * el tema). Lo contrario no se garantiza: aquí se aceptan algunas formas que R
 * rechaza, y como `apiTableroGuardar` manda siempre la forma canónica que sale de
 * aquí, R recibe un documento que sí acepta. Las tolerancias que quedan, a propósito:
 * - un escalar envuelto en un arreglo de uno (`["x"]`) se lee como `"x"`, también
 *   en identificadores y valores de catálogo;
 * - `paginas: {}`, `bloques: {}` y las demás listas vacías escritas como objeto se
 *   leen como la lista vacía;
 * - un texto libre que llega como número o sí/no se lee como texto (`true`, no
 *   `TRUE`), y uno que llega como lista se lee vacío (R toma su primer elemento);
 * - `trim()` quita también el espacio duro, que `trimws` de R conserva.
 *
 * **Nulos dentro de los contenedores libres** (`aspecto`, `interaccion`, `animacion`
 * y el `formato` que va dentro de `aspecto`). Las rutas del tablero devuelven un
 * `null` guardado ahí como `null` (el golden lleva `aspecto.formato.referencia: null`
 * y `normalizar.test.ts` exige que vuelva igual), así que el editor puede escribirlo.
 * Un `{}` que llega ahí no se puede distinguir de un objeto vacío de verdad y se
 * conserva tal cual: solo aparecería si una ruta volviera al serializador general.
 * Si eso pasa, el golden se pone rojo, y la regla pasa a ser no escribir `null` en
 * un contenedor libre sino borrar la clave.
 *
 * En un resultado, una celda con un estado que esta versión no conoce no se
 * descarta ni se pinta: queda en `estado: "error"`, sin cifra, con un aviso.
 * Una celda que no es `publicable` nunca conserva su valor, aunque llegue con uno.
 *
 * Archivo puro: no importa React, `src/lib`, `src/api` ni `src/components`.
 */

import { esListaDeTramos } from "./listaDeTramos";
import { conRotuloDeOtrasRespuestas } from "./otrasRespuestas";
import { normZonasDelResultado, normZonasDelTerritorio, type ZonasDelResultado } from "./zonas";
import {
  CRITERIOS_DE_TRAMOS,
  type CriterioDeTramos,
  type TramosDeConsulta,
  ANIMACION_COMPARAR_DE_PARTIDA,
  ANIMACIONES_COMPARAR,
  ESCALAS,
  ESTADOS_CELDA,
  ESTILOS_RECORRIDO,
  FORMA_DE_PARTIDA,
  FORMAS_RECORRIDO,
  PALETA_DE_PARTIDA,
  PALETAS_RECORRIDO,
  MOTIVOS_FUERA_DEL_MAPA,
  PROTECCIONES,
  FORMAS_DE_CORTE,
  MAQUETAS,
  MEDIDAS,
  NIVELES_TERRITORIO,
  PAQUETE_SCHEMA,
  TABLERO_COLUMNAS,
  TABLERO_SCHEMA,
  TIPOS_BLOQUE,
  TIPOS_ANOTACION,
  TIPOS_PREGUNTA,
  TRANSICIONES,
  type Agrupacion,
  type Proteccion,
  type Ambito,
  type Anotacion,
  type ArchivoDelPaquete,
  type Aviso,
  type Bloque,
  type CategoriaDeCorte,
  type Celda,
  type Consulta,
  type Cortes,
  type Escala,
  type EscalaDeResultado,
  type EstadoCelda,
  type FichaDelEstudio,
  type MargenDeDiseno,
  type AreaDelResultado,
  type CuentasDelTerritorio,
  type CasosFueraDelMapa,
  type CifraDelMapa,
  type EstadoDelArea,
  type TerritorioDelResultado,
  type EstadoDelPaquete,
  type Filtro,
  type FormaDeCorte,
  type FuenteDelTablero,
  type Identidad,
  type IndiceDelPaquete,
  type ItemDeCifra,
  type Logo,
  type Medida,
  type MedidaDeResultado,
  type MinimoCasos,
  type NivelTerritorio,
  type ObjetoLibre,
  type Pagina,
  type PaqueteLanzado,
  type ParteDeResultado,
  type Paso,
  type PatronDeLamina,
  type Posicion,
  type Recorrido,
  type RespuestaResolver,
  type Resultado,
  type ResultadosPorBloque,
  type ResumenDelPaquete,
  type FormatoDelPaquete,
  type HtmlDelPaquete,
  type NivelDelHtml,
  type PartesDelHtml,
  type PesoDelHtml,
  type ResultadoDelPaquete,
  type ConDosFiltros,
  type EfectoEnElEstudio,
  type OmitidoDelPaquete,
  type RecursoDelPaquete,
  type Tablero,
  type Territorio,
  type TipoBloque,
  type TipoPregunta,
  type ValorDeTema,
  type AnimacionComparar,
  type ValorJson,
  type VariableDeFuente,
  type Vista,
  type Escalas,
  type Escena,
  type BaseComparada,
  type BaseDelEstudio,
  type BasesDelPaquete,
  type BasesDelTablero,
  type EquivalenciasDePregunta,
  type ErrorDeBloque,
  type FuenteDeBase,
  type BrechaDelResultado,
  type CalculoDeBrecha,
  type CeldaQueHabilita,
  type EstadoDeBrecha,
  type FilaDeBrecha,
  type OrdenDeBrecha,
  type SaltoDeConsulta,
  type SaltoDelResultado,
  type ExtremosDeConsulta,
  type ExtremosDelResultado,
  type IndicadorDelResultado,
  type PanoramaDeConsulta,
  type PanoramaDelResultado,
  type PuntoDeIndicador,
  EXTREMOS_N,
  PANORAMA_REFERENCIA,
  LINEAS_NIVEL_SERIES,
  type LineasNivelDeConsulta,
  type LineasNivelDelResultado,
  type SerieDeNivel,
  type PuntoDeNivel,
  type EstadoDePuntoDeNivel,
  type CoberturaDelResultado,
  type OpcionDeOrden,
  type OrdenDelResultado,
  type ParDeOrden,
  type PublicoDeCobertura,
  type EstadoDePublico,
  type PublicoDelPanorama,
  type ListaDePublicados,
  type ListaDelIndice,
  type OrigenDelRotuloDeBase,
  type PaletasDeBase,
  type PorBase,
  type TableroLeido,
  type EstadoDeSinRespuesta,
  type SinRespuestaEnCruce,
} from "./tipos";
import { BASE_SIN_ESTUDIO } from "./bases";
import { indiceDeEscenas, pasoDeEscena } from "./escenas";
import { CLAVES_ESCENA, normEscena, normGraficoPropio, pasoEsLamina, type ReferenciasDeEscena } from "./normalizarEscena";

// --- Error ---------------------------------------------------------------------

/**
 * Documento o respuesta que no cumple el modelo. `code` es el mismo `E_TABLERO_*`
 * que devolvería R para el documento; `forma_invalida` marca una respuesta de R
 * (resultado, fuente, paquete) que no tiene la forma esperada.
 */
export class ErrorDeTablero extends Error {
  readonly code: string;
  readonly campo: string | null;
  constructor(code: string, mensaje: string, campo: string | null = null) {
    super(mensaje);
    this.name = "ErrorDeTablero";
    this.code = code;
    this.campo = campo;
  }
}

const invalido = (mensaje: string, campo: string | null = null): never => {
  throw new ErrorDeTablero("E_TABLERO_INVALIDO", mensaje, campo);
};
const forma = (mensaje: string, campo: string | null = null): never => {
  throw new ErrorDeTablero("forma_invalida", mensaje, campo);
};

// --- Primitivas de lectura ---------------------------------------------------------

type Crudo = Record<string, unknown>;

function esObjeto(x: unknown): x is Crudo {
  return typeof x === "object" && x !== null && !Array.isArray(x);
}

/** Un arreglo de largo 1 es su único elemento. */
function desenvolver(x: unknown): unknown {
  return Array.isArray(x) && x.length === 1 ? x[0] : x;
}

/** `undefined`, `null` (NA), `{}` (NULL de R) o `[]`. */
function esNulo(x: unknown): boolean {
  if (x === undefined || x === null) return true;
  if (Array.isArray(x)) return x.length === 0;
  return esObjeto(x) && Object.keys(x).length === 0;
}

/** Objeto JSON; `[]` y `{}` son el objeto vacío (R manda `list()` como `[]`). */
function objeto(x: unknown, campo: string, lanzar: (m: string, c: string) => never = invalido): Crudo {
  if (x === undefined || x === null) return {};
  if (Array.isArray(x) && x.length === 0) return {};
  if (!esObjeto(x)) return lanzar(`El campo '${campo}' debe ser un objeto.`, campo);
  return x;
}

/** Lista JSON; un valor suelto es una lista de uno; `{}` y `null` son la lista vacía. */
function lista(x: unknown, campo: string, lanzar: (m: string, c: string) => never = invalido): unknown[] {
  if (esNulo(x)) return [];
  if (Array.isArray(x)) return x;
  if (esObjeto(x)) return lanzar(`El campo '${campo}' debe ser una lista.`, campo);
  return [x];
}

function rechazarAjenas(x: Crudo, admitidas: readonly string[], que: string, code = "E_TABLERO_INVALIDO"): void {
  const ajena = Object.keys(x).find((k) => !admitidas.includes(k));
  if (ajena !== undefined) {
    throw new ErrorDeTablero(code, `${que} trae un campo que no se conoce: '${ajena}'.`, ajena);
  }
}

/** Caracteres de control que `.bit_texto` quita (api/R/bitacora_modelo.R): 1 a 8, 11, 12, 14 a 31 y 127. */
function esControl(caracter: string): boolean {
  const c = caracter.charCodeAt(0);
  return (c >= 1 && c <= 8) || c === 11 || c === 12 || (c >= 14 && c <= 31) || c === 127;
}

/** Texto libre como `.tablero_texto`: sin caracteres de control, sin espacios en los bordes y con tope. */
function creditosDelRecorrido(r: Record<string, unknown>): { elaborado_por?: string; por_encargo_de?: string } {
  // Ausente hereda (`creditosDeRecorrido.ts`); un "" guardado oculta el crédito y se conserva.
  const presente = (x: unknown) => typeof desenvolver(x) === "string";
  const out: { elaborado_por?: string; por_encargo_de?: string } = {};
  if (presente(r.elaborado_por)) out.elaborado_por = textoLibre(r.elaborado_por, 160).trim();
  if (presente(r.por_encargo_de)) out.por_encargo_de = textoLibre(r.por_encargo_de, 160).trim();
  return out;
}

function textoLibre(x: unknown, max: number): string {
  const v = desenvolver(x);
  if (v === undefined || v === null || esNulo(v)) return "";
  const s = typeof v === "string" ? v : typeof v === "number" || typeof v === "boolean" ? String(v) : "";
  const limpio = Array.from(s).filter((c) => !esControl(c)).join("").trim();
  return Array.from(limpio).slice(0, max).join("");
}

/** Texto de una respuesta de R; `NA` y `NULL` dan `null`. */
function textoONulo(x: unknown): string | null {
  const v = desenvolver(x);
  if (typeof v === "string") return v;
  if (typeof v === "number" && Number.isFinite(v)) return String(v);
  if (typeof v === "boolean") return String(v);
  return null;
}

function textoODefecto(x: unknown, defecto = ""): string {
  return textoONulo(x) ?? defecto;
}

function numeroONulo(x: unknown): number | null {
  const v = desenvolver(x);
  if (typeof v === "number" && Number.isFinite(v)) return v;
  if (typeof v === "string" && v.trim() !== "" && Number.isFinite(Number(v))) return Number(v);
  return null;
}

function numero(x: unknown, defecto = 0): number {
  return numeroONulo(x) ?? defecto;
}

function logicoONulo(x: unknown): boolean | null {
  const v = desenvolver(x);
  return typeof v === "boolean" ? v : null;
}

function logico(x: unknown, defecto = false): boolean {
  return logicoONulo(x) ?? defecto;
}

function listaDeTextos(x: unknown): string[] {
  return lista(x, "lista", forma).flatMap((v) => {
    const t = textoONulo(v);
    return t === null ? [] : [t];
  });
}

function deCatalogo<T extends string>(catalogo: readonly T[], x: unknown): T | null {
  const v = desenvolver(x);
  return typeof v === "string" && (catalogo as readonly string[]).includes(v) ? (v as T) : null;
}

/** Valor JSON cualquiera, copiado. Rechaza lo que no es JSON (números no finitos). */
function valorJson(x: unknown, campo: string): ValorJson {
  if (x === null || typeof x === "string" || typeof x === "boolean") return x;
  if (typeof x === "number") {
    if (!Number.isFinite(x)) return invalido(`El campo '${campo}' trae un número que no es finito.`, campo);
    return x;
  }
  if (Array.isArray(x)) return x.map((v, i) => valorJson(v, `${campo}[${i}]`));
  if (esObjeto(x)) {
    const out: { [clave: string]: ValorJson } = {};
    for (const [k, v] of Object.entries(x)) out[k] = valorJson(v, `${campo}.${k}`);
    return out;
  }
  return invalido(`El campo '${campo}' trae un valor que no es JSON.`, campo);
}

function objetoLibre(x: unknown, campo: string): ObjetoLibre {
  const o = objeto(x, campo);
  const out: ObjetoLibre = {};
  for (const [k, v] of Object.entries(o)) out[k] = valorJson(v, `${campo}.${k}`);
  return out;
}

// --- Documento: primitivas con las reglas de R ---------------------------------------

const ID_REGEX = /^[A-Za-z0-9_-]{1,64}$/;

function id(x: unknown, que: string): string {
  const v = desenvolver(x);
  const s = typeof v === "string" ? v : "";
  if (!ID_REGEX.test(s)) {
    return invalido(
      `El identificador de ${que} falta o no es válido: usa letras, números, guion o guion bajo (hasta 64).`,
      "id",
    );
  }
  return s;
}

function nombreDeVariable(x: unknown): string | null {
  const v = desenvolver(x);
  return typeof v === "string" && v.trim() !== "" ? v.trim() : null;
}

/** `.tablero_nombres_variable`: lista de nombres, sin repetir. */
function nombresDeVariable(x: unknown, campo: string): string[] {
  if (x === undefined || x === null) return [];
  const crudos = typeof x === "string" ? [x] : Array.isArray(x) ? x : null;
  if (crudos === null) {
    throw new ErrorDeTablero("E_TABLERO_CONSULTA", `'${campo}' debe ser una lista de nombres de variable.`, campo);
  }
  const out = crudos.map((v) => {
    const n = typeof v === "string" && v.trim() !== "" ? v.trim() : null;
    if (n === null) {
      throw new ErrorDeTablero("E_TABLERO_CONSULTA", `'${campo}' debe ser una lista de nombres de variable.`, campo);
    }
    return n;
  });
  const repetida = out.find((v, i) => out.indexOf(v) !== i);
  if (repetida !== undefined) {
    throw new ErrorDeTablero("E_TABLERO_CONSULTA", `'${campo}' repite una variable.`, campo);
  }
  return out;
}

function enteroDePosicion(x: unknown, campo: string, minimo: number): number {
  const v = desenvolver(x);
  if (typeof v !== "number" || !Number.isInteger(v) || v < minimo) {
    throw new ErrorDeTablero(
      "E_TABLERO_POSICION",
      `La posición del bloque tiene '${campo}' inválido: debe ser un entero mayor o igual a ${minimo}.`,
      campo,
    );
  }
  return v;
}

/** Un filtro `{variable, codigo}` (`.tablero_norm_par`); el código se lee como texto, como en R. */
function filtro(x: unknown, campo: string): Filtro {
  const mal = (): never => {
    throw new ErrorDeTablero("E_TABLERO_CORTE", `'${campo}' debe ser un filtro con su variable y el código de la categoría.`, campo);
  };
  const v = desenvolver(x);
  if (!esObjeto(v) || !Object.keys(v).length) return mal();
  rechazarAjenas(v, ["variable", "codigo"], `El filtro '${campo}'`, "E_TABLERO_CORTE");
  const variable = nombreDeVariable(v.variable);
  const cod = desenvolver(v.codigo);
  const codigo = typeof cod === "string" || (typeof cod === "number" && Number.isFinite(cod)) ? String(cod).trim() : "";
  if (variable === null || codigo === "") return mal();
  return { variable, codigo };
}

function filtroONulo(x: unknown, campo: string): Filtro | null {
  return esNulo(x) ? null : filtro(x, campo);
}

/** Hasta dos filtros con variables distintas (`.tablero_corte_forma`). */
function filtros(x: unknown, campo: string): Filtro[] {
  // Como `.tablero_arreglo`: un filtro suelto donde va la lista no se acepta.
  if (esObjeto(x) && Object.keys(x).length) return invalido(`'${campo}' debe ser una lista.`, campo);
  const crudos = lista(x, campo);
  if (crudos.length > 2) {
    throw new ErrorDeTablero("E_TABLERO_CORTE", "El tablero admite como máximo dos cortes cruzados.", campo);
  }
  const out = crudos.map((f, i) => filtro(f, `${campo}[${i}]`));
  if (out.length === 2 && out[0].variable === out[1].variable) {
    throw new ErrorDeTablero("E_TABLERO_CORTE", "Los dos cortes usan la misma variable.", campo);
  }
  return out;
}

// --- Documento: partes ---------------------------------------------------------------

const CLAVES_TABLERO = [
  "schema",
  "revision",
  "identidad",
  "tema",
  "paletas",
  "rotulos",
  "excluidas",
  "cortes",
  "minimo_casos",
  "proteccion",
  "mostrar_casos",
  "agrupaciones",
  "territorio",
  "paginas",
  "vistas",
  "recorridos",
  "escalas",
  "bases",
] as const;
const CLAVES_BASES = ["predeterminada", "rotulos"] as const;
const CLAVES_BASE_COMPARADA = ["base_datos", "variable", "variables"] as const;
const CLAVES_ESCALAS = ["confirmadas", "descartadas"] as const;
const CLAVES_IDENTIDAD = ["titulo", "subtitulo", "elaborado_por", "por_encargo_de", "logos"] as const;
const CLAVES_LOGO = ["id", "alt"] as const;
const CLAVES_CORTES = ["variables", "cruzar_dos", "varias_opciones", "formas", "origen", "comparar"] as const;
const CLAVES_MINIMO = ["suprimir", "insuficiente"] as const;
const CLAVES_PAGINA = ["id", "nombre", "icono", "filtro", "bloques", "base_datos"] as const;
const CLAVES_BLOQUE = ["id", "tipo", "posicion", "consulta", "aspecto", "interaccion", "animacion"] as const;
const CLAVES_POSICION = ["col", "fila", "ancho", "alto"] as const;
const CLAVES_CONSULTA = ["medida", "variables", "cruce", "cortes", "filtro", "items", "comparar_total", "base_datos", "comparar_bases", "brecha", "salto", "panorama", "extremos", "lineas_nivel", "cobertura", "tramos"] as const;
/** `TABLERO_SALTO_CAMPOS` (`dashboard_tablero_salto.R`). */
const CLAVES_SALTO = ["subpregunta", "habilita"] as const;
/** `TABLERO_PANORAMA_CAMPOS` (`dashboard_tablero_panorama.R`) y `TABLERO_EXTREMOS_CAMPOS` (`dashboard_tablero_fortalezas.R`). */
const CLAVES_PANORAMA = ["indicador", "referencia"] as const;
const CLAVES_EXTREMOS = ["n", "indicador"] as const;
/** `TABLERO_LINEAS_NIVEL_CAMPOS` (`dashboard_tablero_lineas_nivel.R`). */
const CLAVES_LINEAS_NIVEL = ["series"] as const;
const CLAVES_ITEM = ["id", "medida", "variables", "codigo"] as const;
const CLAVES_AGRUPACION = ["id", "etiqueta", "codigos"] as const;
const CLAVES_TERRITORIO = ["variable", "nivel", "ambitos", "zonas"] as const;
const CLAVES_AMBITO = ["codigo", "ubigeo"] as const;
const CLAVES_VISTA = ["id", "nombre", "pagina", "filtro"] as const;
const CLAVES_RECORRIDO = ["id", "nombre", "estilo", "paleta", "forma", "elaborado_por", "por_encargo_de", "patron", "publicar", "graficos", "pasos"] as const;
const CLAVES_PATRON = ["logo", "estudio", "fecha", "numero", "margen"] as const;
const CLAVES_ANOTACION = ["id", "tipo", "ancla", "ancla_fin", "lado", "nota", "dx", "dy"] as const;
const CLAVES_PASO = [
  "id",
  "maqueta",
  "pagina",
  "foco",
  "foco_b",
  "item",
  "filtro",
  "filtro_a",
  "filtro_b",
  "comparar",
  "titular",
  "apoyo",
  "nota",
  "puntos",
  "alinear",
  "enfasis",
  "anotaciones",
  "construir",
  "transicion",
  "duracion",
  "tramo",
  "imagen",
  "imagen_alt",
  "division",
  "mapa_modo",
  "saltar_sin_cifra",
] as const;

/**
 * Listas cerradas de claves, por parte del documento. Las compara con R
 * `normalizar.test.ts` (`.TABLERO_CLAVES_*` y las listas de cada `.tablero_norm_*`).
 */
export const CLAVES_DEL_MODELO = {
  documento: CLAVES_TABLERO,
  identidad: CLAVES_IDENTIDAD,
  logo: CLAVES_LOGO,
  cortes: CLAVES_CORTES,
  minimo: CLAVES_MINIMO,
  pagina: CLAVES_PAGINA,
  bloque: CLAVES_BLOQUE,
  posicion: CLAVES_POSICION,
  consulta: CLAVES_CONSULTA,
  item: CLAVES_ITEM,
  filtro: ["variable", "codigo"],
  agrupacion: CLAVES_AGRUPACION,
  territorio: CLAVES_TERRITORIO,
  ambito: CLAVES_AMBITO,
  vista: CLAVES_VISTA,
  recorrido: CLAVES_RECORRIDO,
  patron: CLAVES_PATRON,
  anotacion: CLAVES_ANOTACION,
  paso: CLAVES_PASO,
  escalas: CLAVES_ESCALAS,
  bases: CLAVES_BASES,
  baseComparada: CLAVES_BASE_COMPARADA,
  salto: CLAVES_SALTO,
  panorama: CLAVES_PANORAMA,
  extremos: CLAVES_EXTREMOS,
  lineasNivel: CLAVES_LINEAS_NIVEL,
} as const satisfies Record<string, readonly string[]>;

export const MINIMO_DEFECTO: MinimoCasos = { suprimir: 5, insuficiente: 30 };
export const PATRON_DEFECTO: PatronDeLamina = { logo: "arriba", estudio: true, fecha: false, numero: true, margen: "normal" };
/** Id reservado del grupo "Otros" (`TABLERO_AGRUPACION_OTROS`). */
export const AGRUPACION_OTROS = "_otros";
const DIGITOS_UBIGEO: Record<NivelTerritorio, number> = { departamento: 2, provincia: 4, distrito: 6 };
const COLOR_REGEX = /^#([0-9A-Fa-f]{6}|[0-9A-Fa-f]{8})$/;

function repetidos(ids: readonly string[]): string[] {
  return ids.filter((v, i) => ids.indexOf(v) !== i);
}

function exigirUnicos(ids: readonly string[], que: string): void {
  if (repetidos(ids).length) throw new ErrorDeTablero("E_TABLERO_ID_DUPLICADO", `Dos ${que} tienen el mismo identificador.`);
}

/** `.tablero_opcion`: un valor de una lista cerrada, o `null` si se permite. */
function opcion<T extends string>(catalogo: readonly T[], x: unknown, campo: string, nulo: boolean): T | null {
  const v = desenvolver(x);
  if (esNulo(v) && nulo) return null;
  const valida = deCatalogo(catalogo, v);
  if (valida === null) {
    return invalido(`'${campo}' tiene un valor que no se conoce: '${typeof v === "string" ? v : ""}'.`, campo);
  }
  return valida;
}

function opcionRequerida<T extends string>(catalogo: readonly T[], x: unknown, campo: string): T {
  return opcion(catalogo, x, campo, false) as T;
}

function logicoDocumento(x: unknown, campo: string, defecto: boolean): boolean {
  const v = desenvolver(x);
  if (esNulo(v)) return defecto;
  if (typeof v !== "boolean") return invalido(`'${campo}' debe ser verdadero o falso.`, campo);
  return v;
}

/** `.tablero_entero_libre`: entero en un rango, o `null`. */
function enteroEnRango(x: unknown, campo: string, minimo: number, maximo: number): number | null {
  const v = desenvolver(x);
  if (esNulo(v)) return null;
  if (typeof v !== "number" || !Number.isInteger(v) || v < minimo || v > maximo) {
    return invalido(`'${campo}' debe ser un entero entre ${minimo} y ${maximo}.`, campo);
  }
  return v;
}

/** `.tablero_texto_requerido`. */
function textoRequerido(x: unknown, campo: string, max: number): string {
  const v = desenvolver(x);
  const t = typeof v === "string" ? textoLibre(v, max) : "";
  if (t === "") return invalido(`'${campo}' no puede quedar vacío.`, campo);
  return t;
}

/** Código de una opción: texto o número, sin espacios en los bordes y no vacío. */
function codigoDeOpcion(x: unknown): string | null {
  const v = desenvolver(x);
  const t = typeof v === "string" || (typeof v === "number" && Number.isFinite(v)) ? String(v).trim() : "";
  return t === "" ? null : t;
}

function idONulo(x: unknown, que: string): string | null {
  return esNulo(x) ? null : id(x, que);
}

/** Filtros de una vista o de un paso: forma más cortes declarados (`.tablero_corte_declarado`). */
function filtrosDeclarados(x: unknown, campo: string, cortes: Cortes): Filtro[] {
  const out = filtros(x, campo);
  for (const f of out) {
    if (!cortes.variables.includes(f.variable)) {
      throw new ErrorDeTablero("E_TABLERO_CORTE", `'${f.variable}' no está entre los cortes que declara el tablero.`, campo);
    }
  }
  if (out.length === 2 && !cortes.cruzar_dos) {
    throw new ErrorDeTablero("E_TABLERO_CORTE", "El tablero no permite cruzar dos cortes.", campo);
  }
  return out;
}

function normIdentidad(x: unknown): Identidad {
  const o = objeto(x, "identidad");
  rechazarAjenas(o, CLAVES_IDENTIDAD, "La identidad del tablero");
  const logos = lista(o.logos, "identidad.logos").map((l): Logo => {
    if (!esObjeto(l) || !Object.keys(l).length) return invalido("Cada logo debe ser un objeto con su id.", "identidad.logos");
    rechazarAjenas(l, CLAVES_LOGO, "Un logo");
    return { id: id(l.id, "un logo"), alt: textoLibre(l.alt, 200) };
  });
  exigirUnicos(
    logos.map((l) => l.id),
    "logos",
  );
  // Una clave ausente y una vacía no dicen lo mismo: sin `por_encargo_de` vale el cliente de la Ficha del estudio; con "" la
  // persona lo quitó a propósito (`tipos.ts`).
  return {
    titulo: textoLibre(o.titulo, 200),
    subtitulo: textoLibre(o.subtitulo, 300),
    ...(o.elaborado_por !== undefined ? { elaborado_por: textoLibre(o.elaborado_por, 200) } : {}),
    ...(o.por_encargo_de !== undefined ? { por_encargo_de: textoLibre(o.por_encargo_de, 200) } : {}),
    logos,
  };
}

function normTema(x: unknown): Record<string, ValorDeTema> {
  const o = objeto(x, "tema");
  const out: Record<string, ValorDeTema> = {};
  for (const [k, crudo] of Object.entries(o)) {
    // `.tablero_nulos_en`: un valor nulo del tema llega como `{}` o `[]` y se lee como null.
    const v = esNulo(crudo) ? null : desenvolver(crudo);
    const escalar = v === null || typeof v === "string" || typeof v === "boolean" || (typeof v === "number" && Number.isFinite(v));
    if (!escalar) return invalido(`El valor '${k}' del tema debe ser un texto, un número o un sí/no.`, k);
    // `.tablero_norm_animacion_comparar`: solo los valores de la lista; nulo es la de partida.
    if (k === "animacion_comparar" && v !== null && !(ANIMACIONES_COMPARAR as readonly ValorDeTema[]).includes(v)) {
      return invalido(`La animación al comparar debe ser una de: ${ANIMACIONES_COMPARAR.join(", ")}.`, "tema.animacion_comparar");
    }
    out[k] = v;
  }
  return out;
}

/** La animación al comparar del tablero (contrato E3, 22.2): la del tema o, si falta o es nula, `"vuelo"`. */
export function animacionAlComparar(tema: Readonly<Record<string, ValorDeTema>>): AnimacionComparar {
  const v = tema.animacion_comparar;
  return ANIMACIONES_COMPARAR.find((a) => a === v) ?? ANIMACION_COMPARAR_DE_PARTIDA;
}

/** `.tablero_norm_paletas`: `{lista: {codigo: "#RRGGBB"}}`. */
function normPaletas(x: unknown): PaletasDeBase {
  const o = objeto(x, "paletas");
  const out: Record<string, Record<string, string>> = {};
  for (const [listaDeOpciones, colores] of Object.entries(o)) {
    const c = objeto(colores, "paletas");
    const porCodigo: Record<string, string> = {};
    for (const [codigo, color] of Object.entries(c)) {
      const v = desenvolver(color);
      if (typeof v !== "string" || !COLOR_REGEX.test(v)) {
        return invalido(`El color del código '${codigo}' en la lista '${listaDeOpciones}' debe escribirse como #RRGGBB.`, "paletas");
      }
      porCodigo[codigo] = v;
    }
    out[listaDeOpciones] = porCodigo;
  }
  return out;
}

function normRotulos(x: unknown): Record<string, string> {
  const o = objeto(x, "rotulos");
  const out: Record<string, string> = {};
  for (const [variable, rotulo] of Object.entries(o)) out[variable] = textoRequerido(rotulo, "rotulos", 200);
  return out;
}

function normCortes(x: unknown): Cortes {
  const o = objeto(x, "cortes");
  rechazarAjenas(o, CLAVES_CORTES, "Los cortes del tablero");
  const cruzar = desenvolver(o.cruzar_dos);
  if (cruzar !== undefined && cruzar !== null && typeof cruzar !== "boolean") {
    return invalido("'cruzar_dos' debe ser verdadero o falso.", "cruzar_dos");
  }
  const varias = desenvolver(o.varias_opciones);
  if (varias !== undefined && varias !== null && typeof varias !== "boolean") {
    return invalido("'varias_opciones' debe ser verdadero o falso.", "varias_opciones");
  }
  const variables = nombresDeVariable(o.variables, "cortes.variables");
  const formas: Record<string, FormaDeCorte> = {};
  for (const [variable, f] of Object.entries(objeto(o.formas, "cortes.formas"))) {
    if (!variables.includes(variable)) {
      return invalido(`'cortes.formas' da forma a '${variable}', que no es un filtro declarado.`, "cortes.formas");
    }
    formas[variable] = opcionRequerida(FORMAS_DE_CORTE, f, "cortes.formas");
  }
  // `.tablero_norm_origen`: de qué base es cada filtro declarado. Sin entradas no se escribe.
  const origen: Record<string, string> = {};
  for (const [variable, base] of Object.entries(objeto(o.origen, "cortes.origen"))) {
    if (!variables.includes(variable)) {
      return invalido(`'cortes.origen' dice la base de '${variable}', que no es un filtro declarado.`, "cortes.origen");
    }
    origen[variable] = nombreDeBase(base, "cortes.origen", false) as string;
  }
  // `.tablero_norm_comparar`: qué filtros se ofrecen en "Comparar por". Sin la clave, todos.
  let comparar: string[] | undefined;
  if (o.comparar !== undefined && o.comparar !== null) {
    comparar = nombresDeVariable(o.comparar, "cortes.comparar");
    const ajena = comparar.find((v) => !variables.includes(v));
    if (ajena !== undefined) return invalido(`'cortes.comparar' ofrece '${ajena}', que no es un filtro declarado.`, "cortes.comparar");
  }
  return { variables, cruzar_dos: cruzar === true, ...(varias === true ? { varias_opciones: true } : {}), formas, ...(Object.keys(origen).length ? { origen } : {}), ...(comparar ? { comparar } : {}) };
}

// --- Documento: bases y capas por base (`api/R/dashboard_tablero_bases.R`) ------------

/** `.tablero_base_nombre`: texto no vacío de hasta 200 caracteres, sin "$". `null` es heredar. */
function nombreDeBase(x: unknown, campo: string, nulo = true): string | null {
  const v = desenvolver(x);
  if (esNulo(v) && nulo) return null;
  if (typeof v !== "string" || v.trim() === "" || v.length > 200 || v.includes("$")) {
    return invalido(`'${campo}' debe ser el nombre de una base del estudio.`, campo);
  }
  return v.trim();
}

/** `.tablero_norm_bases`. */
function normBases(x: unknown): BasesDelTablero {
  if (esNulo(x)) return { predeterminada: null, rotulos: {} };
  if (!esObjeto(x)) return invalido("'bases' debe ser un objeto con la base predeterminada y los rótulos.", "bases");
  rechazarAjenas(x, CLAVES_BASES, "Las bases del tablero");
  const rotulos: Record<string, string> = {};
  for (const [base, rotulo] of Object.entries(objeto(x.rotulos, "bases.rotulos"))) {
    nombreDeBase(base, "bases.rotulos", false);
    rotulos[base] = textoRequerido(rotulo, "bases.rotulos", 80);
  }
  return { predeterminada: nombreDeBase(x.predeterminada, "bases.predeterminada"), rotulos };
}

type NombreDeCapa = "paletas" | "rotulos" | "excluidas" | "agrupaciones" | "escalas" | "territorio";
type FormaDeCapa = "plana" | "por_base" | "vacia";

const conClaves = (v: unknown): v is Crudo => esObjeto(v) && Object.keys(v).length > 0;

/**
 * `.tablero_capa_forma`: una capa viene plana (la forma anterior a las varias bases) o por base. Se
 * reconoce por el tipo de sus valores, nunca por el nombre de la clave. Una capa que mezcla las dos falla.
 */
function formaDeCapa(capa: NombreDeCapa, x: unknown): FormaDeCapa {
  if (esNulo(x)) return "vacia";
  if (capa === "excluidas") return typeof x === "string" || Array.isArray(x) ? "plana" : "por_base";
  if (!esObjeto(x)) return "plana"; // la forma la rechaza el normalizador de la capa
  if (capa === "escalas") {
    const plana = Object.keys(x).every((k) => (CLAVES_ESCALAS as readonly string[]).includes(k)) && !Object.values(x).some(conClaves);
    return plana ? "plana" : "por_base";
  }
  if (capa === "territorio") return typeof desenvolver(x.variable) === "string" ? "plana" : "por_base";
  const formas = new Set<string>();
  for (const v of Object.values(x)) {
    if (esNulo(v)) continue;
    if (capa === "rotulos") formas.add(typeof desenvolver(v) === "string" || !esObjeto(v) ? "plana" : "por_base");
    else if (capa === "agrupaciones") formas.add(Array.isArray(v) ? "plana" : "por_base");
    else {
      const dentro = esObjeto(v) ? Object.values(v) : [];
      const tipos = new Set(dentro.map((w) => (esObjeto(w) ? "por_base" : "plana")));
      if (tipos.size > 1) formas.add("mixta");
      else for (const t of tipos) formas.add(t);
    }
  }
  if (!formas.size) return "vacia";
  if (formas.size > 1 || formas.has("mixta")) {
    return invalido(`La capa '${capa}' mezcla valores de una sola base con valores por base.`, capa);
  }
  return formas.has("plana") ? "plana" : "por_base";
}

/**
 * `.tablero_norm_capa`: la capa en su forma por base. Plana, se valida como siempre y va bajo la base de
 * migración; por base, cada base con su capa validada. Una base con la capa vacía no se guarda.
 */
function normCapa<T>(capa: NombreDeCapa, x: unknown, migrar: string, norm: (v: unknown) => T, vacia: (v: T) => boolean): PorBase<T> {
  const f = formaDeCapa(capa, x);
  if (f === "vacia") return {};
  if (f === "plana") {
    const v = norm(x);
    return vacia(v) ? {} : { [migrar]: v };
  }
  const out: PorBase<T> = {};
  for (const [base, crudo] of Object.entries(x as Crudo)) {
    nombreDeBase(base, capa, false);
    const v = norm(esNulo(crudo) ? null : crudo);
    if (!vacia(v)) out[base] = v;
  }
  return out;
}

const sinClaves = (v: Record<string, unknown>) => !Object.keys(v).length;

/** `.tablero_norm_comparar_bases`: la misma pregunta en varias bases. Sin bases comparadas no se escribe. */
function normCompararBases(x: unknown, consulta: Omit<Consulta, "comparar_bases">): BaseComparada[] {
  const mal = (mensaje: string, campo = "comparar_bases"): never => {
    throw new ErrorDeTablero("E_TABLERO_CONSULTA", mensaje, campo);
  };
  if (esNulo(x)) return [];
  if (!Array.isArray(x)) return mal("'comparar_bases' debe ser una lista.");
  const out = x.map((p): BaseComparada => {
    if (!conClaves(p)) return mal("Cada base comparada debe ser un objeto con su base y su pregunta.");
    rechazarAjenas(p, CLAVES_BASE_COMPARADA, "Una base comparada", "E_TABLERO_CONSULTA");
    const variable = nombreDeVariable(p.variable);
    if (variable === null) return mal("Cada base comparada necesita su pregunta.");
    const base_datos = nombreDeBase(p.base_datos, "comparar_bases.base_datos", false) as string;
    if (esNulo(p.variables)) return { base_datos, variable };
    // Una batería por base (panorama de varios públicos): de 2 a 12, con `variable` como la primera.
    const variables = nombresDeVariable(p.variables, "comparar_bases.variables");
    if (variables.length < 2 || variables.length > MAX_BASES_COMPARADAS) {
      return mal(`La batería de una base comparada lleva de 2 a ${MAX_BASES_COMPARADAS} preguntas y trae ${variables.length}.`, "comparar_bases.variables");
    }
    if (variables[0] !== variable) return mal("La pregunta de una base comparada con batería es la primera de su batería.", "comparar_bases.variable");
    return { base_datos, variable, variables };
  });
  const bases = out.map((p) => p.base_datos);
  if (repetidos(bases).length) return mal("Una base aparece dos veces entre las comparadas.");
  if (out.length < 2 || out.length > MAX_BASES_COMPARADAS) {
    return mal(`Un bloque compara de 2 a ${MAX_BASES_COMPARADAS} bases y este trae ${out.length}.`);
  }
  if (!(MEDIDAS_QUE_COMPARAN_BASES as readonly string[]).includes(consulta.medida)) {
    throw new ErrorDeTablero(
      "E_TABLERO_MEDIDA",
      `Comparar bases se calcula con ${MEDIDAS_QUE_COMPARAN_BASES.join(", ")}; la medida '${consulta.medida}' no.`,
      "medida",
    );
  }
  const ajeno = (
    [
      ["variables", consulta.variables.length > 0],
      ["items", consulta.items.length > 0],
      ["cruce", consulta.cruce !== null],
      ["filtro", consulta.filtro !== null],
      ["base_datos", consulta.base_datos !== null],
    ] as const
  ).find(([, hay]) => hay);
  if (ajeno) {
    return mal(`Un bloque que compara bases toma la base y la pregunta de cada parte: la consulta no lleva '${ajeno[0]}'.`, ajeno[0]);
  }
  return out;
}

/** `TABLERO_MAX_PARTES` y `TABLERO_COMPARAR_MEDIDAS` de R. */
export const MAX_BASES_COMPARADAS = 12;
export const MEDIDAS_QUE_COMPARAN_BASES = ["frecuencia", "multiple", "promedio", "media", "mediana"] as const;

function normMinimo(x: unknown): MinimoCasos {
  const o = objeto(x, "minimo_casos");
  rechazarAjenas(o, CLAVES_MINIMO, "El mínimo de casos", "E_TABLERO_MINIMO");
  const entero = (crudo: unknown, defecto: number, campo: string): number => {
    const v = desenvolver(crudo);
    if (v === undefined || v === null) return defecto;
    if (typeof v !== "number" || !Number.isInteger(v) || v < 1) {
      throw new ErrorDeTablero("E_TABLERO_MINIMO", `'${campo}' del mínimo de casos debe ser un entero mayor o igual a 1.`, campo);
    }
    return v;
  };
  const suprimir = entero(o.suprimir, MINIMO_DEFECTO.suprimir, "suprimir");
  const insuficiente = entero(o.insuficiente, MINIMO_DEFECTO.insuficiente, "insuficiente");
  if (insuficiente < suprimir) {
    throw new ErrorDeTablero("E_TABLERO_MINIMO", "El umbral de base insuficiente no puede ser menor que el de supresión.");
  }
  return { suprimir, insuficiente };
}

/** `.tablero_norm_agrupaciones`. */
function normAgrupaciones(x: unknown): Record<string, Agrupacion[]> {
  if (esNulo(x)) return {};
  const o = objeto(x, "agrupaciones");
  const out: Record<string, Agrupacion[]> = {};
  for (const [variable, grupos] of Object.entries(o)) {
    const deVariable = lista(grupos, "agrupaciones").map((g): Agrupacion => {
      if (!esObjeto(g) || !Object.keys(g).length) {
        return invalido("Cada agrupación debe ser un objeto con id, etiqueta y códigos.", "agrupaciones");
      }
      rechazarAjenas(g, CLAVES_AGRUPACION, "Una agrupación");
      const gid = id(g.id, "una agrupación");
      if (gid.startsWith("_") && gid !== AGRUPACION_OTROS) {
        return invalido(`El id '${gid}' empieza con guion bajo, que está reservado para '${AGRUPACION_OTROS}'.`, "agrupaciones");
      }
      const crudos = lista(g.codigos, "codigos");
      const codigos = crudos.map(codigoDeOpcion);
      if (!codigos.length || codigos.some((c) => c === null)) {
        return invalido(`La agrupación '${gid}' necesita la lista de códigos que suma.`, "codigos");
      }
      const limpios = codigos as string[];
      if (repetidos(limpios).length) return invalido(`La agrupación '${gid}' repite un código.`, "codigos");
      return { id: gid, etiqueta: textoRequerido(g.etiqueta, "etiqueta", 120), codigos: limpios };
    });
    exigirUnicos(
      deVariable.map((g) => g.id),
      "agrupaciones de la variable",
    );
    const todos = deVariable.flatMap((g) => g.codigos);
    const repetido = repetidos(todos)[0];
    if (repetido !== undefined) return invalido(`El código '${repetido}' de '${variable}' está en dos agrupaciones.`, "agrupaciones");
    out[variable] = deVariable;
  }
  return out;
}

/** `.tablero_norm_territorio`. `null` es un estudio sin variable territorial. */
function normTerritorio(x: unknown): Territorio | null {
  if (x === undefined || x === null) return null;
  if (!esObjeto(x) || !Object.keys(x).length) {
    // `{}` es el NULL de R al leer; en un documento escrito a mano también vale como sin territorio.
    if (esNulo(x)) return null;
    return invalido("'territorio' debe ser un objeto con variable, nivel y áreas.", "territorio");
  }
  rechazarAjenas(x, CLAVES_TERRITORIO, "El territorio");
  const variable = nombreDeVariable(x.variable);
  if (variable === null) return invalido("El territorio necesita su variable.", "territorio.variable");
  const nivel = opcionRequerida(NIVELES_TERRITORIO, x.nivel, "territorio.nivel");
  const digitos = DIGITOS_UBIGEO[nivel];
  const ambitos = lista(x.ambitos, "territorio.ambitos").map((a): Ambito => {
    if (!esObjeto(a) || !Object.keys(a).length) {
      return invalido("Cada área del territorio debe ser un objeto con código y ubigeo.", "territorio.ambitos");
    }
    rechazarAjenas(a, CLAVES_AMBITO, "Un área del territorio");
    const par = filtro({ variable, codigo: a.codigo }, "territorio.ambitos");
    const u = desenvolver(a.ubigeo);
    const ubigeo = typeof u === "string" ? u : "";
    // Por departamento, también el de una provincia: el mapa la recorta de su departamento (`dashboard_tablero_geo_recorte.R`).
    const patron = nivel === "departamento" ? /^[0-9]{2}([0-9]{2})?$/ : new RegExp(`^[0-9]{${digitos}}$`);
    if (!patron.test(ubigeo)) {
      return invalido(`El ubigeo del área '${par.codigo}' debe tener ${digitos} dígitos para el nivel ${nivel}.`, "territorio.ambitos");
    }
    return { codigo: par.codigo, ubigeo };
  });
  // Un código va a un área sola; un ubigeo sí puede repetirse: las opciones de una misma área se suman en el mapa
  // (`.tablero_norm_territorio`, enmienda P20).
  exigirUnicos(
    ambitos.map((a) => a.codigo),
    "áreas del territorio",
  );
  // Zonas del territorio (`zonas.ts`); sin declarar, el territorio no lleva la clave.
  const zonas = normZonasDelTerritorio(x.zonas, invalido);
  return { variable, nivel, ambitos, ...(zonas ? { zonas } : {}) };
}

function normItem(x: unknown, bloque: string): ItemDeCifra {
  if (!esObjeto(x) || !Object.keys(x).length) {
    throw new ErrorDeTablero("E_TABLERO_CONSULTA", "Cada ítem de la consulta debe ser un objeto con su id y su medida.", "items");
  }
  rechazarAjenas(x, CLAVES_ITEM, "Un ítem de la consulta", "E_TABLERO_CONSULTA");
  const iid = id(x.id, "un ítem");
  const medida = deCatalogo(MEDIDAS, x.medida);
  if (medida === null) {
    throw new ErrorDeTablero("E_TABLERO_MEDIDA", `La medida '${textoODefecto(desenvolver(x.medida))}' del ítem '${iid}' no existe en el tablero.`, "medida");
  }
  let codigo: string | null = null;
  if (!esNulo(x.codigo)) {
    codigo = codigoDeOpcion(x.codigo);
    if (codigo === null) throw new ErrorDeTablero("E_TABLERO_CONSULTA", `El código del ítem '${iid}' debe ser un texto.`, "codigo");
  }
  return { id: iid, medida, variables: nombresDeVariable(x.variables, "variables"), codigo };
}

/** `.tablero_norm_consulta`. `null` (o `{}`, el NULL de R) es un bloque sin consulta. */
export function normalizarConsulta(x: unknown, bloque = ""): Consulta | null {
  if (esNulo(x)) return null;
  if (!esObjeto(x)) {
    throw new ErrorDeTablero("E_TABLERO_CONSULTA", "La consulta del bloque debe ser un objeto con su medida.");
  }
  const ajena = Object.keys(x).find((k) => !(CLAVES_CONSULTA as readonly string[]).includes(k));
  if (ajena !== undefined) {
    throw new ErrorDeTablero("E_TABLERO_CONSULTA", `La consulta trae un campo que el tablero todavía no calcula: '${ajena}'.`, ajena);
  }
  const medida = deCatalogo(MEDIDAS, x.medida);
  if (medida === null) {
    throw new ErrorDeTablero("E_TABLERO_MEDIDA", `La medida '${textoODefecto(desenvolver(x.medida))}' no existe en el tablero.`, "medida");
  }
  let cruce: string | null = null;
  if (!esNulo(x.cruce)) {
    cruce = nombreDeVariable(x.cruce);
    if (cruce === null) throw new ErrorDeTablero("E_TABLERO_CONSULTA", "'cruce' debe ser el nombre de una variable.", "cruce");
  }
  const logicoDeConsulta = (k: "cortes" | "comparar_total"): boolean | null => {
    const v = desenvolver(x[k]);
    if (v === undefined || v === null) return null;
    if (typeof v !== "boolean") throw new ErrorDeTablero("E_TABLERO_CONSULTA", `'${k}' de la consulta debe ser verdadero o falso.`, k);
    return v;
  };
  const cortes = logicoDeConsulta("cortes");
  const comparar = logicoDeConsulta("comparar_total");
  const items = lista(x.items, "items").map((it) => normItem(it, bloque));
  exigirUnicos(
    items.map((it) => it.id),
    "ítems del bloque",
  );
  const consulta: Consulta = {
    medida,
    variables: nombresDeVariable(x.variables, "variables"),
    cruce,
    cortes: cortes ?? true,
    filtro: filtroONulo(x.filtro, "consulta.filtro"),
    items,
    comparar_total: comparar === true,
    base_datos: nombreDeBase(x.base_datos, "consulta.base_datos"),
  };
  const comparadas = normCompararBases(x.comparar_bases, consulta);
  const conBases: Consulta = comparadas.length ? { ...consulta, comparar_bases: comparadas } : consulta;
  // Brecha entre grupos y pregunta filtro con su subpregunta, en el orden de R (`.tablero_norm_consulta`).
  const conBrecha: Consulta = normBrecha(x.brecha, conBases) ? { ...conBases, brecha: true } : conBases;
  const salto = normSalto(x.salto, conBrecha);
  const conSalto: Consulta = salto ? { ...conBrecha, salto } : conBrecha;
  // Panorama de públicos y fortalezas y alertas, en el orden de R.
  const panorama = normPanorama(x.panorama, conSalto);
  const conPanorama: Consulta = panorama ? { ...conSalto, panorama } : conSalto;
  const extremos = normExtremos(x.extremos, conPanorama);
  const conExtremos: Consulta = extremos ? { ...conPanorama, extremos } : conPanorama;
  // Total y línea por nivel y cobertura, en el orden de R.
  const lineas = normLineasNivel(x.lineas_nivel, conExtremos);
  const conLineas: Consulta = lineas ? { ...conExtremos, lineas_nivel: lineas } : conExtremos;
  const conCobertura: Consulta = normCobertura(x.cobertura, conLineas) ? { ...conLineas, cobertura: true } : conLineas;
  exigirBaterias(conCobertura);
  // Cortes del histograma (`.tablero_norm_tramos`).
  const tramos = normTramos(x.tramos, conCobertura);
  return tramos ? { ...conCobertura, tramos } : conCobertura;
}

/** `.tablero_norm_tramos`: Sturges, el de partida, no se escribe. */
function normTramos(x: unknown, consulta: Consulta): TramosDeConsulta | null {
  if (esNulo(x)) return null;
  const mal = (mensaje: string): never => {
    throw new ErrorDeTablero("E_TABLERO_CONSULTA", mensaje, "tramos");
  };
  if (consulta.medida !== "tramos") return mal("Los tramos solo van con la medida 'tramos'.");
  if (!esObjeto(x)) return mal("'tramos' debe ser un objeto con su criterio.");
  rechazarAjenas(x, ["criterio", "ancho"], "Los tramos de la consulta", "E_TABLERO_CONSULTA");
  const criterio = esNulo(x.criterio) ? "sturges" : desenvolver(x.criterio);
  if (typeof criterio !== "string" || !(CRITERIOS_DE_TRAMOS as readonly string[]).includes(criterio)) return mal("El criterio de los tramos es 'sturges', 'freedman' o 'amplitud'.");
  const ancho = esNulo(x.ancho) ? null : desenvolver(x.ancho);
  if (criterio === "amplitud") {
    if (typeof ancho !== "number" || !Number.isFinite(ancho) || ancho <= 0) return mal("Con tramos de amplitud fija, 'ancho' debe ser un número mayor que 0.");
    return { criterio, ancho };
  }
  if (ancho !== null) return mal("'ancho' solo va con el criterio 'amplitud'.");
  return criterio === "sturges" ? null : { criterio: criterio as CriterioDeTramos };
}

/** `.tablero_comparar_exigir_baterias`: una batería por base solo va en un panorama, y el panorama la exige en todas. */
function exigirBaterias(consulta: Consulta): void {
  const partes = consulta.comparar_bases ?? [];
  if (!partes.length) return;
  const con = partes.map((p) => (p.variables?.length ?? 0) > 0);
  if (consulta.panorama === undefined && con.some(Boolean)) {
    throw new ErrorDeTablero("E_TABLERO_CONSULTA", "Una batería por base solo va en un panorama de públicos.", "comparar_bases.variables");
  }
  if (consulta.panorama !== undefined && !con.every(Boolean)) {
    throw new ErrorDeTablero("E_TABLERO_CONSULTA", "El panorama de públicos lleva la batería de cada base.", "comparar_bases.variables");
  }
}

/** `.tablero_norm_lineas_nivel`. */
function normLineasNivel(x: unknown, consulta: Consulta): LineasNivelDeConsulta | null {
  if (esNulo(x)) return null;
  const mal = (mensaje: string, campo = "lineas_nivel"): never => {
    throw new ErrorDeTablero("E_TABLERO_CONSULTA", mensaje, campo);
  };
  if (!esObjeto(x)) return mal("'lineas_nivel' debe ser un objeto con sus series.");
  rechazarAjenas(x, CLAVES_LINEAS_NIVEL, "La línea por nivel de la consulta", "E_TABLERO_CONSULTA");
  if (consulta.medida !== "cruce" || consulta.cruce === null) return mal("La línea por nivel necesita la pregunta de niveles ('cruce') y la medida cruce.");
  if (consulta.variables.length !== 1) return mal(`La línea por nivel lleva una pregunta y trae ${consulta.variables.length}.`, "variables");
  const ajeno = (
    [
      ["items", consulta.items.length > 0],
      ["comparar_bases", (consulta.comparar_bases?.length ?? 0) > 0],
      ["comparar_total", consulta.comparar_total],
      ["brecha", consulta.brecha === true],
      ["salto", consulta.salto !== undefined],
      ["panorama", consulta.panorama !== undefined],
      ["extremos", consulta.extremos !== undefined],
    ] as const
  ).find(([, hay]) => hay);
  if (ajeno) return mal(`La línea por nivel no lleva '${ajeno[0]}'.`, ajeno[0]);
  const crudas = esNulo(x.series) ? [] : Array.isArray(x.series) ? x.series : [x.series];
  const series = crudas.map((v) => {
    const t = desenvolver(v);
    if (typeof t !== "string" || t.trim() === "") return mal("Cada serie de la línea por nivel es el id de una agrupación o el código de una opción.", "lineas_nivel.series");
    return t.trim();
  });
  if (series.length > LINEAS_NIVEL_SERIES) return mal(`La línea por nivel lleva hasta ${LINEAS_NIVEL_SERIES} series y trae ${series.length}.`, "lineas_nivel.series");
  if (repetidos(series).length) return mal("Una serie aparece dos veces en la línea por nivel.", "lineas_nivel.series");
  return { series };
}

/** `.tablero_norm_cobertura`. */
function normCobertura(x: unknown, consulta: Consulta): boolean {
  if (esNulo(x)) return false;
  const v = desenvolver(x);
  if (typeof v !== "boolean") throw new ErrorDeTablero("E_TABLERO_CONSULTA", "'cobertura' de la consulta debe ser verdadero o falso.", "cobertura");
  if (!v) return false;
  if (consulta.medida !== "conteo") throw new ErrorDeTablero("E_TABLERO_MEDIDA", `La cobertura se calcula con conteo; la medida '${consulta.medida}' no.`, "medida");
  const ajeno = (
    [
      ["variables", consulta.variables.length > 0],
      ["cruce", consulta.cruce !== null],
      ["filtro", consulta.filtro !== null],
      ["items", consulta.items.length > 0],
      ["comparar_bases", (consulta.comparar_bases?.length ?? 0) > 0],
      ["comparar_total", consulta.comparar_total],
      ["brecha", consulta.brecha === true],
      ["salto", consulta.salto !== undefined],
      ["panorama", consulta.panorama !== undefined],
      ["extremos", consulta.extremos !== undefined],
      ["lineas_nivel", consulta.lineas_nivel !== undefined],
    ] as const
  ).find(([, hay]) => hay);
  if (ajeno) throw new ErrorDeTablero("E_TABLERO_CONSULTA", `La cobertura toma las bases del estudio: la consulta no lleva '${ajeno[0]}'.`, ajeno[0]);
  return true;
}

/** `.tablero_norm_bateria_indicador`: una batería de 2 o más preguntas, en frecuencia, sin nada que la parta. */
function normBateriaIndicador(consulta: Consulta, campo: "panorama" | "extremos", nombre: string): void {
  if (consulta.medida !== "frecuencia") throw new ErrorDeTablero("E_TABLERO_MEDIDA", `${nombre} se calcula con frecuencia; la medida '${consulta.medida}' no.`, "medida");
  // El panorama de varios públicos lleva la batería de cada base en `comparar_bases` (`exigirBaterias`).
  const varios = campo === "panorama" && (consulta.comparar_bases?.length ?? 0) > 0;
  if (varios && consulta.variables.length) {
    throw new ErrorDeTablero("E_TABLERO_CONSULTA", `${nombre} de varios públicos toma las preguntas de cada base: la consulta no lleva 'variables'.`, "variables");
  }
  if (!varios && consulta.variables.length < 2) throw new ErrorDeTablero("E_TABLERO_CONSULTA", `${nombre} necesita al menos 2 preguntas y trae ${consulta.variables.length}.`, "variables");
  const ajeno = (
    [
      ["cruce", consulta.cruce !== null],
      ["items", consulta.items.length > 0],
      ["comparar_bases", (consulta.comparar_bases?.length ?? 0) > 0],
      ["comparar_total", consulta.comparar_total],
      ["brecha", consulta.brecha === true],
      ["salto", consulta.salto !== undefined],
      ["panorama", consulta.panorama !== undefined],
    ] as const
  ).find(([k, hay]) => k !== campo && !(varios && k === "comparar_bases") && hay);
  if (ajeno) throw new ErrorDeTablero("E_TABLERO_CONSULTA", `${nombre} no lleva '${ajeno[0]}'.`, ajeno[0]);
}

/** `.tablero_norm_indicador`: texto no vacío o nada. */
function normIndicador(x: unknown, campo: string): string | undefined {
  if (esNulo(x)) return undefined;
  const v = desenvolver(x);
  if (typeof v !== "string" || v.trim() === "") {
    throw new ErrorDeTablero("E_TABLERO_CONSULTA", `'${campo}.indicador' debe ser el id de una agrupación o el código de una opción.`, `${campo}.indicador`);
  }
  return v.trim();
}

/** `.tablero_norm_panorama`. */
function normPanorama(x: unknown, consulta: Consulta): PanoramaDeConsulta | null {
  if (esNulo(x)) return null;
  if (!esObjeto(x)) throw new ErrorDeTablero("E_TABLERO_CONSULTA", "'panorama' debe ser un objeto con el indicador y la referencia.", "panorama");
  rechazarAjenas(x, CLAVES_PANORAMA, "El panorama de la consulta", "E_TABLERO_CONSULTA");
  normBateriaIndicador(consulta, "panorama", "El panorama de públicos");
  const r = esNulo(x.referencia) ? PANORAMA_REFERENCIA : desenvolver(x.referencia);
  if (typeof r !== "number" || !Number.isFinite(r) || r < 0 || r > 100) {
    throw new ErrorDeTablero("E_TABLERO_CONSULTA", "'panorama.referencia' debe ser un porcentaje de 0 a 100.", "panorama.referencia");
  }
  const indicador = normIndicador(x.indicador, "panorama");
  return indicador === undefined ? { referencia: r } : { referencia: r, indicador };
}

/** `.tablero_norm_extremos`. */
function normExtremos(x: unknown, consulta: Consulta): ExtremosDeConsulta | null {
  if (esNulo(x)) return null;
  if (!esObjeto(x)) throw new ErrorDeTablero("E_TABLERO_CONSULTA", "'extremos' debe ser un objeto con cuántas preguntas van en cada columna.", "extremos");
  rechazarAjenas(x, CLAVES_EXTREMOS, "Las fortalezas y alertas de la consulta", "E_TABLERO_CONSULTA");
  normBateriaIndicador(consulta, "extremos", "Fortalezas y alertas");
  const n = esNulo(x.n) ? EXTREMOS_N.defecto : desenvolver(x.n);
  if (typeof n !== "number" || !Number.isInteger(n) || n < 1 || n > EXTREMOS_N.maximo) {
    throw new ErrorDeTablero("E_TABLERO_CONSULTA", `'extremos.n' debe ser un número entero de 1 a ${EXTREMOS_N.maximo}.`, "extremos.n");
  }
  const indicador = normIndicador(x.indicador, "extremos");
  return indicador === undefined ? { n } : { n, indicador };
}

/** `TABLERO_BRECHA_MEDIDAS` de R. */
const MEDIDAS_DE_BRECHA: readonly Medida[] = ["frecuencia", "multiple", "cruce"];

/** `.tablero_norm_brecha`: `true` si la pide; `false` si no (y la clave no se escribe). */
function normBrecha(x: unknown, consulta: Consulta): boolean {
  if (esNulo(x)) return false;
  const v = desenvolver(x);
  if (typeof v !== "boolean") throw new ErrorDeTablero("E_TABLERO_CONSULTA", "'brecha' de la consulta debe ser verdadero o falso.", "brecha");
  if (!v) return false;
  if (consulta.cruce === null || !MEDIDAS_DE_BRECHA.includes(consulta.medida)) {
    throw new ErrorDeTablero(
      "E_TABLERO_CONSULTA",
      "La diferencia entre grupos necesita una pregunta que defina los grupos ('cruce') y una medida de porcentajes (frecuencia, múltiple o cruce).",
      "brecha",
    );
  }
  if (consulta.items.length || consulta.comparar_bases?.length) {
    throw new ErrorDeTablero("E_TABLERO_CONSULTA", "La diferencia entre grupos se calcula entre los grupos de una pregunta, no en una fila de cifras ni entre bases.", "brecha");
  }
  return true;
}

/** `.tablero_norm_salto`: la subpregunta y la respuesta que la habilita, o `null` (y la clave no se escribe). */
function normSalto(x: unknown, consulta: Consulta): SaltoDeConsulta | null {
  if (esNulo(x)) return null;
  const mal = (mensaje: string, campo: string, code = "E_TABLERO_CONSULTA"): never => {
    throw new ErrorDeTablero(code, mensaje, campo);
  };
  if (!esObjeto(x)) return mal("'salto' debe ser un objeto con la subpregunta y la respuesta que la habilita.", "salto");
  rechazarAjenas(x, CLAVES_SALTO, "El salto de la consulta", "E_TABLERO_CONSULTA");
  const s = desenvolver(x.subpregunta);
  const subpregunta = typeof s === "string" ? s.trim() : "";
  if (subpregunta === "") return mal("El salto necesita la subpregunta.", "salto.subpregunta");
  // `.tablero_arreglo`: un código suelto vale como lista de uno; un objeto, no.
  const h = x.habilita;
  const suelto = typeof h === "string" || typeof h === "number";
  if (!esNulo(h) && !suelto && !Array.isArray(h)) return mal("'salto.habilita' debe ser una lista.", "salto.habilita", "E_TABLERO_INVALIDO");
  const crudos: unknown[] = esNulo(h) ? [] : Array.isArray(h) ? h : [h];
  const codigos = [...new Set(crudos.flatMap((c) => (typeof c === "string" || (typeof c === "number" && Number.isFinite(c)) ? [String(c).trim()] : [])))].filter((c) => c !== "");
  if (codigos.length !== 1) {
    return mal(
      `El salto necesita una respuesta de la pregunta filtro que habilite la subpregunta y trae ${codigos.length}. Con varias respuestas, el tablero todavía no la calcula.`,
      "salto.habilita",
    );
  }
  if (consulta.variables.length !== 1) return mal("Con salto, 'variables' es solo la pregunta filtro.", "variables");
  if (consulta.variables[0] === subpregunta) return mal("La subpregunta tiene que ser otra pregunta que la filtro.", "salto.subpregunta");
  if (consulta.medida !== "frecuencia" && consulta.medida !== "cruce") {
    return mal(`La pregunta filtro se calcula con frecuencia (o cruce con grupos); la medida '${consulta.medida}' no.`, "medida", "E_TABLERO_MEDIDA");
  }
  const ajeno = (
    [
      ["items", consulta.items.length > 0],
      ["comparar_bases", (consulta.comparar_bases?.length ?? 0) > 0],
      ["comparar_total", consulta.comparar_total],
      ["filtro", consulta.filtro !== null],
      ["brecha", consulta.brecha === true],
    ] as const
  ).find(([, hay]) => hay);
  if (ajeno) return mal(`La pregunta filtro con su subpregunta no lleva '${ajeno[0]}'.`, ajeno[0]);
  return { subpregunta, habilita: codigos };
}

function normPosicion(x: unknown, bloque: string): Posicion {
  if (esNulo(x) || !esObjeto(x)) {
    throw new ErrorDeTablero("E_TABLERO_POSICION", "El bloque no tiene posición en la rejilla.", bloque);
  }
  rechazarAjenas(x, CLAVES_POSICION, "La posición del bloque", "E_TABLERO_POSICION");
  const posicion: Posicion = {
    col: enteroDePosicion(x.col, "col", 0),
    fila: enteroDePosicion(x.fila, "fila", 0),
    ancho: enteroDePosicion(x.ancho, "ancho", 1),
    alto: enteroDePosicion(x.alto, "alto", 1),
  };
  if (posicion.col + posicion.ancho > TABLERO_COLUMNAS) {
    throw new ErrorDeTablero(
      "E_TABLERO_POSICION",
      `El bloque se sale de la rejilla: columna ${posicion.col} más ancho ${posicion.ancho} pasa de ${TABLERO_COLUMNAS} columnas.`,
      bloque,
    );
  }
  return posicion;
}

function normBloque(x: unknown): Bloque {
  if (!esObjeto(x) || !Object.keys(x).length) return invalido("Cada bloque debe ser un objeto.");
  const bid = id(x.id, "un bloque");
  rechazarAjenas(x, CLAVES_BLOQUE, "El bloque");
  const tipo = deCatalogo(TIPOS_BLOQUE, x.tipo);
  if (tipo === null) {
    throw new ErrorDeTablero("E_TABLERO_TIPO_BLOQUE", `El tipo de bloque '${textoODefecto(desenvolver(x.tipo))}' no existe en el tablero.`, "tipo");
  }
  return {
    id: bid,
    tipo,
    posicion: normPosicion(x.posicion, bid),
    consulta: normalizarConsulta(x.consulta, bid),
    aspecto: objetoLibre(x.aspecto, "aspecto"),
    interaccion: objetoLibre(x.interaccion, "interaccion"),
    animacion: objetoLibre(x.animacion, "animacion"),
  };
}

/** Dos rectángulos de la rejilla se montan si comparten al menos una celda. */
export function seMontan(a: Posicion, b: Posicion): boolean {
  return a.col < b.col + b.ancho && b.col < a.col + a.ancho && a.fila < b.fila + b.alto && b.fila < a.fila + a.alto;
}

function validarSolapes(bloques: readonly Bloque[]): void {
  for (let i = 0; i < bloques.length - 1; i += 1) {
    for (let j = i + 1; j < bloques.length; j += 1) {
      if (seMontan(bloques[i].posicion, bloques[j].posicion)) {
        throw new ErrorDeTablero("E_TABLERO_SOLAPE", `Los bloques '${bloques[i].id}' y '${bloques[j].id}' ocupan la misma parte de la página.`);
      }
    }
  }
}

function normPagina(x: unknown): Pagina {
  if (!esObjeto(x) || !Object.keys(x).length) return invalido("Cada página debe ser un objeto.");
  const pid = id(x.id, "una página");
  rechazarAjenas(x, CLAVES_PAGINA, "La página");
  const bloques = lista(x.bloques, "bloques").map(normBloque);
  validarSolapes(bloques);
  return {
    id: pid,
    nombre: textoLibre(x.nombre, 120),
    icono: textoLibre(x.icono, 60),
    base_datos: nombreDeBase(x.base_datos, "base_datos"),
    filtro: filtroONulo(x.filtro, "filtro"),
    bloques,
  };
}

function exigirPagina(pagina: string | null, idsPaginas: readonly string[]): void {
  if (pagina !== null && !idsPaginas.includes(pagina)) invalido(`La página '${pagina}' no existe en el tablero.`, "pagina");
}

/** `.tablero_norm_vistas`. */
function normVistas(x: unknown, paginas: readonly Pagina[], cortes: Cortes): Vista[] {
  const idsPaginas = paginas.map((p) => p.id);
  const vistas = lista(x, "vistas").map((v): Vista => {
    if (!esObjeto(v) || !Object.keys(v).length) {
      return invalido("Cada vista debe ser un objeto con id, nombre, página y filtros.", "vistas");
    }
    rechazarAjenas(v, CLAVES_VISTA, "Una vista");
    const vid = id(v.id, "una vista");
    const pagina = id(v.pagina, "la página de la vista");
    exigirPagina(pagina, idsPaginas);
    return { id: vid, nombre: textoLibre(v.nombre, 120), pagina, filtro: filtrosDeclarados(v.filtro, "filtro", cortes) };
  });
  exigirUnicos(
    vistas.map((v) => v.id),
    "vistas",
  );
  return vistas;
}

function normPatron(x: unknown): PatronDeLamina {
  if (x === undefined || x === null) return { ...PATRON_DEFECTO };
  const o = objeto(x, "patron");
  rechazarAjenas(o, CLAVES_PATRON, "El patrón de escena");
  const d = PATRON_DEFECTO;
  return {
    logo: opcionRequerida(["arriba", "abajo", "ninguno"] as const, o.logo ?? d.logo, "patron.logo"),
    estudio: logicoDocumento(o.estudio, "patron.estudio", d.estudio),
    fecha: logicoDocumento(o.fecha, "patron.fecha", d.fecha),
    numero: logicoDocumento(o.numero, "patron.numero", d.numero),
    margen: opcionRequerida(["normal", "amplio"] as const, o.margen ?? d.margen, "patron.margen"),
  };
}

/** `a$dx %||% 0L`: solo la ausencia toma 0; un `{}` no es un entero. */
function desplazamiento(x: unknown, campo: string): number {
  if (x === undefined || x === null) return 0;
  if (esNulo(x)) return invalido(`'${campo}' debe ser un entero entre -5000 y 5000.`, campo);
  return enteroEnRango(x, campo, -5000, 5000) ?? 0;
}

function normAnotacion(x: unknown): Anotacion {
  if (!esObjeto(x) || !Object.keys(x).length) {
    return invalido("Cada anotación debe ser un objeto con su id, tipo y ancla.", "anotaciones");
  }
  rechazarAjenas(x, CLAVES_ANOTACION, "Una anotación");
  const aid = id(x.id, "una anotación");
  const a = desenvolver(x.ancla);
  const ancla = typeof a === "string" ? a.trim() : "";
  if (ancla === "") return invalido("La anotación necesita el código de la opción donde se ancla.", "ancla");
  let anclaFin: string | null = null;
  if (!esNulo(x.ancla_fin)) {
    const f = desenvolver(x.ancla_fin);
    anclaFin = typeof f === "string" ? f.trim() : "";
    if (anclaFin === "") return invalido("'ancla_fin' debe ser el código de una opción.", "ancla_fin");
  }
  return {
    id: aid,
    tipo: opcionRequerida(TIPOS_ANOTACION, x.tipo, "anotaciones.tipo"),
    ancla,
    ancla_fin: anclaFin,
    lado: opcion(["a", "b"] as const, x.lado, "anotaciones.lado", true),
    nota: textoLibre(x.nota, 300),
    dx: desplazamiento(x.dx, "dx"),
    dy: desplazamiento(x.dy, "dy"),
  };
}

type IndiceDeBloques = Map<string, { pagina: string; items: string[] }>;

function exigirBloqueDePaso(bloque: string | null, pagina: string | null, indice: IndiceDeBloques): void {
  if (bloque === null) return;
  const info = indice.get(bloque);
  if (!info) {
    invalido(`El bloque '${bloque}' no existe en el tablero.`, "foco");
    return;
  }
  if (pagina !== null && info.pagina !== pagina) {
    invalido(`El bloque '${bloque}' está en la página '${info.pagina}', no en '${pagina}'.`, "foco");
  }
}

/** `.tablero_norm_paso`: forma de la lámina y sus referencias al documento. */
function normPaso(x: unknown, indice: IndiceDeBloques, idsPaginas: readonly string[], cortes: Cortes): Paso {
  if (!esObjeto(x) || !Object.keys(x).length) {
    return invalido("Cada escena del recorrido debe ser un objeto con su id y su maqueta.", "pasos");
  }
  const sid = id(x.id, "una escena");
  rechazarAjenas(x, [...CLAVES_PASO, "escena"], "Una escena del recorrido");
  const pagina = idONulo(x.pagina, "la página de la escena");
  exigirPagina(pagina, idsPaginas);
  const foco = idONulo(x.foco, "el bloque de la escena");
  const focoB = idONulo(x.foco_b, "el segundo bloque de la escena");
  exigirBloqueDePaso(foco, pagina, indice);
  exigirBloqueDePaso(focoB, pagina, indice);
  const item = idONulo(x.item, "el ítem de la escena");
  if (item !== null && (foco === null || !(indice.get(foco)?.items ?? []).includes(item))) {
    invalido(`El ítem '${item}' no es una cifra del bloque '${foco ?? ""}'.`, "item");
  }
  let tramo: [number, number] | null = null;
  if (!esNulo(x.tramo)) {
    const t = lista(x.tramo, "tramo");
    const desde = t.length === 2 ? enteroEnRango(t[0], "tramo", 0, 10000) : null;
    const hasta = t.length === 2 ? enteroEnRango(t[1], "tramo", 1, 10000) : null;
    if (desde === null || hasta === null || hasta <= desde) {
      return invalido("'tramo' debe ser [desde, hasta], con hasta mayor que desde.", "tramo");
    }
    tramo = [desde, hasta];
  }
  let division: number | null = null;
  if (!esNulo(x.division)) {
    const d = desenvolver(x.division);
    if (typeof d !== "number" || !Number.isFinite(d) || d < 0.3 || d > 0.75) {
      return invalido("'division' debe ser una proporción entre 0.3 y 0.75.", "division");
    }
    division = d;
  }
  let enfasis: string | null = null;
  if (!esNulo(x.enfasis)) {
    const e = desenvolver(x.enfasis);
    enfasis = typeof e === "string" ? e.trim() : "";
    if (enfasis === "") return invalido("'enfasis' debe ser el código de una opción.", "enfasis");
  }
  const puntos = lista(x.puntos, "puntos").map((p) => {
    if (typeof p !== "string") return invalido("'puntos' debe ser una lista de textos.", "puntos");
    return textoLibre(p, 300);
  });
  const anotaciones = lista(x.anotaciones, "anotaciones").map(normAnotacion);
  exigirUnicos(
    anotaciones.map((a) => a.id),
    "anotaciones de la escena",
  );
  const construir = desenvolver(x.construir);
  if (!esNulo(construir) && typeof construir !== "boolean") invalido("'construir' debe ser verdadero o falso.", "construir");
  return {
    id: sid,
    maqueta: opcionRequerida(MAQUETAS, x.maqueta, "maqueta"),
    pagina,
    foco,
    foco_b: focoB,
    item,
    filtro: filtrosDeclarados(x.filtro, "filtro", cortes),
    filtro_a: filtrosDeclarados(x.filtro_a, "filtro_a", cortes),
    filtro_b: filtrosDeclarados(x.filtro_b, "filtro_b", cortes),
    comparar: opcion(["filtros", "graficos"] as const, x.comparar, "comparar", true),
    titular: textoLibre(x.titular, 300),
    apoyo: textoLibre(x.apoyo, 1000),
    nota: textoLibre(x.nota, 4000),
    puntos,
    alinear: opcion(["izquierda", "centro"] as const, x.alinear, "alinear", true),
    enfasis,
    anotaciones,
    construir: typeof construir === "boolean" ? construir : null,
    transicion: opcion(TRANSICIONES, x.transicion, "transicion", true),
    duracion: enteroEnRango(x.duracion, "duracion", 2, 120),
    tramo,
    imagen: idONulo(x.imagen, "la imagen de la escena"),
    imagen_alt: textoLibre(x.imagen_alt, 300),
    division,
    mapa_modo: opcion(["coropleta", "burbujas"] as const, x.mapa_modo, "mapa_modo", true),
    saltar_sin_cifra: logicoDocumento(x.saltar_sin_cifra, "saltar_sin_cifra", false),
  };
}

/**
 * `.tablero_norm_recorridos`. Un paso llega del motor como escena y se lee como la lámina que la
 * vista de hoy dibuja, con la escena guardada al lado (`modelo/escenas.ts`). Un paso con forma de
 * lámina es el que arma la app (nuevo o editado); puede traer la escena que se leyó.
 */
function normRecorridos(x: unknown, paginas: readonly Pagina[], cortes: Cortes, idsLogos: readonly string[]): Recorrido[] {
  const idsPaginas = paginas.map((p) => p.id);
  const indice: IndiceDeBloques = new Map();
  for (const p of paginas) {
    for (const b of p.bloques) indice.set(b.id, { pagina: p.id, items: (b.consulta?.items ?? []).map((it) => it.id) });
  }
  const crudos = lista(x, "recorridos").map((r) => {
    if (!esObjeto(r) || !Object.keys(r).length) {
      return invalido("Cada recorrido debe ser un objeto con su id y sus escenas.", "recorridos");
    }
    const rid = id(r.id, "un recorrido");
    rechazarAjenas(r, CLAVES_RECORRIDO, "Un recorrido");
    return { r, rid, graficos: lista(r.graficos, "graficos").map(normGraficoPropio) };
  });
  exigirUnicos(
    [...paginas.flatMap((p) => p.bloques.map((b) => b.id)), ...crudos.flatMap((c) => c.graficos.map((g) => g.id))],
    "bloques o gráficos del recorrido",
  );
  const nombrables = indiceDeEscenas(
    paginas,
    crudos.map((c) => ({ id: c.rid, graficos: c.graficos })),
  );
  const ref: ReferenciasDeEscena = { indice: nombrables, idsPaginas, cortes, idsLogos };
  const recorridos = crudos.map(({ r, rid, graficos }): Recorrido => {
    const pasos = lista(r.pasos, "pasos").map((p) => {
      if (!pasoEsLamina(p)) return pasoDeEscena(normEscena(p, ref, rid), nombrables);
      const lamina = normPaso(p, indice, idsPaginas, cortes);
      const escena = esObjeto(p) ? escenaGuardada(p.escena) : null;
      return escena ? { ...lamina, escena } : lamina;
    });
    exigirUnicos(
      pasos.map((p) => p.id),
      "escenas del recorrido",
    );
    const paleta = opcionRequerida(PALETAS_RECORRIDO, r.paleta ?? PALETA_DE_PARTIDA, "paleta");
    const forma = opcionRequerida(FORMAS_RECORRIDO, r.forma ?? FORMA_DE_PARTIDA, "forma");
    return {
      id: rid,
      nombre: textoLibre(r.nombre, 120),
      estilo: opcionRequerida(ESTILOS_RECORRIDO, r.estilo ?? "editorial", "estilo"),
      // La de partida no se escribe (como `animacion_comparar`): un documento viejo y uno nuevo sin paleta son iguales.
      ...(paleta === PALETA_DE_PARTIDA ? {} : { paleta }),
      ...(forma === FORMA_DE_PARTIDA ? {} : { forma }),
      // Los créditos de la portada: vacíos no se escriben.
      ...creditosDelRecorrido(r),
      patron: normPatron(r.patron),
      publicar: logico(r.publicar, true),
      graficos,
      pasos,
    };
  });
  exigirUnicos(
    recorridos.map((r) => r.id),
    "recorridos",
  );
  return recorridos;
}

/**
 * La escena que un paso de la app trae de su lectura. Ya pasó por `normEscena`; aquí solo se
 * comprueba que siga siendo una escena. Sus referencias no se exigen: si un bloque se borró
 * después, `escenaDePaso` guarda lo que la lámina muestra.
 */
function escenaGuardada(x: unknown): Escena | null {
  if (!esObjeto(x)) return null;
  const claves = Object.keys(x);
  const completa = CLAVES_ESCENA.every((k) => claves.includes(k)) && claves.every((k) => (CLAVES_ESCENA as readonly string[]).includes(k));
  return completa ? (x as unknown as Escena) : null;
}

/**
 * Forma canónica del tablero, validada como `.tablero_normalizar`. `null` o
 * `undefined` es el tablero vacío en la revisión 0. Un documento sin `schema`
 * se lee como `tablero/v1`; uno con otro schema falla. Idempotente.
 */
export function normalizarTablero(x: unknown, baseActiva: string | null = null): Tablero {
  if (x === undefined || x === null) return tableroVacio();
  if (!esObjeto(x)) return invalido("El tablero debe ser un objeto.");
  const schema = desenvolver(x.schema) ?? TABLERO_SCHEMA;
  if (schema !== TABLERO_SCHEMA) {
    return invalido(`Esta versión de la app lee tableros '${TABLERO_SCHEMA}' y el documento es '${String(schema)}'.`, "schema");
  }
  rechazarAjenas(x, CLAVES_TABLERO, "El tablero");
  const paginas = lista(x.paginas, "paginas").map(normPagina);
  exigirUnicos(
    paginas.map((p) => p.id),
    "páginas del tablero",
  );
  exigirUnicos(
    paginas.flatMap((p) => p.bloques.map((b) => b.id)),
    "bloques del tablero",
  );
  const cortes = normCortes(x.cortes);
  const identidad = normIdentidad(x.identidad);
  const revisionCruda = numeroONulo(x.revision);
  const bases = normBases(x.bases);
  // Una capa plana (la forma anterior a las varias bases) va bajo la predeterminada o, sin ella, bajo la activa.
  const migrar = bases.predeterminada ?? baseActiva ?? BASE_SIN_ESTUDIO;
  return {
    schema: TABLERO_SCHEMA,
    // `calc_int(x$revision, 0L, min = 0L)`: una revisión inválida se lee como 0.
    revision: revisionCruda !== null && Number.isInteger(revisionCruda) && revisionCruda >= 0 ? revisionCruda : 0,
    identidad,
    bases,
    tema: normTema(x.tema),
    paletas: normCapa("paletas", x.paletas, migrar, normPaletas, sinClaves),
    rotulos: normCapa("rotulos", x.rotulos, migrar, normRotulos, sinClaves),
    excluidas: normCapa("excluidas", x.excluidas, migrar, (v) => nombresDeVariable(v, "excluidas"), (v) => !v.length),
    cortes,
    minimo_casos: normMinimo(x.minimo_casos),
    proteccion: normProteccion(x.proteccion),
    mostrar_casos: logicoDocumento(x.mostrar_casos, "mostrar_casos", false),
    agrupaciones: normCapa("agrupaciones", x.agrupaciones, migrar, normAgrupaciones, sinClaves),
    territorio: normCapa<Territorio | null>("territorio", x.territorio, migrar, normTerritorio, (v) => v === null) as PorBase<Territorio>,
    paginas,
    vistas: normVistas(x.vistas, paginas, cortes),
    recorridos: normRecorridos(x.recorridos, paginas, cortes, identidad.logos.map((l) => l.id)),
    escalas: normCapa("escalas", x.escalas, migrar, normEscalas, (v) => !v.confirmadas.length && !v.descartadas.length),
  };
}

/**
 * Respuesta de `GET /api/dashboard/tablero` (contrato E3, 15.2): el documento y el estado de su base. Un
 * motor anterior a las varias bases no manda esos campos: se leen sin base fijada y sin faltantes.
 */
export function normalizarTableroLeido(body: unknown): TableroLeido {
  const o = esObjeto(body) ? body : {};
  const activa = textoONulo(o.base_predeterminada);
  return {
    documento: normalizarTablero(o.documento, activa),
    base_predeterminada: activa,
    base_sin_fijar: logico(o.base_sin_fijar),
    bases_faltantes: esNulo(o.bases_faltantes) ? [] : listaDeTextos(o.bases_faltantes),
  };
}

/** Regla de las cifras: ausente o `null` es `aviso`; otro valor que no sea `estricta` falla. */
function normProteccion(x: unknown): Proteccion {
  const v = desenvolver(x);
  if (v === undefined || esNulo(v)) return "aviso";
  return opcionRequerida(PROTECCIONES, v, "proteccion");
}

/** `.tablero_norm_escalas`: nombres de listas, sin repetir y sin estar a la vez confirmada y descartada. */
function normEscalas(x: unknown): Escalas {
  const v = desenvolver(x);
  if (v === undefined || esNulo(v)) return { confirmadas: [], descartadas: [] };
  if (!esObjeto(v)) return invalido("'escalas' debe ser un objeto con las listas confirmadas y descartadas.", "escalas");
  rechazarAjenas(v, CLAVES_ESCALAS, "Las escalas");
  const nombres = (crudo: unknown, campo: string): string[] => {
    const xs = crudo === undefined || crudo === null ? [] : Array.isArray(crudo) ? crudo : typeof crudo === "string" ? [crudo] : null;
    if (xs === null) return invalido(`'${campo}' debe ser una lista de nombres de listas de opciones.`, campo);
    const out = xs.map((e) => {
      const t = typeof e === "string" ? e.trim() : "";
      if (!t || t.length > 64) return invalido(`'${campo}' debe ser una lista de nombres de listas de opciones.`, campo);
      return t;
    });
    const rep = repetidos(out)[0];
    if (rep !== undefined) return invalido(`'${campo}' repite la lista '${rep}'.`, campo);
    return out;
  };
  const confirmadas = nombres(v.confirmadas, "escalas.confirmadas");
  const descartadas = nombres(v.descartadas, "escalas.descartadas");
  const ambas = confirmadas.find((c) => descartadas.includes(c));
  if (ambas !== undefined) return invalido(`La lista '${ambas}' está a la vez confirmada y descartada como escala.`, "escalas");
  return { confirmadas, descartadas };
}

export function tableroVacio(): Tablero {
  return {
    schema: TABLERO_SCHEMA,
    revision: 0,
    identidad: { titulo: "", subtitulo: "", logos: [] },
    bases: { predeterminada: null, rotulos: {} },
    tema: {},
    paletas: {},
    rotulos: {},
    excluidas: {},
    cortes: { variables: [], cruzar_dos: false, formas: {} },
    minimo_casos: { ...MINIMO_DEFECTO },
    proteccion: "aviso",
    mostrar_casos: false,
    agrupaciones: {},
    territorio: {},
    paginas: [],
    vistas: [],
    recorridos: [],
    escalas: {},
  };
}

// --- Resultado ------------------------------------------------------------------------

function normAviso(x: unknown): Aviso {
  const o = objeto(x, "aviso", forma);
  return {
    codigo: textoODefecto(o.codigo, "aviso"),
    mensaje: textoODefecto(o.mensaje),
    etiquetas: listaDeTextos(o.etiquetas),
    codigos: listaDeTextos(o.codigos),
    casos: numeroONulo(o.casos),
    ...(o.variables !== undefined ? { variables: listaDeTextos(o.variables) } : {}),
    ...(o.filtro !== undefined ? { filtro: filtroDeAviso(o.filtro) } : {}),
    ...(o.base !== undefined ? { base: numeroONulo(o.base) } : {}),
    ...(o.umbral !== undefined ? { umbral: numeroONulo(o.umbral) } : {}),
    ...(o.campo !== undefined ? { campo: textoONulo(o.campo) } : {}),
    ...(o.base_datos !== undefined ? { base_datos: textoONulo(o.base_datos) } : {}),
    ...(o.rotulo_base !== undefined ? { rotulo_base: textoONulo(o.rotulo_base) } : {}),
    ...(o.base_total !== undefined ? { base_total: numeroONulo(o.base_total) } : {}),
    ...(o.base_grupos !== undefined ? { base_grupos: numeroONulo(o.base_grupos) } : {}),
    ...(o.sin_respuesta !== undefined ? { sin_respuesta: numeroONulo(o.sin_respuesta) } : {}),
    ...(o.base_analitica !== undefined ? { base_analitica: numeroONulo(o.base_analitica) } : {}),
    ...(o.base_cruces !== undefined ? { base_cruces: numeroONulo(o.base_cruces) } : {}),
  };
}

/** Filtro que un aviso dice haber quitado (`sin_su_propio_filtro`), o `null` si no trae uno legible. */
function filtroDeAviso(x: unknown): Filtro | null {
  const o = esObjeto(desenvolver(x)) ? (desenvolver(x) as Crudo) : null;
  const variable = o ? textoONulo(o.variable) : null;
  const codigo = o ? textoONulo(o.codigo) : null;
  return variable && codigo ? { variable, codigo } : null;
}

function normCelda(x: unknown, avisos: Aviso[]): Celda {
  const o = objeto(x, "celda", forma);
  const crudo = textoONulo(o.estado);
  const conocido = deCatalogo(ESTADOS_CELDA, crudo);
  const estado: EstadoCelda = conocido ?? "error";
  if (conocido === null) {
    avisos.push({
      codigo: "estado_desconocido",
      mensaje: `Una celda trae el estado "${crudo ?? ""}", que esta versión de la app no conoce: su cifra no se muestra.`,
      etiquetas: [textoODefecto(o.etiqueta)],
      codigos: [],
      casos: null,
    });
  }
  // Fail-closed, como `.tablero_celdas`: solo una celda publicable lleva valor;
  // una suprimida (o desconocida) no lleva n ni denominador.
  const conCasos = estado === "publicable" || estado === "base_insuficiente";
  const publicable = estado === "publicable";
  return {
    codigo: textoONulo(o.codigo),
    etiqueta: textoODefecto(o.etiqueta),
    segmento_codigo: textoONulo(o.segmento_codigo),
    segmento_etiqueta: textoONulo(o.segmento_etiqueta),
    valor: publicable ? numeroONulo(o.valor) : null,
    n: conCasos ? numeroONulo(o.n) : null,
    denominador: conCasos ? numeroONulo(o.denominador) : null,
    estado,
    estado_crudo: conocido === null ? crudo ?? "" : null,
    // El total del estudio es publicable por sí mismo: R lo manda aunque la celda filtrada no se publique (S2).
    valor_total: numeroONulo(o.valor_total),
    diferencia: publicable ? numeroONulo(o.diferencia) : null,
    ...(o.codigos !== undefined ? { codigos: listaDeTextos(o.codigos) } : {}),
  };
}

/** Filtros de una respuesta de R, sin las reglas del documento. */
function corteLeido(x: unknown): Filtro[] {
  const crudos = esObjeto(x) && "variable" in x ? [x] : lista(x, "corte", forma);
  return crudos.flatMap((f) => {
    const o = objeto(f, "corte", forma);
    const variable = textoONulo(o.variable);
    const codigo = textoONulo(o.codigo);
    if (variable === null || codigo === null) return [];
    // Un filtro con varias opciones llega como un par con `codigos`; aquí queda un par por opción (`modelo/filtroConVarias.ts`).
    const varias = Array.isArray(o.codigos) ? o.codigos.flatMap((c) => (typeof c === "string" && c !== "" ? [c] : [])) : [];
    return varias.length > 1 ? varias.map((c) => ({ variable, codigo: c })) : [{ variable, codigo }];
  });
}

/**
 * Resultado de una consulta tal como lo escribe `.tablero_resolver_consulta`.
 * `null` o `{}` (el NULL de R de un bloque sin consulta) da `null`.
 */
export function normalizarResultado(x: unknown): Resultado | null {
  if (esNulo(x)) return null;
  const o = objeto(x, "resultado", forma);
  // E4: la Ficha técnica llega con medida y escala "ficha" y su objeto `ficha`.
  const esFicha = desenvolver(o.medida) === "ficha";
  const medida: MedidaDeResultado | null = esFicha ? "ficha" : deCatalogo(MEDIDAS, o.medida);
  if (medida === null) return forma(`El resultado trae la medida '${textoODefecto(desenvolver(o.medida))}', que esta versión no conoce.`, "medida");
  const escala: EscalaDeResultado | null = esFicha ? "ficha" : deCatalogo(ESCALAS, o.escala);
  if (escala === null) return forma(`El resultado trae la escala '${textoODefecto(desenvolver(o.escala))}', que esta versión no conoce.`, "escala");
  const avisos = lista(o.avisos, "avisos", forma).map(normAviso);
  const celdas = lista(o.celdas, "celdas", forma).map((c) => normCelda(c, avisos));
  const partes = lista(o.partes, "partes", forma).flatMap((p): ParteDeResultado[] => {
    const po = objeto(p, "parte", forma);
    const resultado = normalizarResultado(po.resultado);
    if (resultado === null) return [];
    const base = textoONulo(po.base_datos);
    const rotulo = textoONulo(po.rotulo_base);
    const variable = textoONulo(po.variable);
    const etiqueta = textoONulo(po.etiqueta)?.trim() || null;
    const etiquetaOpcion = textoONulo(po.etiqueta_opcion)?.trim() || null;
    return [
      {
        clave: textoODefecto(po.clave),
        resultado,
        ...(etiqueta !== null ? { etiqueta } : {}),
        ...(etiquetaOpcion !== null ? { etiqueta_opcion: etiquetaOpcion } : {}),
        ...(base !== null ? { base_datos: base } : {}),
        ...(rotulo !== null ? { rotulo_base: rotulo } : {}),
        ...(variable !== null ? { variable } : {}),
      },
    ];
  });
  const comparadas = lista(o.comparar_bases, "comparar_bases", forma).flatMap((c): BaseComparada[] => {
    const co = objeto(c, "comparar_bases", forma);
    const base = textoONulo(co.base_datos);
    const variable = textoONulo(co.variable);
    const variables = listaDeTextos(co.variables);
    return base === null || variable === null ? [] : [{ base_datos: base, variable, ...(variables.length ? { variables } : {}) }];
  });
  return {
    medida,
    variables: listaDeTextos(o.variables),
    cruce: textoONulo(o.cruce),
    corte: corteLeido(o.corte),
    ponderado: logico(o.ponderado),
    escala,
    orden_filas: textoODefecto(o.orden_filas, "cuestionario"),
    proporciones_suman_uno: logicoONulo(o.proporciones_suman_uno),
    base: numeroONulo(o.base),
    avisos,
    celdas,
    partes,
    // E3: aditivos; un resultado de E2 no los trae y se leen vacíos.
    // La agrupación residual se dibuja "Otras respuestas" aunque el tablero guarde "Otros" (`otrasRespuestas.ts`).
    grupos: lista(o.grupos, "grupos", forma).map((c) => conRotuloDeOtrasRespuestas(normCelda(c, avisos))),
    total: esNulo(o.total) ? null : normalizarResultado(o.total),
    codigos: listaDeTextos(o.codigos),
    ...(comparadas.length ? { comparar_bases: comparadas } : {}),
    ...(esFicha ? { ficha: normFicha(o.ficha) } : {}),
    ...(esNulo(o.territorio) ? {} : { territorio: normTerritorioDelResultado(o.territorio) }),
    ...(esNulo(o.sin_respuesta_en_cruce) ? {} : { sin_respuesta_en_cruce: normSinRespuestaEnCruce(o.sin_respuesta_en_cruce) }),
    ...(esNulo(o.brecha) ? {} : { brecha: normBrechaDelResultado(o.brecha) }),
    ...(esNulo(o.salto) ? {} : { salto: normSaltoDelResultado(o.salto, avisos) }),
    ...(esNulo(o.panorama) ? {} : { panorama: normPanoramaDelResultado(o.panorama) }),
    ...(esNulo(o.extremos) ? {} : { extremos: normExtremosDelResultado(o.extremos) }),
    ...(esNulo(o.lineas_nivel) ? {} : { lineas_nivel: normLineasNivelDelResultado(o.lineas_nivel) }),
    ...(esNulo(o.cobertura) ? {} : { cobertura: normCoberturaDelResultado(o.cobertura) }),
    ...(esNulo(o.orden) ? {} : { orden: normOrdenDelResultado(o.orden) }),
  };
}

/** `orden` de un resultado (`.tablero_medida_orden`): una opción sin código no se lee; un puesto o un promedio raro, `null`. */
function normOrdenDelResultado(x: unknown): OrdenDelResultado {
  const o = objeto(x, "orden", forma);
  const opciones = lista(o.opciones, "orden.opciones", forma).flatMap((px, i): OpcionDeOrden[] => {
    const po = objeto(px, "orden.opciones", forma);
    const codigo = textoONulo(po.codigo);
    if (codigo === null) return [];
    const puesto = numeroONulo(po.puesto);
    const gana = numeroONulo(po.gana);
    return [{
      codigo, etiqueta: textoODefecto(po.etiqueta, codigo), puesto: puesto !== null && puesto >= 1 ? Math.round(puesto) : i + 1,
      promedio: numeroONulo(po.promedio), mediana: numeroONulo(po.mediana), q1: numeroONulo(po.q1), q3: numeroONulo(po.q3),
      gana: gana === null ? null : Math.round(gana),
    }];
  });
  // Un par sin sus dos opciones no se lee; un estado desconocido queda en `error`, sin cifra.
  const pares = lista(o.pares, "orden.pares", forma).flatMap((px): ParDeOrden[] => {
    const po = objeto(px, "orden.pares", forma);
    const fila = textoONulo(po.fila);
    const columna = textoONulo(po.columna);
    if (fila === null || columna === null) return [];
    const estado: EstadoCelda = deCatalogo(ESTADOS_CELDA, po.estado) ?? "error";
    return [{ fila, columna, estado, valor: estado === "publicable" ? numeroONulo(po.valor) : null }];
  });
  const lugares = numeroONulo(o.lugares);
  return { lugares: lugares !== null && lugares >= 1 ? Math.round(lugares) : opciones.length, completo: logico(o.completo), opciones, pares };
}

/** Estados de un punto de la línea por nivel (`.tablero_lineas_nivel_serie`); solo los dos primeros llevan valor. */
const ESTADOS_DE_PUNTO_DE_NIVEL = ["publicable", "grupo_chico", "base_pequena_grupo", "sin_casos", ...ESTADOS_CELDA] as const;
const CON_VALOR_DE_NIVEL: readonly EstadoDePuntoDeNivel[] = ["publicable", "grupo_chico"];

/** `lineas_nivel` de un resultado. Fail-closed: un estado desconocido queda en `error`, sin cifra; un punto de un nivel que no está no se lee. */
function normLineasNivelDelResultado(x: unknown): LineasNivelDelResultado {
  const o = objeto(x, "lineas_nivel", forma);
  const niveles = lista(o.niveles, "lineas_nivel.niveles", forma).flatMap((n) => {
    const no = objeto(n, "lineas_nivel.niveles", forma);
    const codigo = textoONulo(no.codigo);
    return codigo === null ? [] : [{ codigo, etiqueta: textoODefecto(no.etiqueta, codigo), base: enteroNoNegativo(no.base) }];
  });
  const codigos = new Set(niveles.map((n) => n.codigo));
  const series = lista(o.series, "lineas_nivel.series", forma).flatMap((sx): SerieDeNivel[] => {
    const so = objeto(sx, "lineas_nivel.series", forma);
    const codigo = textoONulo(so.codigo);
    if (codigo === null) return [];
    const estado: EstadoDePuntoDeNivel = deCatalogo(ESTADOS_DE_PUNTO_DE_NIVEL, so.estado) ?? "error";
    const puntos = lista(so.puntos, "lineas_nivel.series.puntos", forma).flatMap((px): PuntoDeNivel[] => {
      const po = objeto(px, "lineas_nivel.series.puntos", forma);
      const nivel = textoONulo(po.nivel);
      if (nivel === null || !codigos.has(nivel)) return [];
      const e: EstadoDePuntoDeNivel = deCatalogo(ESTADOS_DE_PUNTO_DE_NIVEL, po.estado) ?? "error";
      return [{ nivel, valor: CON_VALOR_DE_NIVEL.includes(e) ? numeroONulo(po.valor) : null, estado: e }];
    });
    return [{ codigo, etiqueta: textoODefecto(so.etiqueta, codigo), tipo: deCatalogo(TIPOS_DE_INDICADOR, so.tipo) ?? "opcion", total: estado === "error" ? null : numeroONulo(so.total), estado, puntos }];
  });
  return { niveles, series };
}

const ESTADOS_DE_PUBLICO = ["publicable", "suprimida", "sin_padron", "sobre_padron"] as const;

/** `cobertura` de un resultado. Las cifras se leen: un público suprimido no conserva casos ni tasa y solo uno publicable lleva tasa. */
function normCoberturaDelResultado(x: unknown): CoberturaDelResultado {
  const o = objeto(x, "cobertura", forma);
  const publicos = lista(o.publicos, "cobertura.publicos", forma).map((px): PublicoDeCobertura => {
    const po = objeto(px, "cobertura.publicos", forma);
    const estado: EstadoDePublico = deCatalogo(ESTADOS_DE_PUBLICO, po.estado) ?? "error";
    const oculto = estado === "suprimida" || estado === "error";
    return {
      clave: textoODefecto(po.clave),
      rotulo_base: textoODefecto(po.rotulo_base, textoODefecto(po.clave)),
      casos: oculto ? null : enteroNoNegativo(po.casos),
      padron: estado === "error" ? null : enteroNoNegativo(po.padron),
      padron_origen: textoODefecto(po.padron_origen),
      tasa: estado === "publicable" ? numeroONulo(po.tasa) : null,
      meta: estado === "error" ? null : numeroONulo(po.meta),
      meta_origen: textoODefecto(po.meta_origen),
      estado,
      motivo: textoODefecto(po.motivo),
    };
  });
  return { con_tasa: publicos.some((p) => p.tasa !== null), con_meta: publicos.some((p) => p.meta !== null), publicos };
}

const TIPOS_DE_INDICADOR = ["opcion", "agrupacion"] as const;
const ESTADOS_DE_PUNTO = [...ESTADOS_CELDA, "grupo_chico", "base_pequena_grupo", "sin_indicador"] as const;
/** Estados de un punto del indicador que llevan valor (`.tablero_indicador_puntos`). */
const CON_VALOR_DE_INDICADOR: readonly PuntoDeIndicador["estado"][] = ["publicable", "grupo_chico"];

function normIndicadorDelResultado(x: unknown): IndicadorDelResultado | null {
  if (esNulo(x)) return null;
  const o = objeto(x, "indicador", forma);
  const codigo = textoONulo(o.codigo);
  return codigo === null ? null : { codigo, etiqueta: textoODefecto(o.etiqueta, codigo), tipo: deCatalogo(TIPOS_DE_INDICADOR, o.tipo) ?? "agrupacion" };
}

/** Un punto del indicador. Fail-closed: un estado desconocido queda en `error`, y solo un punto publicable lleva valor. */
function normPuntoDeIndicador(x: unknown): PuntoDeIndicador {
  const o = objeto(x, "puntos", forma);
  const estado = deCatalogo(ESTADOS_DE_PUNTO, o.estado) ?? "error";
  const base = numeroONulo(o.base);
  return {
    clave: textoODefecto(o.clave),
    etiqueta: textoODefecto(o.etiqueta, textoODefecto(o.clave)),
    valor: CON_VALOR_DE_INDICADOR.includes(estado) ? numeroONulo(o.valor) : null,
    estado,
    base: base !== null && base >= 0 ? base : null,
  };
}

const enteroNoNegativo = (x: unknown): number | null => {
  const v = numeroONulo(x);
  return v !== null && Number.isInteger(v) && v >= 0 ? v : null;
};

/** `panorama` de un resultado (`dashboard_tablero_panorama.R`). La mediana y el conteo se leen, no se calculan. */
function normPanoramaDelResultado(x: unknown): PanoramaDelResultado {
  const o = objeto(x, "panorama", forma);
  const puntos = lista(o.puntos, "panorama.puntos", forma).map(normPuntoDeIndicador);
  return {
    indicador: normIndicadorDelResultado(o.indicador),
    referencia: numeroONulo(o.referencia) ?? PANORAMA_REFERENCIA,
    mediana: numeroONulo(o.mediana),
    bajo: enteroNoNegativo(o.bajo),
    preguntas: enteroNoNegativo(o.preguntas) ?? 0,
    puntos,
    ...(esNulo(o.publicos) ? {} : { publicos: lista(o.publicos, "panorama.publicos", forma).flatMap(normPublicoDelPanorama) }),
  };
}

/** Un público del panorama de varios públicos (`.tablero_comparar_panorama`): sus cifras se leen, no se calculan. */
function normPublicoDelPanorama(x: unknown): PublicoDelPanorama[] {
  const o = objeto(x, "panorama.publicos", forma);
  const base = textoONulo(o.base_datos);
  if (base === null) return [];
  return [
    {
      base_datos: base,
      rotulo_base: textoODefecto(o.rotulo_base, base),
      mediana: numeroONulo(o.mediana),
      bajo: enteroNoNegativo(o.bajo),
      preguntas: enteroNoNegativo(o.preguntas) ?? 0,
      puntos: lista(o.puntos, "panorama.publicos.puntos", forma).map(normPuntoDeIndicador),
    },
  ];
}

/** `extremos` de un resultado (`dashboard_tablero_fortalezas.R`). Una clave que no es de un punto con valor no se lee. */
function normExtremosDelResultado(x: unknown): ExtremosDelResultado {
  const o = objeto(x, "extremos", forma);
  const puntos = lista(o.puntos, "extremos.puntos", forma).map(normPuntoDeIndicador);
  const conValor = new Set(puntos.filter((p) => p.valor !== null).map((p) => p.clave));
  const altas = listaDeTextos(o.altas).filter((k) => conValor.has(k));
  const bajas = listaDeTextos(o.bajas).filter((k) => conValor.has(k) && !altas.includes(k));
  return {
    indicador: normIndicadorDelResultado(o.indicador),
    n: enteroNoNegativo(o.n) ?? EXTREMOS_N.defecto,
    altas,
    bajas,
    intermedias: enteroNoNegativo(o.intermedias) ?? 0,
    puntos,
  };
}

const CALCULOS_DE_BRECHA = ["primero_menos_segundo", "mayor_menos_menor"] as const satisfies readonly CalculoDeBrecha[];
const ESTADOS_DE_BRECHA = ["publicable", "grupo_chico", "base_pequena_grupo", "suprimida", "base_insuficiente", "sin_casos"] as const satisfies readonly EstadoDeBrecha[];
/** Estados de una fila de la brecha que llevan diferencia (`.tablero_brecha_filas`). */
const CON_DIFERENCIA: readonly EstadoDeBrecha[] = ["publicable", "grupo_chico"];
const TIPOS_DE_FILA_DE_BRECHA = ["opcion", "agrupacion"] as const;

/**
 * Una fila de la brecha. Fail-closed, como una celda: un estado que esta versión no conoce queda en `error`, sin
 * ninguna cifra (tampoco el total); solo una fila publicable o de grupo chico conserva su diferencia. En las demás, cada
 * porcentaje es el de la celda de su grupo (R escribe nulo donde la celda no se publica). Las cifras no se redondean ni
 * se recalculan.
 */
function normFilaDeBrecha(x: unknown): FilaDeBrecha {
  const o = objeto(x, "brecha.filas", forma);
  const estado: EstadoDeBrecha = deCatalogo(ESTADOS_DE_BRECHA, o.estado) ?? "error";
  const publicable = CON_DIFERENCIA.includes(estado);
  // `porcentajes` llega como lista; con un solo grupo R podría escribirlo suelto.
  const crudos = Array.isArray(o.porcentajes) ? o.porcentajes : esNulo(o.porcentajes) ? [] : [o.porcentajes];
  return {
    codigo: textoONulo(o.codigo),
    etiqueta: textoODefecto(o.etiqueta),
    tipo: deCatalogo(TIPOS_DE_FILA_DE_BRECHA, o.tipo) ?? "opcion",
    porcentajes: crudos.map((v) => (estado === "error" ? null : numeroONulo(v))),
    puntos: publicable ? numeroONulo(o.puntos) : null,
    total: estado === "error" ? null : numeroONulo(o.total),
    estado,
  };
}

function normOrdenDeBrecha(x: unknown): OrdenDeBrecha {
  const o = objeto(x, "brecha.orden", forma);
  return {
    tipo: deCatalogo(TIPOS_DE_FILA_DE_BRECHA, o.tipo) ?? "opcion",
    codigo: textoONulo(o.codigo),
    etiqueta: textoODefecto(o.etiqueta),
    claves: listaDeTextos(o.claves),
  };
}

/** `brecha` de un resultado (`dashboard_tablero_brecha.R`): de un cruce o de cada parte, o solo `orden` arriba de las partes. */
function normBrechaDelResultado(x: unknown): BrechaDelResultado {
  const o = objeto(x, "brecha", forma);
  const grupos = lista(o.grupos, "brecha.grupos", forma).flatMap((g) => {
    const go = objeto(g, "brecha.grupos", forma);
    const codigo = textoONulo(go.codigo);
    return codigo === null ? [] : [{ codigo, etiqueta: textoODefecto(go.etiqueta, codigo) }];
  });
  return {
    grupos,
    calculo: deCatalogo(CALCULOS_DE_BRECHA, o.calculo),
    sentido: textoODefecto(o.sentido),
    filas: lista(o.filas, "brecha.filas", forma).map(normFilaDeBrecha),
    orden: lista(o.orden, "brecha.orden", forma).map(normOrdenDeBrecha),
  };
}

/** `salto` de un resultado (`dashboard_tablero_salto.R`): las celdas que habilitan, con su texto, y los casos fuera del salto. */
function normSaltoDelResultado(x: unknown, avisos: Aviso[]): SaltoDelResultado {
  const o = objeto(x, "salto", forma);
  const habilitan = lista(o.habilitan, "salto.habilitan", forma).map((c): CeldaQueHabilita => {
    const co = objeto(c, "salto.habilitan", forma);
    return { ...normCelda(c, avisos), texto: textoODefecto(co.texto), texto_base: textoODefecto(co.texto_base) };
  });
  const fuera = numeroONulo(o.fuera_del_salto);
  return {
    variable: textoODefecto(o.variable),
    subpregunta: textoODefecto(o.subpregunta),
    codigos: listaDeTextos(o.codigos),
    etiquetas: listaDeTextos(o.etiquetas),
    habilitan,
    fuera_del_salto: fuera !== null && fuera >= 0 ? fuera : null,
  };
}

const ESTADOS_SIN_RESPUESTA = ["publicable", "suprimida", "no_se_cuenta"] as const;

/**
 * `sin_respuesta_en_cruce` de un cruce (F3). Fail-closed: un estado que esta versión no conoce se lee como
 * `no_se_cuenta`, y solo un número publicable conserva sus casos.
 */
function normSinRespuestaEnCruce(x: unknown): SinRespuestaEnCruce {
  const o = objeto(x, "sin_respuesta_en_cruce", forma);
  const estado: EstadoDeSinRespuesta = deCatalogo(ESTADOS_SIN_RESPUESTA, o.estado) ?? "no_se_cuenta";
  const casos = numeroONulo(o.casos);
  return {
    variable: textoODefecto(o.variable),
    casos: estado === "publicable" && casos !== null && casos >= 0 ? casos : null,
    estado,
    motivo: estado === "publicable" ? null : textoONulo(o.motivo),
  };
}

/** `territorio` del resultado de un mapa (contrato E6, 12.3). Un área sin código o sin ubigeo no se dibuja. */
function normTerritorioDelResultado(x: unknown): TerritorioDelResultado {
  const o = objeto(x, "territorio", forma);
  const nivel = deCatalogo(NIVELES_TERRITORIO, o.nivel) ?? forma("El mapa no dice su nivel.", "territorio.nivel");
  const c = esNulo(o.cifra) ? null : objeto(o.cifra, "cifra", forma);
  const tipo = c ? textoONulo(c.tipo) : null;
  const codigo = c ? textoONulo(c.codigo) : null;
  const cifra: CifraDelMapa =
    tipo === "cobertura" ? { tipo: "cobertura" } : tipo === "promedio" ? { tipo: "promedio", codigo: "promedio" } : tipo === "codigo" && codigo ? { tipo: "codigo", codigo } : null;
  const areas = lista(o.areas, "areas", forma).flatMap((a): AreaDelResultado[] => {
    const ao = objeto(a, "area", forma);
    const cod = textoONulo(ao.codigo);
    const ubigeo = textoONulo(ao.ubigeo);
    if (!cod || !ubigeo) return [];
    const crudo = textoONulo(ao.estado);
    const estado: EstadoDelArea = crudo === null ? null : crudo === "sin_casos" || crudo === "excluida" ? crudo : (deCatalogo(ESTADOS_CELDA, crudo) ?? "error");
    const centro = Array.isArray(ao.centro) ? ao.centro.filter((n): n is number => typeof n === "number" && Number.isFinite(n)) : [];
    return [
      {
        codigo: cod,
        etiqueta: textoONulo(ao.etiqueta),
        ubigeo,
        valor: estado === "publicable" ? numeroONulo(ao.valor) : null,
        n: numeroONulo(ao.n),
        base: numeroONulo(ao.base),
        estado,
        base_pequena: logico(ao.base_pequena),
        centro: centro.length === 2 ? [centro[0], centro[1]] : null,
        // Claves del motor desde la enmienda P20: opcionales, un resultado anterior se sigue leyendo sin ellas.
        ...(esNulo(ao.opciones) ? {} : { opciones: opcionesDelArea(ao.opciones) }),
        ...(ao.orden === undefined ? {} : { orden: numeroONulo(ao.orden) }),
      },
    ];
  });
  const sin_area = lista(o.sin_area, "sin_area", forma).flatMap((a) => {
    const ao = objeto(a, "sin_area", forma);
    const cod = textoONulo(ao.codigo);
    return cod ? [{ codigo: cod, etiqueta: textoONulo(ao.etiqueta), ubigeo: textoONulo(ao.ubigeo), motivo: textoODefecto(ao.motivo, "otro") }] : [];
  });
  return {
    variable: textoODefecto(o.variable),
    nivel,
    cifra,
    areas,
    sin_area,
    ...(o.umbral === undefined ? {} : { umbral: numeroONulo(o.umbral) }),
    ...(esNulo(o.cuentas) ? {} : { cuentas: cuentasDelTerritorio(o.cuentas) }),
    ...zonasDelResultado(o.zonas),
  };
}

/** Cifras de las zonas de un mapa (`zonas.ts`); sin ellas, nada. */
function zonasDelResultado(x: unknown): { zonas?: ZonasDelResultado } {
  const zonas = esNulo(x) ? null : normZonasDelResultado(x, normAviso);
  return zonas ? { zonas } : {};
}

/** Opciones que reúne un área: una sin código no se lista. */
function opcionesDelArea(x: unknown): { codigo: string; etiqueta: string | null }[] {
  return lista(x, "opciones", forma).flatMap((e) => {
    const eo = objeto(e, "opciones", forma);
    const codigo = textoONulo(eo.codigo);
    return codigo ? [{ codigo, etiqueta: textoONulo(eo.etiqueta) }] : [];
  });
}

/** Cuentas del territorio; una cuenta que no llega como número queda en cero. */
function cuentasDelTerritorio(x: unknown): CuentasDelTerritorio {
  const c = objeto(x, "cuentas", forma);
  return {
    opciones: numero(c.opciones),
    opciones_en_mapa: numero(c.opciones_en_mapa),
    opciones_fuera: numero(c.opciones_fuera),
    areas_territorio: numero(c.areas_territorio),
    areas_dibujadas: numero(c.areas_dibujadas),
    areas_con_casos: numero(c.areas_con_casos),
    areas_con_cifra: numero(c.areas_con_cifra),
    areas_base_pequena: numero(c.areas_base_pequena),
    ...(c.areas_excluidas !== undefined ? { areas_excluidas: numero(c.areas_excluidas) } : {}),
    ...(c.umbral_base_pequena !== undefined ? { umbral_base_pequena: numeroONulo(c.umbral_base_pequena) } : {}),
    ...(c.casos_total !== undefined ? { casos_total: numeroONulo(c.casos_total) } : {}),
    ...(c.casos_en_mapa !== undefined ? { casos_en_mapa: numeroONulo(c.casos_en_mapa) } : {}),
    ...(c.casos_fuera !== undefined ? { casos_fuera: numeroONulo(c.casos_fuera) } : {}),
    ...(c.casos_fuera_por_motivo !== undefined ? { casos_fuera_por_motivo: casosFueraDelMapa(c.casos_fuera_por_motivo) } : {}),
  };
}

/**
 * Los casos fuera del mapa por causa. Un estado que no es `publicable` se lee como suprimido, y un suprimido no lleva
 * número aunque llegue; una causa desconocida queda como `otro`. Lo que no es un objeto no es una causa.
 */
function casosFueraDelMapa(x: unknown): CasosFueraDelMapa[] {
  const crudos: unknown[] = Array.isArray(x) ? x : esObjeto(x) ? [x] : [];
  return crudos.flatMap((m): CasosFueraDelMapa[] => {
    if (!esObjeto(m)) return [];
    const motivo = textoONulo(m.motivo);
    const publicable = textoONulo(m.estado) === "publicable";
    const casos = publicable ? numeroONulo(m.casos) : null;
    return [{ motivo: (MOTIVOS_FUERA_DEL_MAPA as readonly string[]).includes(motivo ?? "") ? (motivo as CasosFueraDelMapa["motivo"]) : "otro", casos, estado: publicable && casos !== null ? "publicable" : "suprimida" }];
  });
}

const ESTADOS_PONDERACION = ["aplicada", "no_aplicada", "sin_config"] as const;

/** `margen_diseno` de la ficha (contrato 17.2): `[{componente, valor}]`; un componente sin valor numérico no entra. */
function margenesDeDiseno(x: unknown): MargenDeDiseno[] | null {
  if (esNulo(x)) return null;
  // Un solo componente puede llegar como objeto suelto; lo que no es objeto no es un margen.
  const crudos: unknown[] = Array.isArray(x) ? x : [x];
  const xs = crudos.flatMap((m): MargenDeDiseno[] => {
    if (!esObjeto(m)) return [];
    const valor = numeroONulo(m.valor);
    return valor === null ? [] : [{ componente: textoONulo(m.componente), valor, ...(m.media === true ? { media: true as const } : {}) }];
  });
  return xs.length ? xs : null;
}

/** Objeto `ficha` del resultado de la Ficha técnica (contrato E4, 10.1). Lo ausente se lee `null`. */
function normFicha(x: unknown): FichaDelEstudio {
  const o = objeto(x, "ficha", forma);
  const pond = esNulo(o.ponderacion) ? {} : objeto(o.ponderacion, "ponderacion", forma);
  const campo = esNulo(o.campo) ? null : objeto(o.campo, "campo", forma);
  const universo = esNulo(o.universo) ? null : objeto(o.universo, "universo", forma);
  const minimo = esNulo(o.minimo_casos) ? null : objeto(o.minimo_casos, "minimo_casos", forma);
  return {
    casos: numeroONulo(o.casos),
    base: textoODefecto(o.base),
    ponderado: logico(o.ponderado),
    ponderacion: {
      estado: deCatalogo(ESTADOS_PONDERACION, pond.estado),
      modo: textoONulo(pond.modo),
      columna: textoONulo(pond.columna),
      n_efectivo: numeroONulo(pond.n_efectivo),
      deff: numeroONulo(pond.deff),
    },
    tipo: textoONulo(o.tipo),
    campo: campo ? { inicio: textoONulo(campo.inicio), fin: textoONulo(campo.fin) } : null,
    universo: universo ? { nivel: textoONulo(universo.nivel), etiqueta: textoONulo(universo.etiqueta), poblacion: numeroONulo(universo.poblacion) } : null,
    minimo_casos: {
      suprimir: numeroONulo(minimo?.suprimir) ?? MINIMO_DEFECTO.suprimir,
      insuficiente: numeroONulo(minimo?.insuficiente) ?? MINIMO_DEFECTO.insuficiente,
    },
    n_programado: numeroONulo(o.n_programado),
    margen_diseno: margenesDeDiseno(o.margen_diseno),
    margen_logrado: numeroONulo(o.margen_logrado),
    confianza: numeroONulo(o.confianza),
    faltan: listaDeTextos(o.faltan),
    deducidos: listaDeTextos(o.deducidos),
    ...(o.base_datos !== undefined ? { base_datos: textoONulo(o.base_datos) } : {}),
    ...(o.rotulo_base !== undefined ? { rotulo_base: textoONulo(o.rotulo_base) } : {}),
    ...(esNulo(o.bases) ? {} : { bases: lista(o.bases, "bases", forma).map(normFicha) }),
  };
}

function resultadosPorId(x: unknown): ResultadosPorBloque {
  const o = objeto(x, "resultados", forma);
  const out: ResultadosPorBloque = {};
  for (const [k, v] of Object.entries(o)) out[k] = normalizarResultado(v);
  return out;
}

/** Respuesta de `POST /api/dashboard/tablero/resolver`. */
export function normalizarRespuestaResolver(x: unknown): RespuestaResolver {
  const o = objeto(x, "respuesta", forma);
  const consultas: Record<string, Resultado> = {};
  for (const [k, v] of Object.entries(objeto(o.consultas, "consultas", forma))) {
    const r = normalizarResultado(v);
    if (r === null) return forma(`La consulta '${k}' volvió sin resultado.`, "consultas");
    consultas[k] = r;
  }
  const salida: RespuestaResolver = { revision: numero(o.revision), resultados: resultadosPorId(o.resultados), consultas };
  // `ficha` (contrato E4, 10.1) trae solo el objeto: se arma el resultado de la Ficha técnica que pinta el bloque.
  if (o.ficha !== undefined && !esNulo(o.ficha)) {
    const f = objeto(o.ficha, "ficha", forma);
    salida.ficha = normalizarResultado({
      medida: "ficha", variables: [], cruce: null, corte: [], ponderado: f.ponderado ?? false, escala: "ficha",
      orden_filas: "consulta", proporciones_suman_uno: null, base: f.casos ?? null, avisos: [], celdas: [], ficha: f,
    });
  }
  // Con `errores_por_bloque` (15.4): la causa de cada bloque que no se pudo calcular.
  if (!esNulo(o.errores)) {
    const errores: Record<string, ErrorDeBloque> = {};
    for (const [k, v] of Object.entries(objeto(o.errores, "errores", forma))) {
      const eo = objeto(v, "error", forma);
      errores[k] = {
        codigo: textoODefecto(eo.codigo, "E_INTERNAL"),
        mensaje: textoODefecto(eo.mensaje),
        status: numeroONulo(eo.status),
        details: esObjeto(eo.details) ? eo.details : {},
      };
    }
    salida.errores = errores;
  }
  return salida;
}

// --- Fuente ---------------------------------------------------------------------------

function normCategoria(x: unknown): CategoriaDeCorte {
  const o = objeto(x, "categoria", forma);
  return {
    codigo: textoODefecto(o.codigo),
    etiqueta: textoONulo(o.etiqueta),
    n: numero(o.n),
    menos_del_minimo: logico(o.menos_del_minimo),
  };
}

/**
 * Respuesta de `GET /api/dashboard/tablero/fuente`. Una variable con un tipo que
 * esta versión no conoce no se ofrece y queda nombrada en un aviso.
 */
export function normalizarFuente(x: unknown): FuenteDelTablero {
  const o = objeto(x, "fuente", forma);
  const { variables, avisos } = variablesDeFuente(o);
  const casos = objeto(o.casos, "casos", forma);
  const porBase: Record<string, FuenteDeBase> = {};
  for (const [base, crudo] of Object.entries(objeto(o.por_base, "por_base", forma))) {
    const bo = objeto(crudo, "por_base", forma);
    const propias = variablesDeFuente(bo);
    const c = objeto(bo.casos, "casos", forma);
    porBase[base] = {
      ...rotuloDeBaseDelMotor(bo, base),
      // Un motor que no dice si la base se pudo preparar la da por preparada: sus variables lo prueban.
      preparada: logico(bo.preparada, true),
      configurada: logico(bo.configurada, true),
      motivo: textoONulo(bo.motivo),
      mensaje: textoONulo(bo.mensaje),
      casos: { cuentan: numero(c.cuentan), con_peso: numero(c.con_peso) },
      ponderado: logico(bo.ponderado),
      variables: propias.variables,
      avisos: propias.avisos,
    };
  }
  return {
    base: textoODefecto(o.base),
    bases: listaDeTextos(o.bases),
    casos: { cuentan: numero(casos.cuentan), con_peso: numero(casos.con_peso) },
    ponderado: logico(o.ponderado),
    variables,
    avisos,
    ...(o.base_predeterminada !== undefined ? { base_predeterminada: textoONulo(o.base_predeterminada) } : {}),
    ...(o.base_sin_fijar !== undefined ? { base_sin_fijar: logico(o.base_sin_fijar) } : {}),
    // Con `?filtro=`, el corte con que se contaron las categorías (contrato comparar-guardar-publicar, 6). Un par mal formado no se lee.
    ...(Array.isArray(o.filtro) ? { filtro: o.filtro.flatMap((f): Filtro[] => (esObjeto(f) && textoONulo(f.variable) && textoONulo(f.codigo) !== null ? [{ variable: textoONulo(f.variable) as string, codigo: textoONulo(f.codigo) as string }] : [])) } : {}),
    bases_estudio: lista(o.bases_estudio, "bases_estudio", forma).flatMap((b): BaseDelEstudio[] => {
      const bo = objeto(b, "bases_estudio", forma);
      const base = textoONulo(bo.base_datos);
      return base === null ? [] : [{ base_datos: base, ...rotuloDeBaseDelMotor(bo, base) }];
    }),
    por_base: porBase,
  };
}

const ORIGENES_DE_ROTULO = ["tablero", "graficos", "carga", "nombre"] as const satisfies readonly OrigenDelRotuloDeBase[];

function rotuloDeBaseDelMotor(o: Crudo, base: string): Omit<BaseDelEstudio, "base_datos"> {
  return {
    rotulo: textoODefecto(o.rotulo).trim() || base,
    rotulo_origen: deCatalogo(ORIGENES_DE_ROTULO, o.rotulo_origen),
    madre: textoONulo(o.madre),
    grano: deCatalogo(["persona", "instancia"] as const, o.grano),
  };
}

/** Variables y avisos de una fuente (la de arriba de `/fuente` o la de una base de `por_base`). */
function variablesDeFuente(o: Crudo): { variables: VariableDeFuente[]; avisos: Aviso[] } {
  const avisos = lista(o.avisos, "avisos", forma).map(normAviso);
  const ignoradas: string[] = [];
  const variables = lista(o.variables, "variables", forma).flatMap((v): VariableDeFuente[] => {
    const vo = objeto(v, "variable", forma);
    const nombre = textoONulo(vo.variable);
    if (nombre === null) return [];
    const tipo: TipoPregunta | null = deCatalogo(TIPOS_PREGUNTA, vo.tipo);
    if (tipo === null) {
      ignoradas.push(nombre);
      return [];
    }
    const ordinal = logicoONulo(vo.ordinal);
    const seccionDe = (crudo: unknown) => {
      const o = esObjeto(desenvolver(crudo)) ? (desenvolver(crudo) as Crudo) : null;
      const id = o ? textoONulo(o.id) : null;
      return o && id ? { id, etiqueta: textoODefecto(o.etiqueta, id) } : null;
    };
    // Nivel del mapa que reconocen sus opciones; sin nivel conocido la pregunta no se marca territorial.
    const territorialDe = (crudo: unknown) => {
      const o = esObjeto(desenvolver(crudo)) ? (desenvolver(crudo) as Crudo) : null;
      const nivel = o ? deCatalogo(NIVELES_TERRITORIO, o.nivel) : null;
      return o && nivel ? { nivel, coinciden: Math.max(0, Math.round(numero(o.coinciden))), opciones: Math.max(0, Math.round(numero(o.opciones))) } : null;
    };
    const opciones = lista(vo.opciones, "opciones", forma).flatMap((op) => {
      const oo = objeto(op, "opcion", forma);
      const codigo = textoONulo(oo.codigo);
      if (codigo === null) return [];
      return [
        {
          codigo,
          etiqueta: textoODefecto(oo.etiqueta, codigo),
          ...(oo.no_sustantiva !== undefined ? { no_sustantiva: logicoONulo(oo.no_sustantiva) } : {}),
        },
      ];
    });
    return [
      {
        variable: nombre,
        etiqueta: textoODefecto(vo.etiqueta, nombre),
        // Una de una opción con lista ordenada es una escala (fila 31 del plan), salvo unos tramos de edad o tiempo.
        tipo: tipo === "unica" && ordinal === true && !esListaDeTramos(opciones) ? "escala" : tipo,
        opciones,
        sirve_como_corte: logico(vo.sirve_como_corte),
        categorias: lista(vo.categorias, "categorias", forma).map(normCategoria),
        seccion: seccionDe(vo.seccion),
        seccion_raiz: seccionDe(vo.seccion_raiz),
        ...(vo.territorial !== undefined ? { territorial: territorialDe(vo.territorial) } : {}),
        lista: textoONulo(vo.lista),
        ordinal,
        contexto: textoONulo(vo.contexto),
        bateria: Math.max(1, Math.round(numero(vo.bateria, 1))),
        ...(vo.admite_promedio !== undefined ? { admite_promedio: logico(vo.admite_promedio) } : {}),
        ...(vo.escala_detectada !== undefined ? { escala_detectada: logicoONulo(vo.escala_detectada) } : {}),
        ...(vo.escala_confirmada !== undefined ? { escala_confirmada: logicoONulo(vo.escala_confirmada) } : {}),
      },
    ];
  });
  if (ignoradas.length) {
    avisos.push({
      codigo: "tipo_desconocido",
      mensaje: `${ignoradas.length === 1 ? "1 pregunta tiene" : `${ignoradas.length} preguntas tienen`} un tipo que esta versión de la app no conoce y no se ofrece en el tablero.`,
      etiquetas: ignoradas,
      codigos: [],
      casos: null,
    });
  }
  return { variables, avisos };
}

/** Respuesta de `GET /api/dashboard/tablero/equivalencias` (15.5): la misma pregunta en otras bases. */
export function normalizarEquivalencias(x: unknown): EquivalenciasDePregunta {
  const o = objeto(x, "equivalencias", forma);
  return {
    base_datos: textoODefecto(o.base_datos),
    variable: textoODefecto(o.variable),
    rotulo_base: textoODefecto(o.rotulo_base),
    sugerencias: lista(o.sugerencias, "sugerencias", forma).map((s) => {
      const so = objeto(s, "sugerencia", forma);
      return {
        fila: numeroONulo(so.fila),
        etiqueta: textoONulo(so.etiqueta),
        bases: lista(so.bases, "bases", forma).flatMap((b) => {
          const bo = objeto(b, "base", forma);
          const base = textoONulo(bo.base_datos);
          const variable = textoONulo(bo.variable);
          if (base === null || variable === null) return [];
          return [{ base_datos: base, variable, rotulo_base: textoODefecto(bo.rotulo_base).trim() || base, mismas_opciones: logico(bo.mismas_opciones), motivo: textoONulo(bo.motivo) }];
        }),
      };
    }),
  };
}

/** Respuesta de `GET /api/dashboard/tablero/publicados` (14.4): los paquetes armados en la sesión. */
export function normalizarPublicados(x: unknown): ListaDePublicados {
  const o = objeto(x, "publicados", forma);
  return {
    alcance: textoODefecto(o.alcance, "sesion"),
    publicados: lista(o.publicados, "publicados", forma).flatMap((p) => {
      const po = objeto(p, "publicado", forma);
      const fileId = textoONulo(po.file_id);
      if (fileId === null) return [];
      return [
        {
          file_id: fileId,
          archivo: textoODefecto(po.archivo),
          formato: formatoDelPaquete(po.formato),
          fecha: textoODefecto(po.fecha),
          peso_bytes: numeroONulo(po.peso_bytes),
          disponible: logico(po.disponible),
          paginas: numeroONulo(po.paginas),
          bloques: numeroONulo(po.bloques),
          combinaciones: numeroONulo(po.combinaciones),
          guardado_en: textoONulo(po.guardado_en),
          origen: po.origen === "carpeta" ? ("carpeta" as const) : ("sesion" as const),
          titulo: textoONulo(po.titulo),
          revision: numeroONulo(po.revision),
          desactualizado: logico(po.desactualizado),
        },
      ];
    }),
    avisos: lista(o.avisos, "avisos", forma).flatMap((a) => {
      const ao = objeto(a, "aviso", forma);
      const mensaje = textoODefecto(ao.mensaje).trim();
      return mensaje ? [{ codigo: textoODefecto(ao.codigo, "aviso"), mensaje, file_id: textoONulo(ao.file_id), archivo: textoONulo(ao.archivo) }] : [];
    }),
  };
}

function basesDelResumen(x: unknown): BasesDelPaquete | null {
  if (esNulo(x)) return null;
  const o = objeto(x, "bases", forma);
  return {
    usadas: listaDeTextos(o.usadas),
    sin_fijar: logico(o.sin_fijar),
    faltantes: listaDeTextos(o.faltantes),
    predeterminada: textoONulo(o.predeterminada),
  };
}

// --- Paquete --------------------------------------------------------------------------

/** El formato que dice el motor; sin él (motor anterior al HTML único) o con otro valor, el zip de siempre. */
function formatoDelPaquete(x: unknown): FormatoDelPaquete {
  return textoONulo(x) === "html" ? "html" : "zip";
}

/** Umbral del aviso del HTML si el motor no lo manda: 10 MB, el de R (contrato del HTML único, cambio de las 12:10). */
const UMBRAL_DEL_HTML_POR_DEFECTO = 10 * 1024 * 1024;

function nivelDelHtml(x: unknown): NivelDelHtml {
  return textoONulo(x) === "aviso" ? "aviso" : "normal";
}

function partesDelHtml(x: unknown): PartesDelHtml {
  const o = esObjeto(x) ? x : {};
  const bytes = (v: unknown) => Math.max(0, numero(v));
  return { visor: bytes(o.visor), cifras: bytes(o.cifras), imagenes: bytes(o.imagenes), mapas: bytes(o.mapas) };
}

/** `html` del resumen previo (3.2); `null` si el motor no lo manda o corta antes. */
function htmlDelResumen(x: unknown): HtmlDelPaquete | null {
  if (esNulo(x) || !esObjeto(x)) return null;
  return {
    disponible: logico(x.disponible),
    peso_estimado_bytes: Math.max(0, numero(x.peso_estimado_bytes)),
    partes: partesDelHtml(x.partes),
    imagenes: Math.max(0, numero(x.imagenes)),
    umbral_aviso_bytes: numero(x.umbral_aviso_bytes, UMBRAL_DEL_HTML_POR_DEFECTO),
    nivel: nivelDelHtml(x.nivel),
    imagenes_sin_archivo: Math.max(0, numero(x.imagenes_sin_archivo)),
  };
}

function pesoDelHtml(x: unknown): PesoDelHtml | null {
  if (esNulo(x) || !esObjeto(x)) return null;
  return {
    peso_bytes: Math.max(0, numero(x.peso_bytes)),
    nivel: nivelDelHtml(x.nivel),
    umbral_aviso_bytes: numero(x.umbral_aviso_bytes, UMBRAL_DEL_HTML_POR_DEFECTO),
    partes: partesDelHtml(x.partes),
    imagenes: Math.max(0, numero(x.imagenes)),
  };
}

/**
 * Formato y peso del resultado del job `dashboard.tablero_paquete`. Un motor anterior no manda ninguno de los dos:
 * se lee como zip. Con zip el `html` no se lee aunque llegue.
 */
export function normalizarResultadoDelPaquete(x: unknown): ResultadoDelPaquete {
  const o = esObjeto(x) ? x : {};
  const formato = formatoDelPaquete(o.formato);
  return { formato, html: formato === "html" ? pesoDelHtml(o.html) : null };
}

function filtrosDelResumen(x: unknown): { variables: string[]; cruzar_dos: boolean } {
  const o = objeto(x, "filtros", forma);
  return { variables: listaDeTextos(o.variables), cruzar_dos: logico(o.cruzar_dos) };
}

function efectoDelResumen(x: unknown): EfectoEnElEstudio | null {
  if (esNulo(x)) return null;
  const o = objeto(x, "efecto", forma);
  const modo = textoONulo(o.modo);
  return {
    modo: modo === "estricta" ? "estricta" : "aviso",
    grupos: numero(o.grupos),
    umbral: numero(o.umbral),
    suprimir: numeroONulo(o.suprimir),
    base_pequena: numeroONulo(o.base_pequena),
    sin_casos: numeroONulo(o.sin_casos),
    completas: numeroONulo(o.completas),
    base_insuficiente: numeroONulo(o.base_insuficiente),
    sin_publicar: numeroONulo(o.sin_publicar),
  };
}

function conDosFiltrosDelResumen(x: unknown): ConDosFiltros | null {
  if (esNulo(x)) return null;
  const o = objeto(x, "con_dos_filtros", forma);
  return {
    combinaciones: numero(o.combinaciones),
    umbral: numero(o.umbral),
    con_base_pequena: numeroONulo(o.con_base_pequena),
    peso_estimado_bytes: numeroONulo(o.peso_estimado_bytes),
    pasa_tope: logico(o.pasa_tope),
  };
}

/** Respuesta de `GET /api/dashboard/tablero/paquete/resumen` (contrato E8, 13.7). */
export function normalizarResumenDelPaquete(x: unknown): ResumenDelPaquete {
  const o = objeto(x, "resumen", forma);
  const v = objeto(o.viaja, "viaja", forma);
  const rec = objeto(o.recorridos, "recorridos", forma);
  return {
    paginas: numero(o.paginas),
    bloques: numero(o.bloques),
    filtros: filtrosDelResumen(o.filtros),
    estados: numero(o.estados),
    tope: numero(o.tope),
    pasa_tope: logico(o.pasa_tope),
    archivos_de_datos: numero(o.archivos_de_datos),
    archivos_js: numero(o.archivos_js),
    peso_estimado_bytes: numero(o.peso_estimado_bytes),
    segundos_estimados: numero(o.segundos_estimados),
    viaja: {
      paginas: numero(v.paginas, numero(o.paginas)),
      bloques: numero(v.bloques, numero(o.bloques)),
      recorridos: numero(v.recorridos),
      pasos: numero(v.pasos),
      imagenes: numero(v.imagenes),
      geo: logico(v.geo),
      visor: logico(v.visor),
    },
    efecto: efectoDelResumen(o.efecto),
    recorridos: { total: numero(rec.total), cuerpo: o.recorridos ?? null },
    opciones_a_la_vez: opcionesALaVezLeidas(o.opciones_a_la_vez),
    con_dos_filtros: conDosFiltrosDelResumen(o.con_dos_filtros),
    omitidos: lista(o.omitidos, "omitidos", forma).flatMap((x2): OmitidoDelPaquete[] => {
      const oo = objeto(x2, "omitido", forma);
      const pagina = textoONulo(oo.pagina);
      const bloque = textoONulo(oo.bloque);
      return pagina === null || bloque === null ? [] : [{ pagina, bloque, corte: corteLeido(oo.corte) }];
    }),
    bases: basesDelResumen(o.bases),
    html: htmlDelResumen(o.html),
  };
}

/** Opciones a la vez por filtro (`{variable: n}`); lo que no es un entero de 1 o más se descarta (queda en 1). */
function opcionesALaVezLeidas(x: unknown): Record<string, number> {
  const o = desenvolver(x);
  if (!o || typeof o !== "object" || Array.isArray(o)) return {};
  const out: Record<string, number> = {};
  for (const [v, n] of Object.entries(o as Record<string, unknown>)) {
    const k = desenvolver(n);
    if (typeof k === "number" && Number.isInteger(k) && k >= 1) out[v] = k;
  }
  return out;
}

/** Un recurso del índice: objeto `{id, archivo, ...}`; un texto suelto (paquete anterior a E4) es su ruta. */
function recursoDelIndice(x: unknown): RecursoDelPaquete[] {
  const suelto = textoONulo(x);
  if (suelto !== null) {
    const base = suelto.split("/").pop() ?? suelto;
    return [{ id: base.replace(/\.[^.]+$/, ""), archivo: suelto, tipo: null, ext: base.includes(".") ? base.split(".").pop() ?? null : null, ancho: null, alto: null }];
  }
  if (!esObjeto(x)) return [];
  const id = textoONulo(x.id);
  const archivo = textoONulo(x.archivo);
  if (id === null || archivo === null) return [];
  return [
    {
      id,
      archivo,
      tipo: textoONulo(x.tipo),
      ext: textoONulo(x.ext),
      ancho: numeroONulo(x.ancho),
      alto: numeroONulo(x.alto),
      ...(x.base_datos !== undefined ? { base_datos: textoONulo(x.base_datos) } : {}),
    },
  ];
}

/** Respuesta de `POST /api/dashboard/tablero/paquete`. */
export function normalizarPaqueteLanzado(x: unknown): PaqueteLanzado {
  const o = objeto(x, "paquete", forma);
  const jobId = textoONulo(o.job_id);
  if (jobId === null || jobId === "") return forma("El armado del paquete no devolvió su trabajo.", "job_id");
  return { job_id: jobId, kind: textoODefecto(o.kind) };
}

/** `indice.json` del paquete. */
export function normalizarIndiceDelPaquete(x: unknown): IndiceDelPaquete {
  const o = objeto(x, "indice", forma);
  if (desenvolver(o.schema) !== PAQUETE_SCHEMA) {
    return forma(`El paquete es '${textoODefecto(desenvolver(o.schema))}' y este visor lee '${PAQUETE_SCHEMA}'.`, "schema");
  }
  const r = objeto(o.resumen, "resumen", forma);
  return {
    schema: PAQUETE_SCHEMA,
    generado: textoODefecto(o.generado),
    visor: logico(o.visor),
    resumen: {
      paginas: numero(r.paginas),
      bloques: numero(r.bloques),
      filtros: filtrosDelResumen(r.filtros),
      estados: numero(r.estados),
      completos: numero(r.completos),
      base_insuficiente: numero(r.base_insuficiente),
      sin_publicar: numero(r.sin_publicar),
      categorias: lista(r.categorias, "categorias", forma).flatMap((c) => {
        const co = objeto(c, "categorias", forma);
        const variable = textoONulo(co.variable);
        if (variable === null) return [];
        const cats = lista(co.categorias, "categorias", forma).flatMap((k) => {
          const ko = objeto(k, "categoria", forma);
          const codigo = textoONulo(ko.codigo);
          return codigo === null ? [] : [{ codigo, etiqueta: textoONulo(ko.etiqueta) }];
        });
        return [{ variable, etiqueta: textoONulo(co.etiqueta), categorias: cats, ...(co.base_datos !== undefined ? { base_datos: textoONulo(co.base_datos) } : {}) }];
      }),
      opciones_a_la_vez: opcionesALaVezLeidas(r.opciones_a_la_vez),
    },
    carpetas: listaDeTextos(o.carpetas),
    recursos: lista(o.recursos, "recursos", forma).flatMap(recursoDelIndice),
    listas: lista(o.listas, "listas", forma).flatMap((l): ListaDelIndice[] => {
      const lo = objeto(l, "lista", forma);
      const variable = textoONulo(lo.variable);
      const nombre = textoONulo(lo.lista);
      if (variable === null || nombre === null) return [];
      return [
        {
          variable,
          etiqueta: textoONulo(lo.etiqueta),
          lista: nombre,
          escala: logico(lo.escala),
          confirmada: logico(lo.confirmada),
          base_datos: textoONulo(lo.base_datos),
          opciones: lista(lo.opciones, "opciones", forma).flatMap((op) => {
            const oo = objeto(op, "opcion", forma);
            const codigo = textoONulo(oo.codigo);
            return codigo === null ? [] : [{ codigo, etiqueta: textoODefecto(oo.etiqueta, codigo), no_sustantiva: logicoONulo(oo.no_sustantiva) }];
          }),
        },
      ];
    }),
    archivos: lista(o.archivos, "archivos", forma).map((a): ArchivoDelPaquete => {
      const ao = objeto(a, "archivo", forma);
      return { ruta: textoODefecto(ao.ruta), clase: textoODefecto(ao.clase), bytes: numero(ao.bytes) };
    }),
    peso_total_bytes: numero(o.peso_total_bytes),
    ...entregaDelIndice(o.entrega),
  };
}

/** `entrega` del índice: solo un recorrido publicado aparte la trae; cualquier otra cosa es el dashboard. */
function entregaDelIndice(x: unknown): Pick<IndiceDelPaquete, "entrega"> {
  if (!x || typeof x !== "object") return {};
  const e = x as Record<string, unknown>;
  const recorrido = textoONulo(desenvolver(e.recorrido));
  return desenvolver(e.tipo) === "recorrido" && recorrido ? { entrega: { tipo: "recorrido", recorrido } } : {};
}

/** Un archivo `datos/<pagina>/<estado>.json`: `{pagina, corte, resultados: [{bloque, resultado}]}`. */
export function normalizarEstadoDelPaquete(x: unknown): EstadoDelPaquete {
  const o = objeto(x, "estado", forma);
  const resultados: ResultadosPorBloque = {};
  for (const item of lista(o.resultados, "resultados", forma)) {
    const io = objeto(item, "resultado", forma);
    const bloque = textoONulo(io.bloque);
    if (bloque === null) return forma("Un resultado del paquete no dice de qué bloque es.", "bloque");
    resultados[bloque] = normalizarResultado(io.resultado);
  }
  return { pagina: textoODefecto(o.pagina), corte: corteLeido(o.corte), resultados };
}

/** Lo que no es `TipoBloque` no es un tipo de bloque. */
export function esTipoBloque(x: unknown): x is TipoBloque {
  return typeof x === "string" && (TIPOS_BLOQUE as readonly string[]).includes(x);
}

/**
 * Primitivas del documento que comparte la lectura de las escenas (`normalizarEscena.ts`), con
 * las mismas reglas de R. No son API del modelo: solo las usa ese archivo.
 */
export {
  desenvolver,
  desplazamiento,
  enteroEnRango,
  esNulo,
  esObjeto,
  exigirPagina,
  exigirUnicos,
  filtrosDeclarados,
  id,
  idONulo,
  invalido,
  lista,
  logicoDocumento,
  objeto,
  objetoLibre,
  opcion,
  opcionRequerida,
  rechazarAjenas,
  textoLibre,
  textoODefecto,
};
