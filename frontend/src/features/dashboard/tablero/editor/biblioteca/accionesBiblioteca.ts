/**
 * Lo que hace la biblioteca al elegir una pregunta o un bloque: arma el
 * bloque (`modelo/compatibles.ts`, `modelo/operaciones.ts`), lo agrega al final
 * de la página con su paso de deshacer y lo deja seleccionado para que el
 * inspector lo muestre.
 */

import { useSeleccionStore } from "../../estado/useSeleccionStore";
import { useTableroStore } from "../../estado/useTableroStore";
import { bloqueDePregunta } from "../../modelo/compatibles";
import { agregarBloque, bloqueNuevo } from "../../modelo/operaciones";
import { NOMBRE_DEL_NIVEL } from "../../modelo/geo";
import type { Bloque, Tablero, TipoBloque, VariableDeFuente } from "../../modelo/tipos";

/** El bloque que crea una pregunta, con id nuevo y su título (puro, para probarlo sin store). */
export function bloqueParaPregunta(doc: Tablero, v: VariableDeFuente): Bloque {
  const { tipo, consulta, titulo } = bloqueDePregunta(v, doc.territorio?.variable ?? null);
  const b = bloqueNuevo(doc, tipo, consulta);
  return { ...b, aspecto: { titulo } };
}

function agregar(paginaId: string, crear: (doc: Tablero) => Bloque): string | null {
  const doc = useTableroStore.getState().documento;
  if (!doc) return null;
  const bloque = crear(doc);
  useTableroStore.getState().editar(agregarBloque(doc, paginaId, bloque));
  useSeleccionStore.getState().seleccionar(bloque.id);
  return bloque.id;
}

/** Añade la pregunta como bloque al final de la página. Devuelve el id del bloque nuevo. */
export function anadirPregunta(paginaId: string, v: VariableDeFuente): string | null {
  return agregar(paginaId, (doc) => bloqueParaPregunta(doc, v));
}

/**
 * El bloque vacío de un tipo (puro). Un mapa de cobertura y las áreas ordenadas cuentan la pregunta territorial
 * declarada: nacen con ella y se ven en cuanto se añaden. El mapa de resultado nace sin pregunta, que se elige
 * en el inspector. Sin territorio declarado, todos nacen vacíos y dicen por qué.
 */
export function bloqueDeTipo(doc: Tablero, tipo: TipoBloque): Bloque {
  const terr = doc.territorio;
  if (terr && (tipo === "mapa_cobertura" || tipo === "areas")) {
    const b = bloqueNuevo(doc, tipo, { medida: "frecuencia", variables: [terr.variable], cruce: null, cortes: true, filtro: null, items: [], comparar_total: false });
    // Título de partida con el nivel del mapa (prototipo): sin él, el bloque mostraría el nombre interno de la pregunta.
    const nivel = NOMBRE_DEL_NIVEL[terr.nivel];
    return { ...b, aspecto: { titulo: tipo === "mapa_cobertura" ? `Casos por ${nivel.toLowerCase()}` : `${nivel} por número de casos` } };
  }
  return bloqueNuevo(doc, tipo, null);
}

/** Añade un bloque vacío del tipo; la pregunta se elige después en el inspector. */
export function anadirBloque(paginaId: string, tipo: TipoBloque): string | null {
  return agregar(paginaId, (doc) => bloqueDeTipo(doc, tipo));
}

/** Marca del buscador de la biblioteca, para llevarle el foco desde el vacío del lienzo. */
export const BUSCADOR_DE_LA_BIBLIOTECA = "data-tablero-buscador";

/** Abre la biblioteca y deja el cursor en su buscador: el siguiente paso de una página sin bloques. */
export function buscarEnLaBiblioteca(): void {
  useSeleccionStore.getState().alternarBiblioteca(true);
  if (typeof window === "undefined") return;
  window.requestAnimationFrame(() => document.querySelector<HTMLInputElement>(`[${BUSCADOR_DE_LA_BIBLIOTECA}]`)?.focus());
}
