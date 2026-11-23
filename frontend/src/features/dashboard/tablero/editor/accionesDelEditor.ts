/**
 * Las acciones del lienzo, conectadas a los stores: aplican una operación pura de
 * `modelo/operaciones.ts` al documento (con su paso de deshacer) y ajustan la
 * selección. Las usan los atajos, la barra del lienzo y los menús, así que una
 * acción hace lo mismo venga de donde venga.
 */

import { toast } from "../../../../components/toasterStore";
import { formatoConteoDe } from "../../../../lib/formatoNumero";
import { baseActivaDe, useTableroStore } from "../estado/useTableroStore";
import { cambiarBaseDePagina } from "../modelo/bases";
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
  type Alineacion,
} from "../modelo/operaciones";
import { avisoDeBorrarBloques, avisoDeBorrarPagina, efectoDeBorrarBloques, escenasDeLaPagina } from "../modelo/escenasSinBloques";
import type { Filtro, Tablero, TipoBloque } from "../modelo/tipos";

/** Duración del aviso de borrar cuando dice qué pasó con las escenas de los recorridos. */
const DURACION_CON_DETALLE = 9000;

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
  toast.info(texto, { detalle, accion: { label: "Deshacer", onSelect: deshacer }, ...(detalle ? { duracion: DURACION_CON_DETALLE } : {}) });
}

export function moverSeleccion(paginaId: string, dx: number, dy: number): boolean {
  const doc = documento();
  const ids = useSeleccionStore.getState().ids;
  if (!doc || !ids.length) return false;
  return editar(moverConTeclado(doc, paginaId, ids, dx, dy));
}

export function redimensionarSeleccion(paginaId: string, dw: number, dh: number): boolean {
  const doc = documento();
  const ids = useSeleccionStore.getState().ids;
  if (!doc || ids.length !== 1) return false;
  return editar(redimensionarConTeclado(doc, paginaId, ids[0], dw, dh));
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
  toast.info(nombre ? `Página ${nombre} borrada` : "Página borrada", { detalle, accion: { label: "Deshacer", onSelect: deshacer }, ...(detalle ? { duracion: DURACION_CON_DETALLE } : {}) });
  return abierta;
}
