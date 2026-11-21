/**
 * Lo que escribe el inspector en el documento: cada cambio es una operación
 * pura de `modelo/operaciones.ts` aplicada con `useTableroStore.editar`, que
 * deja su paso de deshacer y programa el guardado por lotes.
 */

import { useTableroStore } from "../../estado/useTableroStore";
import { adaptarAlTipo } from "../../modelo/compatibles";
import { actualizarBloque, cambiarTipo, renombrarPagina, renombrarTablero, type ParcheDeBloque } from "../../modelo/operaciones";
import type { Bloque, ObjetoLibre, Tablero, TipoBloque, TipoPregunta, ValorJson } from "../../modelo/tipos";

function documento(): Tablero | null {
  return useTableroStore.getState().documento;
}

function editar(siguiente: Tablero) {
  if (siguiente !== documento()) useTableroStore.getState().editar(siguiente);
}

export function parcharBloque(id: string, parche: ParcheDeBloque) {
  const doc = documento();
  if (doc) editar(actualizarBloque(doc, id, parche));
}

/** Aspecto con una clave cambiada; `null` o texto vacío la quitan, para que valga la de partida. */
export function conAspecto(aspecto: ObjetoLibre, clave: string, valor: ValorJson | undefined): ObjetoLibre {
  const siguiente = { ...aspecto };
  if (valor === undefined || valor === null || (typeof valor === "string" && !valor.trim())) delete siguiente[clave];
  else siguiente[clave] = typeof valor === "string" ? valor.trim() : valor;
  return siguiente;
}

export function ponerAspecto(b: Bloque, clave: string, valor: ValorJson | undefined) {
  parcharBloque(b.id, { aspecto: conAspecto(b.aspecto, clave, valor) });
}

/** Documento con el bloque en otro tipo, sin perder lo elegido (`adaptarAlTipo`), en un solo paso de deshacer. */
/**
 * Documento con el bloque en otro tipo, sin perder lo elegido (`adaptarAlTipo`), en un solo paso de deshacer.
 * Con `enunciados`, el bloque guarda el enunciado de cada una de sus preguntas (`aspecto.enunciados`): un bloque
 * de varias preguntas nombra sus filas con él, también en el visor, que no tiene la fuente.
 */
export function documentoConTipo(
  doc: Tablero,
  b: Bloque,
  tipo: TipoBloque,
  pregunta: TipoPregunta | null,
  enunciados: Readonly<Record<string, string>> = {},
): Tablero {
  const adaptado = adaptarAlTipo(b, tipo, pregunta);
  const previos = b.aspecto.enunciados;
  const base = previos && typeof previos === "object" && !Array.isArray(previos) ? previos : {};
  const nuevos: Record<string, string> = {};
  for (const v of adaptado.consulta?.variables ?? []) if (enunciados[v] && base[v] === undefined) nuevos[v] = enunciados[v];
  const aspecto = Object.keys(nuevos).length ? { ...b.aspecto, enunciados: { ...base, ...nuevos } } : b.aspecto;
  return cambiarTipo(actualizarBloque(doc, b.id, { consulta: adaptado.consulta, aspecto }), b.id, tipo);
}

export function cambiarTipoDelBloque(b: Bloque, tipo: TipoBloque, pregunta: TipoPregunta | null, enunciados: Readonly<Record<string, string>> = {}) {
  const doc = documento();
  if (doc && b.tipo !== tipo) editar(documentoConTipo(doc, b, tipo, pregunta, enunciados));
}

export function titularTablero(titulo: string) {
  const doc = documento();
  if (doc) editar(renombrarTablero(doc, titulo));
}

export function subtitularTablero(subtitulo: string) {
  const doc = documento();
  const limpio = subtitulo.replace(/\s+/g, " ").trim().slice(0, 300);
  if (doc && doc.identidad.subtitulo !== limpio) editar({ ...doc, identidad: { ...doc.identidad, subtitulo: limpio } });
}

export function nombrarPagina(paginaId: string, nombre: string) {
  const doc = documento();
  if (doc) editar(renombrarPagina(doc, paginaId, nombre));
}

export function cruzarDosFiltros(si: boolean) {
  const doc = documento();
  if (doc && doc.cortes.cruzar_dos !== si) editar({ ...doc, cortes: { ...doc.cortes, cruzar_dos: si } });
}
