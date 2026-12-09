/**
 * Reglas puras de la pestaña Formato del inspector (auditoría del editor, E9): copiar y pegar formato, restablecer
 * cada parte, buscar un ajuste y llevar el bloque a una posición y un tamaño escritos.
 *
 * Solo se tocan claves que los bloques ya dibujan (decisión del dueño, Q4 opción b): `formato`, `estilo`, `orden`,
 * `primeras`, `decimales`, `modo_cruce` y `modo_mapa`. Copiar el formato no copia textos, preguntas ni la cifra elegida.
 *
 * Archivo puro: sin React.
 */

import { CATALOGO } from "../../../modelo/catalogo";
import { altoMinimoDeForma, tamanoMinimo, type BloqueConForma } from "../../../modelo/capacidadDeTipos";
import { esTituloDeSeccion, TAMANO_DE_SECCION } from "../../../modelo/estiloDeBloque";
import { conFormato, FORMATO_DE_PARTIDA, type OrdenDeFilas } from "../../../modelo/formatoBloque";
import { TABLERO_COLUMNAS, type ObjetoLibre, type Posicion, type TipoBloque, type ValorJson } from "../../../modelo/tipos";

/** Claves del aspecto que son formato, y los tipos donde cada una tiene efecto (`null`: en todos). */
const CLAVES_DE_FORMATO: Readonly<Record<string, ReadonlySet<TipoBloque> | null>> = {
  formato: null,
  estilo: null,
  color: null,
  orden: null,
  primeras: null,
  decimales: null,
  modo_cruce: new Set<TipoBloque>(["cruce"]),
  modo_mapa: new Set<TipoBloque>(["mapa_cobertura", "mapa_resultado", "areas"]),
};

/** El formato de un bloque, listo para pegarlo en otro. */
export function copiaDeFormato(aspecto: ObjetoLibre): ObjetoLibre {
  const copia: ObjetoLibre = {};
  for (const clave of Object.keys(CLAVES_DE_FORMATO)) if (aspecto[clave] !== undefined) copia[clave] = aspecto[clave] as ValorJson;
  return copia;
}

/**
 * El aspecto de `tipo` con el formato pegado: reemplaza el formato que tenía y conserva textos, preguntas y cifra.
 * Una clave que no tiene efecto en el tipo de destino no se pega.
 */
export function conFormatoPegado(aspecto: ObjetoLibre, tipo: TipoBloque, copia: ObjetoLibre): ObjetoLibre {
  const siguiente: ObjetoLibre = { ...aspecto };
  for (const [clave, tipos] of Object.entries(CLAVES_DE_FORMATO)) {
    if (tipos && !tipos.has(tipo)) continue;
    delete siguiente[clave];
    if (copia[clave] !== undefined) siguiente[clave] = copia[clave] as ValorJson;
  }
  return siguiente;
}

/** ¿Pegar cambiaría algo? */
export function pegarCambia(aspecto: ObjetoLibre, tipo: TipoBloque, copia: ObjetoLibre): boolean {
  return Object.entries(CLAVES_DE_FORMATO).some(([clave, tipos]) => (!tipos || tipos.has(tipo)) && JSON.stringify(aspecto[clave]) !== JSON.stringify(copia[clave]));
}

/** Textos de vuelta a los de partida: sin título ni subtítulo propios. */
export function sinTextosPropios(aspecto: ObjetoLibre): ObjetoLibre {
  const { titulo: _t, subtitulo: _s, ...resto } = aspecto;
  return resto;
}

export function conTextosPropios(aspecto: ObjetoLibre): boolean {
  return aspecto.titulo !== undefined || aspecto.subtitulo !== undefined;
}

/**
 * Cifras de vuelta a las de partida. El color por valor tiene su propia sección y se conserva. `orden` es el de
 * partida de la pregunta (`ordenDePartida`): una nominal de más de 8 opciones vuelve a ir de mayor a menor.
 */
export function sinFormatoDeCifras(aspecto: ObjetoLibre, orden: OrdenDeFilas = "cuestionario"): ObjetoLibre {
  const { condicional: _c, ...partida } = FORMATO_DE_PARTIDA;
  return conFormato(aspecto, { ...partida, orden }, orden);
}

export function conFormatoDeCifras(aspecto: ObjetoLibre, orden: OrdenDeFilas = "cuestionario"): boolean {
  return JSON.stringify(sinFormatoDeCifras(aspecto, orden)) !== JSON.stringify(aspecto);
}

const normal = (s: string) =>
  s
    .normalize("NFD")
    .replace(/[̀-ͯ]/g, "")
    .toLowerCase()
    .trim();

/** ¿La búsqueda nombra alguno de los ajustes de una sección? Cada palabra buscada tiene que aparecer. */
export function coincideAjuste(consulta: string, nombres: readonly string[]): boolean {
  const palabras = normal(consulta).split(/\s+/).filter(Boolean);
  if (!palabras.length) return true;
  const texto = normal(nombres.join(" "));
  return palabras.every((p) => texto.includes(p));
}

/**
 * La posición que se puede dar al bloque a partir de lo escrito: dentro de las 12 columnas y nunca menor que el
 * tamaño mínimo de su tipo (el de la tabla de capacidad o, si es mayor, el del catálogo; un título de sección, que se
 * reconoce por su `aspecto`, cabe en una fila). Columna y fila llegan contadas desde 1, como las lee quien arma.
 */
export function posicionPedida(
  tipo: TipoBloque,
  actual: Posicion,
  pedido: Partial<{ columna: number; fila: number; ancho: number; alto: number }>,
  aspecto?: ObjetoLibre,
  consulta?: BloqueConForma["consulta"],
): Posicion {
  const minimo = tamanoMinimo(tipo);
  const minAncho = Math.max(minimo.ancho, CATALOGO[tipo].minAncho);
  const seccion = aspecto !== undefined && esTituloDeSeccion({ tipo, aspecto });
  // La forma (columnas, agrupadas, comparar bases) pide más alto que el tipo: el mismo piso que al arrastrar.
  const deForma = aspecto !== undefined ? altoMinimoDeForma({ tipo, aspecto, consulta }) ?? 0 : 0;
  const minAlto = seccion ? TAMANO_DE_SECCION.alto : Math.max(minimo.alto, CATALOGO[tipo].minAlto, deForma);
  const entero = (v: number | undefined, otro: number) => (v === undefined || !Number.isFinite(v) ? otro : Math.round(v));
  const ancho = Math.max(minAncho, Math.min(TABLERO_COLUMNAS, entero(pedido.ancho, actual.ancho)));
  const alto = Math.max(minAlto, entero(pedido.alto, actual.alto));
  const col = Math.max(0, Math.min(TABLERO_COLUMNAS - ancho, entero(pedido.columna === undefined ? undefined : pedido.columna - 1, actual.col)));
  const fila = Math.max(0, entero(pedido.fila === undefined ? undefined : pedido.fila - 1, actual.fila));
  return { col, fila, ancho, alto };
}
