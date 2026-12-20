/**
 * Acciones del editor de Recorridos sobre el documento abierto: cada una aplica una
 * operación pura de `modelo/operacionesDeRecorridos.ts` con `editarDocumento`, que deja
 * un paso de deshacer y entra al guardado por lotes del tablero. Devuelven el id que la
 * vista tiene que abrir después (el recorrido nuevo, la lámina que queda elegida).
 */

import { editarDocumento } from "../datos/editarDocumento";
import { useTableroStore } from "../estado/useTableroStore";
import {
  borrarLamina,
  borrarRecorrido,
  cambiarCreditos,
  cambiarEstilo,
  cambiarForma,
  cambiarPaleta,
  cambiarMaqueta,
  cambiarPatron,
  crearRecorrido,
  duplicarLamina,
  duplicarRecorrido,
  editarLamina,
  insertarLamina,
  moverLamina,
  renombrarRecorrido,
  type CambiosDeLamina,
} from "../modelo/operacionesDeRecorridos";
import { useRecorridosStore } from "../estado/useRecorridosStore";
import type { FormaRecorrido } from "../modelo/formasDeRecorrido";
import type { Anotacion, EstiloRecorrido, Filtro, Maqueta, Pagina, PaletaRecorrido, Paso, PatronDeLamina, Recorrido, Tablero, TipoAnotacion } from "../modelo/tipos";
import { idDeRecorrido, idsDeRecorridos } from "../modelo/operacionesDeRecorridos";
import { insertarAntesDelCierre, pasosGrabados } from "./grabarPaso";
import { completarPaso, laminaDePartida, textoDePartida, titularDePartida, type DatosParaProponer } from "./laminasDePartida";

/** Corre una operación que además devuelve un id; el documento solo cambia si hay uno abierto. */
function conId<T>(op: (doc: Tablero) => { documento: Tablero; valor: T }): T | null {
  const { documento, editar } = useTableroStore.getState();
  if (!documento) return null;
  const r = op(documento);
  editar(r.documento);
  return r.valor;
}

/** Un recorrido nuevo, en blanco: solo su portada (R1). */
export function nuevoRecorrido(datos: DatosParaProponer, formato?: { nombre?: string; forma?: FormaRecorrido; estilo: EstiloRecorrido; paleta?: PaletaRecorrido }, porEncargoDe?: string): string | null {
  return conId((doc) => {
    const pasos = [laminaDePartida(doc, "portada", datos)];
    const creado = crearRecorrido(doc, { nombre: formato?.nombre, pasos, estilo: formato?.estilo });
    const conPaleta = formato?.paleta ? cambiarPaleta(creado.documento, creado.id, formato.paleta) : creado.documento;
    const conForma = formato?.forma ? cambiarForma(conPaleta, creado.id, formato.forma) : conPaleta;
    // "Por encargo de" nace con el cliente de la Ficha del estudio, como en el Dashboard; se puede cambiar o borrar.
    const encargo = porEncargoDe?.trim();
    const documento = encargo ? cambiarCreditos(conForma, creado.id, { por_encargo_de: encargo }) : conForma;
    return { documento, valor: creado.id };
  });
}

export const titularRecorrido = (id: string, nombre: string) => editarDocumento((d) => renombrarRecorrido(d, id, nombre));

export const copiarRecorrido = (id: string) =>
  conId((doc) => {
    const r = duplicarRecorrido(doc, id);
    return { documento: r.documento, valor: r.id };
  });

export const quitarRecorrido = (id: string) =>
  conId((doc) => {
    const r = borrarRecorrido(doc, id);
    return { documento: r.documento, valor: r.abierto };
  });

export const estiloRecorrido = (id: string, estilo: EstiloRecorrido) => editarDocumento((d) => cambiarEstilo(d, id, estilo));

export const creditosRecorrido = (id: string, cambios: { elaborado_por?: string | null; por_encargo_de?: string | null }) => editarDocumento((d) => cambiarCreditos(d, id, cambios));

export const formaRecorrido = (id: string, forma: FormaRecorrido) => editarDocumento((d) => cambiarForma(d, id, forma));

export const paletaRecorrido = (id: string, paleta: PaletaRecorrido) => editarDocumento((d) => cambiarPaleta(d, id, paleta));

export const patronRecorrido = (id: string, cambios: Partial<PatronDeLamina>) => editarDocumento((d) => cambiarPatron(d, id, cambios));

/** Una lámina nueva de la maqueta, después de `despuesDe`. Devuelve su id. */
export function laminaNueva(recorrido: string, maqueta: Maqueta, datos: DatosParaProponer, despuesDe: string | null, base: Partial<Paso> = {}): string | null {
  return conId((doc) => {
    const r0 = doc.recorridos.find((r) => r.id === recorrido);
    const previa = r0?.pasos.find((p) => p.id === despuesDe);
    const texto = maqueta === "texto" && r0 ? textoDePartida(r0, despuesDe) : {};
    const paso = laminaDePartida(doc, maqueta, datos, { pagina: previa?.pagina ?? null, filtro: MAQUETA_CON_FILTRO(maqueta) ? previa?.filtro ?? [] : [], ...texto, ...base });
    const r = insertarLamina(doc, recorrido, paso, despuesDe);
    return { documento: r.documento, valor: r.id };
  });
}

const MAQUETA_CON_FILTRO = (m: Maqueta) => m !== "portada" && m !== "separador" && m !== "cierre" && m !== "texto" && m !== "imagen" && m !== "metodologia";

export const copiarLamina = (recorrido: string, id: string) =>
  conId((doc) => {
    const r = duplicarLamina(doc, recorrido, id);
    return { documento: r.documento, valor: r.id };
  });

export const quitarLamina = (recorrido: string, id: string) =>
  conId((doc) => {
    const r = borrarLamina(doc, recorrido, id);
    return { documento: r.documento, valor: r.elegida };
  });

export const moverLaminaA = (recorrido: string, id: string, hacia: number) => editarDocumento((d) => moverLamina(d, recorrido, id, hacia));

export const cambiarLamina = (recorrido: string, id: string, cambios: CambiosDeLamina) => editarDocumento((d) => editarLamina(d, recorrido, id, cambios));

/**
 * Cambia la maqueta y completa la fuente que pide la nueva. Si el titular era el de
 * partida de la maqueta anterior, toma el de la nueva; uno escrito por el analista se queda.
 */
export function maquetaDeLamina(recorrido: string, id: string, maqueta: Maqueta, datos: DatosParaProponer): void {
  editarDocumento((doc) => {
    const actual = doc.recorridos.find((r) => r.id === recorrido)?.pasos.find((p) => p.id === id);
    if (!actual) return doc;
    const dePartida = actual.titular.trim() === "" || actual.titular === titularDePartida(doc, actual, datos);
    return cambiarMaqueta(doc, recorrido, id, maqueta, (p) => {
      const completo = completarPaso(doc, p, datos);
      return dePartida ? { ...completo, titular: titularDePartida(doc, completo, datos) } : completo;
    });
  });
}

/** Cambia la fuente (el bloque) de la lámina y completa lo que la maqueta pide con ella. */
export function fuenteDeLamina(recorrido: string, id: string, cambios: CambiosDeLamina, datos: DatosParaProponer): void {
  editarDocumento((doc) => {
    const actual = doc.recorridos.find((r) => r.id === recorrido)?.pasos.find((p) => p.id === id);
    if (!actual) return doc;
    const dePartida = actual.titular.trim() === "" || actual.titular === titularDePartida(doc, actual, datos);
    const completo = completarPaso(doc, { ...actual, ...cambios }, datos);
    return editarLamina(doc, recorrido, id, dePartida ? { ...completo, titular: titularDePartida(doc, completo, datos) } : completo);
  });
}

/** Lo que deja "Grabar paso": el recorrido (nuevo o el abierto), su nombre, la primera lámina grabada y su número. */
export type PasoGrabado = { recorrido: string; nombre: string; lamina: string; numero: number };

/**
 * "Grabar paso": la vista actual (página, filtro y bloque elegido) se agrega como lámina al
 * final del recorrido abierto por última vez; sin recorridos, se crea uno. Un solo paso de
 * deshacer.
 */
export function grabarPaso(pagina: Pagina, filtro: readonly Filtro[], foco: string | null, datos: DatosParaProponer): PasoGrabado | null {
  const ultimo = useRecorridosStore.getState().ultimoRecorrido;
  return conId((doc0) => {
    let doc = doc0;
    let destino: Recorrido | null = doc.recorridos.find((r) => r.id === ultimo) ?? doc.recorridos[0] ?? null;
    if (!destino) {
      const nuevo = crearRecorrido(doc, {});
      doc = nuevo.documento;
      destino = doc.recorridos.find((r) => r.id === nuevo.id) ?? null;
    }
    if (!destino) return { documento: doc0, valor: null };
    const pasos = pasosGrabados(doc, pagina, filtro, foco, datos);
    const id = destino.id;
    const insertadas = insertarAntesDelCierre(
      doc,
      (d) => d.recorridos.find((r) => r.id === id)?.pasos ?? [],
      pasos.length,
      (d, k, despuesDe) => insertarLamina(d, id, pasos[k], despuesDe),
      (d, paso, hacia) => moverLamina(d, id, paso, hacia),
    );
    doc = insertadas.documento;
    const primera = insertadas.ids[0] ?? "";
    const final = doc.recorridos.find((r) => r.id === destino?.id);
    const numero = final ? final.pasos.findIndex((p) => p.id === primera) + 1 : 0;
    return { documento: doc, valor: { recorrido: destino.id, nombre: destino.nombre, lamina: primera, numero } };
  });
}

/** Una anotación nueva en la lámina, anclada a `ancla` (y a `hasta` en un corchete). Devuelve su id. */
export function anotacionNueva(recorrido: string, paso: string, tipo: TipoAnotacion, ancla: string, hasta: string | null, lado: Anotacion["lado"]): string | null {
  return conId((doc) => {
    const actual = doc.recorridos.find((r) => r.id === recorrido)?.pasos.find((p) => p.id === paso);
    if (!actual) return { documento: doc, valor: null };
    const id = idDeRecorrido("a", idsDeRecorridos(doc));
    const a: Anotacion = { id, tipo, ancla, ancla_fin: tipo === "corchete" ? hasta : null, lado, nota: "", dx: 0, dy: 0 };
    return { documento: editarLamina(doc, recorrido, paso, { anotaciones: [...actual.anotaciones, a] }), valor: id };
  });
}

/** Cambia campos de una anotación de la lámina. */
export function cambiarAnotacion(recorrido: string, paso: string, id: string, cambios: Partial<Omit<Anotacion, "id">>): void {
  editarDocumento((doc) => {
    const actual = doc.recorridos.find((r) => r.id === recorrido)?.pasos.find((p) => p.id === paso);
    if (!actual) return doc;
    return editarLamina(doc, recorrido, paso, { anotaciones: actual.anotaciones.map((a) => (a.id === id ? { ...a, ...cambios } : a)) });
  });
}

export function quitarAnotacion(recorrido: string, paso: string, id: string): void {
  editarDocumento((doc) => {
    const actual = doc.recorridos.find((r) => r.id === recorrido)?.pasos.find((p) => p.id === paso);
    if (!actual) return doc;
    return editarLamina(doc, recorrido, paso, { anotaciones: actual.anotaciones.filter((a) => a.id !== id) });
  });
}
