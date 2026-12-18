/**
 * Lo que escribe el inspector en el documento: cada cambio es una operación
 * pura de `modelo/operaciones.ts` aplicada con `useTableroStore.editar`, que
 * deja su paso de deshacer y programa el guardado por lotes.
 */

import { conVariante, varianteDelBloque, type Variante } from "../../modelo/varianteDeBloque";
import { useTableroStore } from "../../estado/useTableroStore";
import { adaptarAlTipo } from "../../modelo/compatibles";
import { actualizarBloque, cambiarTipo, conAltoDeSuForma, fijarPosiciones, formaDeFiltro, renombrarPagina, renombrarTablero, type ParcheDeBloque } from "../../modelo/operaciones";
import type { Bloque, Filtro, FormaDeCorte, ObjetoLibre, Posicion, Tablero, TipoBloque, TipoPregunta, ValorJson } from "../../modelo/tipos";
import { conTituloDePartida } from "./modeloInspector";

function documento(): Tablero | null {
  return useTableroStore.getState().documento;
}

function editar(siguiente: Tablero) {
  if (siguiente !== documento()) useTableroStore.getState().editar(siguiente);
}

/** Un cambio de aspecto o de consulta que pasa a una forma más alta (columnas, barras agrupadas) agranda el bloque. */
export function parcharBloque(id: string, parche: ParcheDeBloque) {
  const doc = documento();
  if (doc) editar(conAltoDeSuForma(actualizarBloque(doc, id, parche), id));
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

export function cambiarTipoDelBloque(b: Bloque, tipo: TipoBloque, pregunta: TipoPregunta | null, enunciados: Readonly<Record<string, string>> = {}, variante: Variante | null = null) {
  const doc = documento();
  if (!doc) return;
  if (b.tipo === tipo) {
    // El mismo tipo con otra forma: solo cambia la presentación (`modelo/varianteDeBloque.ts`).
    if (varianteDelBloque(b) !== variante) editar(conAltoDeSuForma(actualizarBloque(doc, b.id, { aspecto: conVariante(b.aspecto, tipo, variante) }), b.id));
    return;
  }
  const conTipo = documentoConTipo(doc, b, tipo, pregunta, enunciados);
  const nuevo = conTipo.paginas.flatMap((p) => p.bloques).find((x) => x.id === b.id);
  editar(nuevo ? conAltoDeSuForma(actualizarBloque(conTipo, b.id, { aspecto: conVariante(nuevo.aspecto, tipo, variante) }), b.id) : conTipo);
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

/** "Elaborado por": quién hizo el estudio. Sin la clave vale ELABORADO_POR_DE_PARTIDA; "" no se muestra. */
export function elaborarTablero(elaboradoPor: string) {
  const doc = documento();
  const limpio = elaboradoPor.replace(/\s+/g, " ").trim().slice(0, 160);
  if (doc && doc.identidad.elaborado_por !== limpio) editar({ ...doc, identidad: { ...doc.identidad, elaborado_por: limpio } });
}

/**
 * "Por encargo de" (`por_encargo_de`): para quién. Mientras la clave falta, la cabecera usa el cliente de la Ficha del estudio; borrarlo
 * guarda "" y la cabecera deja de mostrarlo.
 */
export function encargarTablero(encargo: string) {
  const doc = documento();
  const limpio = encargo.replace(/\s+/g, " ").trim().slice(0, 160);
  if (doc && doc.identidad.por_encargo_de !== limpio) editar({ ...doc, identidad: { ...doc.identidad, por_encargo_de: limpio } });
}

export function nombrarPagina(paginaId: string, nombre: string) {
  const doc = documento();
  if (doc) editar(renombrarPagina(doc, paginaId, nombre));
}

/** El filtro fijo de la página (ampliación, fila 6); `null` lo quita. Lo aplica el motor a todos sus bloques. */
export function filtrarPagina(paginaId: string, filtro: Filtro | null) {
  const doc = documento();
  if (!doc) return;
  const actual = doc.paginas.find((p) => p.id === paginaId);
  if (!actual || (actual.filtro?.variable === filtro?.variable && actual.filtro?.codigo === filtro?.codigo)) return;
  editar({ ...doc, paginas: doc.paginas.map((p) => (p.id === paginaId ? { ...p, filtro } : p)) });
}

/** Lleva el bloque a `posicion` en un solo paso de deshacer; los vecinos ceden lo justo, como al arrastrarlo. */
export function ponerPosicion(b: Bloque, posicion: Posicion) {
  const doc = documento();
  if (!doc) return;
  const pagina = doc.paginas.find((p) => p.bloques.some((x) => x.id === b.id));
  if (pagina) editar(fijarPosiciones(doc, pagina.id, [{ ...b, posicion }], b.id));
}

/** La forma con que el lector ve un filtro declarado del tablero. */
export function darFormaAlFiltro(variable: string, forma: FormaDeCorte) {
  const doc = documento();
  if (doc) editar(formaDeFiltro(doc, variable, forma));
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
