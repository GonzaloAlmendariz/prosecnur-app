/**
 * Acciones del armado de escenas sobre el documento abierto: cada una aplica una operación pura de
 * `modelo/operacionesDeEscenas.ts` con el historial y el guardado por lotes del tablero (`useTableroStore.editar`),
 * así deshacer y rehacer funcionan como en Diseño. Lo que el motor rechazaría no entra: la operación devuelve la
 * causa y aquí se dice en un aviso. Borrar una escena ofrece deshacer.
 */

import { DURACION_CON_ACCION } from "../estado/avisos";
import { toast } from "../../../../components/toasterStore";
import { useRecorridosStore } from "../estado/useRecorridosStore";
import { useTableroStore } from "../estado/useTableroStore";
import { bloqueDePregunta } from "../modelo/compatibles";
import {
  agregarGraficoPropio,
  borrarEscena,
  cambiarGraficoPropio,
  duplicarEscena,
  editarEscena,
  editarEscenaCon,
  insertarEscena,
  insertarEscenaNueva,
  type EleccionDeEscena,
  moverEscena,
  quitarGraficoPropio,
  type ResultadoDeEdicion,
} from "../modelo/operacionesDeEscenas";
import { crearRecorrido } from "../modelo/operacionesDeRecorridos";
import type { Escena, Filtro, GraficoPropio, Pagina, Recorrido, Tablero, VariableDeFuente } from "../modelo/tipos";
import { escenasGrabadas, insertarAntesDelCierre } from "./grabarPaso";
import type { DatosParaProponer } from "./laminasDePartida";
import { conTitularDePartida, titularDeLosBloques, type TitularDeBloques } from "./titularDelBloque";

const deshacer = () => useTableroStore.getState().deshacer();

/** Aplica el resultado: el documento nuevo con un paso de deshacer, o el aviso con la causa si no se pudo. */
function aplicar(r: ResultadoDeEdicion): boolean {
  const { documento, editar } = useTableroStore.getState();
  if (r.causa) {
    toast.aviso(r.causa);
    return false;
  }
  if (!documento || r.documento === documento) return false;
  editar(r.documento);
  return true;
}

function conDocumento<T>(op: (doc: Tablero) => { documento: Tablero; valor: T }): T | null {
  const { documento, editar } = useTableroStore.getState();
  if (!documento) return null;
  const r = op(documento);
  if (r.documento !== documento) editar(r.documento);
  return r.valor;
}

/** Cambia la escena del paso y renueva su título de partida si cambian sus gráficos. Devuelve si el documento cambió. */
export function editarLaEscena(recorrido: string, paso: string, cambiar: (e: Escena) => Escena): boolean {
  const doc = useTableroStore.getState().documento;
  return doc ? aplicar(editarEscena(doc, recorrido, paso, (e) => conTitularDePartida(e, cambiar(e), titularDeLosBloques(doc)))) : false;
}

/**
 * Cambio en pleno arrastre (mover o agrandar una imagen o una forma): el documento cambia en cada movimiento para
 * que el escenario lo dibuje, pero solo el primero deja paso de deshacer; deshacer vuelve a antes del arrastre.
 */
export function editarLaEscenaAlArrastrar(recorrido: string, paso: string, cambiar: (e: Escena) => Escena, primero: boolean): void {
  const { documento, editar } = useTableroStore.getState();
  if (!documento) return;
  const r = editarEscena(documento, recorrido, paso, cambiar);
  if (!r.causa && r.documento !== documento) editar(r.documento, { historial: primero });
}

export function editarLaEscenaCon(recorrido: string, paso: string, cambiar: (e: Escena, r: Recorrido) => { escena: Escena; graficos?: GraficoPropio[] }): boolean {
  const doc = useTableroStore.getState().documento;
  return doc ? aplicar(editarEscenaCon(doc, recorrido, paso, cambiar)) : false;
}

// --- Guion -------------------------------------------------------------------------------------

/** Escena nueva después de la elegida, con lo que el analista eligió en "Agregar escena". Devuelve su id. */
export function escenaNueva(recorrido: string, despuesDe: string | null, titularDe: TitularDeBloques, eleccion: EleccionDeEscena): string | null {
  return conDocumento((doc) => {
    const r = insertarEscenaNueva(doc, recorrido, despuesDe, titularDe, eleccion);
    return { documento: r.documento, valor: r.id };
  });
}

export function copiarEscena(recorrido: string, id: string): string | null {
  return conDocumento((doc) => {
    const r = duplicarEscena(doc, recorrido, id);
    return { documento: r.documento, valor: r.id };
  });
}

/** Borra la escena; el aviso ofrece deshacer. Devuelve la escena que queda elegida. */
export function quitarEscena(recorrido: string, id: string, numero: number): string | null {
  const elegida = conDocumento((doc) => {
    const r = borrarEscena(doc, recorrido, id);
    return { documento: r.documento, valor: r.elegida };
  });
  toast.info(`Escena ${numero} borrada`, { accion: { label: "Deshacer", onSelect: deshacer }, duracion: DURACION_CON_ACCION });
  return elegida;
}

export function moverEscenaA(recorrido: string, id: string, hacia: number): void {
  const { documento, editar } = useTableroStore.getState();
  if (!documento) return;
  const siguiente = moverEscena(documento, recorrido, id, hacia);
  if (siguiente !== documento) editar(siguiente);
}

// --- Gráficos propios ----------------------------------------------------------------------------

/** Un gráfico propio nuevo en la escena, con la pregunta elegida y el tipo de partida de esa pregunta. */
export function graficoPropioNuevo(recorrido: string, paso: string, v: VariableDeFuente, territorial: string | null): string | null {
  const doc = useTableroStore.getState().documento;
  if (!doc) return null;
  const de = bloqueDePregunta(v, territorial);
  const r = agregarGraficoPropio(doc, recorrido, paso, { tipo: de.tipo, consulta: de.consulta, titulo: de.titulo });
  return aplicar(r) ? r.id : null;
}

export function graficoPropioCambiado(recorrido: string, id: string, cambios: Partial<Omit<GraficoPropio, "id">>): void {
  const { documento, editar } = useTableroStore.getState();
  if (!documento) return;
  const siguiente = cambiarGraficoPropio(documento, recorrido, id, cambios);
  if (siguiente !== documento) editar(siguiente);
}

export function graficoPropioQuitado(recorrido: string, paso: string, id: string): void {
  const doc = useTableroStore.getState().documento;
  if (doc) aplicar(quitarGraficoPropio(doc, recorrido, paso, id));
}

// --- Grabar escena desde Diseño o Vista previa -----------------------------------------------------

/** Lo que deja "Grabar escena": el recorrido (nuevo o el abierto), su nombre, la primera escena grabada y su número. */
export type EscenaGrabada = { recorrido: string; nombre: string; escena: string; numero: number; escenas: string[] };

/** `destino` que pide un recorrido nuevo para la escena. */
export const DESTINO_NUEVO = "nuevo";

/** El recorrido al que va la escena: el pedido, el abierto por última vez o el primero; `null` si hay que crear uno. */
export function destinoDeLaEscena(t: Pick<Tablero, "recorridos">, pedido: string | null, ultimo: string | null): Recorrido | null {
  if (pedido === DESTINO_NUEVO) return null;
  return t.recorridos.find((r) => r.id === pedido) ?? t.recorridos.find((r) => r.id === ultimo) ?? t.recorridos[0] ?? null;
}

/**
 * "Grabar escena": los bloques elegidos (uno o varios) y el filtro puesto pasan a ser una escena al final del
 * recorrido `destino` (por omisión, el abierto por última vez), antes de su cierre; sin recorridos o con
 * `DESTINO_NUEVO`, se crea uno. Un solo paso de deshacer.
 */
export function grabarEscena(pagina: Pagina, filtro: readonly Filtro[], ids: readonly string[], datos: DatosParaProponer, destino: string | null = null): EscenaGrabada | null {
  const ultimo = useRecorridosStore.getState().ultimoRecorrido;
  return conDocumento((doc0) => {
    let doc = doc0;
    let elegido = destinoDeLaEscena(doc, destino, ultimo);
    if (!elegido) {
      const nuevo = crearRecorrido(doc, {});
      doc = nuevo.documento;
      elegido = doc.recorridos.find((r) => r.id === nuevo.id) ?? null;
    }
    if (!elegido) return { documento: doc0, valor: null };
    const id = elegido.id;
    const nuevas = escenasGrabadas(doc, pagina, filtro, ids, datos);
    const pasosDe = (d: Tablero) => d.recorridos.find((r) => r.id === id)?.pasos ?? [];
    const insertadas = insertarAntesDelCierre(
      doc,
      pasosDe,
      nuevas.length,
      (d, k, despuesDe) => insertarEscena(d, id, nuevas[k], despuesDe),
      (d, paso, hacia) => moverEscena(d, id, paso, hacia),
    );
    doc = insertadas.documento;
    const escenas = insertadas.ids;
    const primera = escenas[0] ?? "";
    const final = doc.recorridos.find((r) => r.id === elegido?.id);
    const numero = final ? final.pasos.findIndex((p) => p.id === primera) + 1 : 0;
    return { documento: doc, valor: { recorrido: elegido.id, nombre: elegido.nombre, escena: primera, numero, escenas } };
  });
}
