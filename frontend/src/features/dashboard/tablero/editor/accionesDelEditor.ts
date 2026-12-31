/**
 * Las acciones del lienzo, conectadas a los stores: aplican una operación pura de
 * `modelo/operaciones.ts` al documento (con su paso de deshacer) y ajustan la
 * selección. Las usan los atajos, la barra del lienzo y los menús, así que una
 * acción hace lo mismo venga de donde venga.
 */

import { toast } from "../../../../components/toasterStore";
import { DURACION_CON_ACCION } from "../estado/avisos";
import { formatoConteoDe } from "../../../../lib/formatoNumero";
import { baseActivaDe, useTableroStore } from "../estado/useTableroStore";
import { baseDelFiltro, cambiarBaseDePagina, fuenteDeBase, rotuloPropioDelFiltro } from "../modelo/bases";
import { cambiosEnElDestino, copiarBloquesAPagina, escenasQueLosUsan, moverBloquesAPagina } from "../modelo/moverBloques";
import { useSeleccionStore } from "../estado/useSeleccionStore";
import {
  alinearBloques,
  borrarBloques,
  borrarPagina,
  cambiarTipo,
  duplicarBloques,
  duplicarPagina,
  agregarPagina,
  moverConTeclado,
  redimensionarConTeclado,
  renombrarPagina,
  renombrarTablero,
  actualizarBloque,
  previaDeTamano,
  tamanoAlCambiarDeTipo,
  type Alineacion,
  type Asa,
} from "../modelo/operaciones";
import { cambiarConContinuidad } from "./galeria/continuidadDeTipo";
import { tiradorConLimites } from "./limites/limitesDelTirador";
import { pasarALaAlternativa } from "./limites/pasarALaAlternativa";
import { mostrarPistaDelTeclado } from "./limites/pistaDelTirador";
import { avisoDeBorrarBloques, avisoDeBorrarPagina, efectoDeBorrarBloques, escenasDeLaPagina } from "../modelo/escenasSinBloques";
import { apartar } from "../modelo/rejilla";
import { rotuloCorto } from "../modelo/rotulos";
import type { Filtro, Tablero, TipoBloque } from "../modelo/tipos";


function documento(): Tablero | null {
  return useTableroStore.getState().documento;
}

function editar(siguiente: Tablero): boolean {
  const antes = documento();
  useTableroStore.getState().editar(siguiente);
  return antes !== siguiente;
}

const deshacer = () => useTableroStore.getState().deshacer();

export function duplicarSeleccion(paginaId: string): string[] {
  const doc = documento();
  const ids = useSeleccionStore.getState().ids;
  if (!doc || !ids.length) return [];
  const { documento: siguiente, ids: nuevos } = duplicarBloques(doc, paginaId, ids);
  if (!nuevos.length) return [];
  editar(siguiente);
  useSeleccionStore.getState().seleccionarVarios(nuevos);
  return nuevos;
}

export function borrarSeleccion(paginaId: string): void {
  const doc = documento();
  const ids = useSeleccionStore.getState().ids;
  if (!doc || !ids.length) return;
  // El efecto en los recorridos se mide antes de borrar: después ya no quedan las escenas que mostraban el bloque.
  const deLaPagina = doc.paginas.find((p) => p.id === paginaId)?.bloques.filter((b) => ids.includes(b.id)).map((b) => b.id) ?? [];
  const detalle = avisoDeBorrarBloques(efectoDeBorrarBloques(doc, deLaPagina), deLaPagina.length) ?? undefined;
  if (!editar(borrarBloques(doc, paginaId, ids))) return;
  useSeleccionStore.getState().seleccionar(null);
  const texto = ids.length === 1 ? "Bloque borrado" : `${formatoConteoDe(ids.length, "bloque")} borrados`;
  // Con detalle el aviso dura lo que tarda en leerse la segunda línea.
  toast.info(texto, { detalle, accion: { label: "Deshacer", onSelect: deshacer }, duracion: DURACION_CON_ACCION });
}

export function moverSeleccion(paginaId: string, dx: number, dy: number): boolean {
  const doc = documento();
  const ids = useSeleccionStore.getState().ids;
  if (!doc || !ids.length) return false;
  return editar(moverConTeclado(doc, paginaId, ids, dx, dy));
}

/**
 * Mayús y flechas: una columna o una fila más o menos, desde el borde derecho o el inferior, con los mismos límites
 * que el tirador (`limites/limitesDelTirador.ts`): se detiene en el mínimo de la tabla y lo dice, o pasa a la
 * alternativa del tipo con su aviso de deshacer. La medida y la frase quedan un momento junto al bloque.
 */
export function redimensionarSeleccion(paginaId: string, dw: number, dh: number): boolean {
  const doc = documento();
  const ids = useSeleccionStore.getState().ids;
  if (!doc || ids.length !== 1) return false;
  const pagina = doc.paginas.find((p) => p.id === paginaId);
  const b = pagina?.bloques.find((x) => x.id === ids[0]);
  if (!pagina || !b) return false;
  const asa: Asa = dw ? "e" : "s";
  const limite = tiradorConLimites(b, asa, dw, dh);
  mostrarPistaDelTeclado(b.id, limite.pista);
  if (limite.alternativa) {
    const tipo = limite.alternativa;
    const conTipo = pagina.bloques.map((x) => (x.id === b.id ? { ...x, tipo } : x));
    const previa = previaDeTamano(conTipo, b.id, asa, limite.dc, limite.df);
    let paso = false;
    cambiarConContinuidad(b.id, () => {
      paso = pasarALaAlternativa(previa, b.id, tipo);
    });
    return paso;
  }
  if (!limite.dc && !limite.df) return false;
  return editar(redimensionarConTeclado(doc, paginaId, b.id, limite.dc, limite.df));
}

/** "Ajustar alto": suma filas al bloque y baja a los que quedan debajo, en un paso de deshacer. */
export function crecerBloque(paginaId: string, bloqueId: string, filas: number): boolean {
  const doc = documento();
  return doc && filas > 0 ? editar(redimensionarConTeclado(doc, paginaId, bloqueId, 0, filas)) : false;
}

/**
 * "Pasar a barras" en un bloque guardado fuera de su límite (E31): el bloque pasa a la alternativa que le ofrece la
 * tabla, con el tamaño de `tamanoAlCambiarDeTipo` (el suyo si le alcanza), en un paso de deshacer y con su aviso.
 */
export function pasarBloqueA(bloqueId: string, tipo: TipoBloque): boolean {
  const doc = documento();
  const pagina = doc?.paginas.find((p) => p.bloques.some((b) => b.id === bloqueId));
  const b = pagina?.bloques.find((x) => x.id === bloqueId);
  if (!pagina || !b) return false;
  const posicion = tamanoAlCambiarDeTipo(b.posicion, tipo);
  const previa = apartar(pagina.bloques.map((x) => (x.id === bloqueId ? { ...x, posicion } : x)), [bloqueId]);
  let paso = false;
  cambiarConContinuidad(bloqueId, () => {
    paso = pasarALaAlternativa(previa, bloqueId, tipo);
  });
  return paso;
}

export function alinearSeleccion(paginaId: string, accion: Alineacion): void {
  const doc = documento();
  const ids = useSeleccionStore.getState().ids;
  if (!doc || ids.length < 2) return;
  if (!editar(alinearBloques(doc, paginaId, ids, accion))) toast.info("Los bloques ya estaban así");
}

/** Título del bloque escrito en sitio. Vacío no se guarda: el bloque conserva el que tenía. */
export function titularBloque(bloqueId: string, titulo: string): void {
  const doc = documento();
  const limpio = titulo.replace(/\s+/g, " ").trim();
  if (!doc || !limpio) return;
  const pagina = doc.paginas.find((p) => p.bloques.some((b) => b.id === bloqueId));
  const bloque = pagina?.bloques.find((b) => b.id === bloqueId);
  if (!bloque || bloque.aspecto.titulo === limpio) return;
  editar(actualizarBloque(doc, bloqueId, { aspecto: { ...bloque.aspecto, titulo: limpio } }));
}

export function cambiarTipoDe(bloqueId: string, tipo: TipoBloque): void {
  const doc = documento();
  if (doc) editar(cambiarTipo(doc, bloqueId, tipo));
}

export function titularTablero(titulo: string): void {
  const doc = documento();
  if (doc) editar(renombrarTablero(doc, titulo));
}

export function titularPagina(paginaId: string, nombre: string): void {
  const doc = documento();
  if (doc) editar(renombrarPagina(doc, paginaId, nombre));
}

/** Cambia la base de la página: sus gráficos la heredan (contrato E3, sección 15). */
export function basarPagina(paginaId: string, base: string): void {
  const estado = useTableroStore.getState();
  const doc = estado.documento;
  if (!doc) return;
  void estado.asegurarBases([base]);
  editar(cambiarBaseDePagina(doc, paginaId, base, baseActivaDe(estado)));
}

// --- Copiar y mover a otra página ---------------------------------------------------------

const nombreDePagina = (doc: Tablero, id: string) => doc.paginas.find((p) => p.id === id)?.nombre.trim() || "Página sin nombre";

/** Copia los bloques a otra página. La selección no cambia: los originales siguen en la suya. */
export function copiarAPagina(origenId: string, destinoId: string, ids: readonly string[]): string[] {
  const estado = useTableroStore.getState();
  const doc = estado.documento;
  if (!doc) return [];
  const { documento: siguiente, ids: nuevos } = copiarBloquesAPagina(doc, origenId, destinoId, ids, baseActivaDe(estado));
  // Con el documento en conflicto el store no acepta cambios: no se anuncia lo que no pasó.
  if (!nuevos.length || !editar(siguiente) || documento() !== siguiente) return [];
  const que = nuevos.length === 1 ? "Bloque copiado" : `${formatoConteoDe(nuevos.length, "bloque")} copiados`;
  toast.info(`${que} a "${nombreDePagina(doc, destinoId)}"`, { accion: { label: "Deshacer", onSelect: deshacer }, duracion: DURACION_CON_ACCION });
  return nuevos;
}

/** Mueve los bloques a otra página. Los que usa una escena de un recorrido no se mueven (el menú lo dice). */
export function moverAPagina(origenId: string, destinoId: string, ids: readonly string[]): string[] {
  const estado = useTableroStore.getState();
  const doc = estado.documento;
  if (!doc) return [];
  const { documento: siguiente, ids: movidos } = moverBloquesAPagina(doc, origenId, destinoId, ids, baseActivaDe(estado));
  if (!movidos.length || !editar(siguiente) || documento() !== siguiente) return [];
  useSeleccionStore.getState().seleccionar(null);
  const que = movidos.length === 1 ? "Bloque movido" : `${formatoConteoDe(movidos.length, "bloque")} movidos`;
  toast.info(`${que} a "${nombreDePagina(doc, destinoId)}"`, { accion: { label: "Deshacer", onSelect: deshacer }, duracion: DURACION_CON_ACCION });
  return movidos;
}

/** Por qué no se pueden mover, en llano; `null` si se pueden. */
export function causaDeNoMover(doc: Tablero, ids: readonly string[]): string | null {
  const escenas = escenasQueLosUsan(doc, ids);
  if (!escenas) return null;
  const cuales = ids.length === 1 ? "este bloque" : "estos bloques";
  return `No se puede mover: ${escenas === 1 ? "una escena usa" : `${escenas} escenas usan`} ${cuales}.`;
}

/** Lo que cambia para los bloques en la otra página (su filtro fijo y su base), en llano; `null` si nada. */
export function avisoDelDestino(doc: Tablero, origenId: string, destinoId: string, ids: readonly string[], rotuloDeBase: (base: string) => string): string | null {
  const estado = useTableroStore.getState();
  const activa = baseActivaDe(estado);
  const { filtro, bases } = cambiosEnElDestino(doc, origenId, destinoId, ids, activa);
  const uno = ids.length === 1;
  // Sin su rótulo en la fuente el filtro no se nombra: ni el nombre interno ni el código dicen nada.
  const nombrar = (f: Filtro): string => {
    const fuente = fuenteDeBase(estado.fuente, baseDelFiltro(doc, f.variable, activa)) ?? estado.fuente;
    const variable = fuente?.variables.find((v) => v.variable === f.variable);
    const pregunta = rotuloPropioDelFiltro(doc, f.variable, activa) ?? (variable ? rotuloCorto(variable.etiqueta) : "");
    const categoria = variable?.categorias.find((c) => c.codigo === f.codigo)?.etiqueta;
    return pregunta && categoria ? ` (${pregunta}: ${categoria})` : "";
  };
  const partes: string[] = [];
  if (filtro?.despues) partes.push(`La página tiene un filtro fijo${nombrar(filtro.despues)} y ${uno ? "el bloque se calcula" : "los bloques se calculan"} con él.`);
  else if (filtro?.antes) partes.push(`${uno ? "El bloque pierde" : "Los bloques pierden"} el filtro fijo de su página${nombrar(filtro.antes)}.`);
  if (bases.length) {
    const cuales = bases.map(rotuloDeBase).join(", ");
    partes.push(`La página es de otra base: ${uno ? "el bloque sigue" : "los bloques siguen"} con ${bases.length === 1 ? "la base" : "las bases"} ${cuales}.`);
  }
  return partes.length ? partes.join(" ") : null;
}

/** Página nueva al final; devuelve su id para abrirla. */
export function paginaNueva(): string | null {
  const doc = documento();
  if (!doc) return null;
  const { documento: siguiente, id } = agregarPagina(doc);
  editar(siguiente);
  return id;
}

export function copiarPagina(paginaId: string, opciones: { nombre?: string; filtro?: Filtro } = {}): string | null {
  const doc = documento();
  if (!doc) return null;
  const { documento: siguiente, id } = duplicarPagina(doc, paginaId, opciones);
  editar(siguiente);
  return id;
}

/** Borra la página y devuelve la que queda abierta, o `null` si no se borró (era la última). */
export function quitarPagina(paginaId: string): string | null {
  const doc = documento();
  if (!doc) return null;
  const nombre = doc.paginas.find((p) => p.id === paginaId)?.nombre ?? "";
  // Las escenas que mostraban la página se cuentan antes de borrar: después ya no están.
  const detalle = avisoDeBorrarPagina(escenasDeLaPagina(doc, paginaId)) ?? undefined;
  const { documento: siguiente, abierta } = borrarPagina(doc, paginaId);
  if (!editar(siguiente)) return null;
  toast.info(nombre ? `Página ${nombre} borrada` : "Página borrada", { detalle, accion: { label: "Deshacer", onSelect: deshacer }, duracion: DURACION_CON_ACCION });
  return abierta;
}
