/**
 * Lo que escribe el inspector en el documento: cada cambio es una operación
 * pura de `modelo/operaciones.ts` aplicada con `useTableroStore.editar`, que
 * deja su paso de deshacer y programa el guardado por lotes.
 */

import { useTableroStore } from "../../estado/useTableroStore";
import { adaptarAlTipo } from "../../modelo/compatibles";
import { actualizarBloque, cambiarTipo, renombrarPagina, renombrarTablero, type ParcheDeBloque } from "../../modelo/operaciones";
import type { Bloque, ObjetoLibre, Tablero, TipoBloque, TipoPregunta, ValorJson } from "../../modelo/tipos";
import { conTituloDePartida } from "./modeloInspector";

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
  const conEnunciados = Object.keys(nuevos).length ? { ...b.aspecto, enunciados: { ...base, ...nuevos } } : b.aspecto;
  // Al pasar a una pregunta, su enunciado como título; al pasar a varias, ninguno (el bloque se nombra por su tipo).
  const textos: Record<string, string> = {};
  for (const [k, e] of Object.entries({ ...base, ...enunciados })) if (typeof e === "string") textos[k] = e;
  const aspecto = conTituloDePartida(conEnunciados, b.consulta?.variables ?? [], adaptado.consulta?.variables ?? [], textos);
  return cambiarTipo(actualizarBloque(doc, b.id, { consulta: adaptado.consulta, aspecto }), b.id, tipo);
}

export function cambiarTipoDelBloque(b: Bloque, tipo: TipoBloque, pregunta: TipoPregunta | null, enunciados: Readonly<Record<string, string>> = {}) {
  const doc = documento();
  if (doc && b.tipo !== tipo) editar(documentoConTipo(doc, b, tipo, pregunta, enunciados));
}

/** Cambia tipo, consulta y aspecto de un bloque en un solo paso de deshacer, y acomoda la página al tipo nuevo. */
export function reemplazarBloque(b: Bloque, siguiente: Pick<Bloque, "tipo" | "consulta" | "aspecto">) {
  const doc = documento();
  if (!doc) return;
  const conDatos = actualizarBloque(doc, b.id, { consulta: siguiente.consulta, aspecto: siguiente.aspecto });
  editar(siguiente.tipo === b.tipo ? conDatos : cambiarTipo(conDatos, b.id, siguiente.tipo));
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

/**
 * Completa un tipo que pide más preguntas (radar, mapa de calor, dispersión):
 * suma las elegidas, guarda sus enunciados y cambia el tipo, en un solo paso
 * de deshacer. No pasa del tope del motor (`TOPE_DE_PREGUNTAS`).
 */
export function completarTipo(
  b: Bloque,
  tipo: TipoBloque,
  pregunta: TipoPregunta | null,
  sumar: readonly string[],
  enunciados: Readonly<Record<string, string>>,
  tope: number,
) {
  const doc = documento();
  if (!doc || !b.consulta) return;
  const variables = [...b.consulta.variables, ...sumar.filter((v) => !b.consulta?.variables.includes(v))].slice(0, tope);
  const conPreguntas = actualizarBloque(doc, b.id, { consulta: { ...b.consulta, variables } });
  const actual = conPreguntas.paginas.flatMap((p) => p.bloques).find((x) => x.id === b.id) ?? b;
  editar(documentoConTipo(conPreguntas, actual, tipo, pregunta, enunciados));
}
