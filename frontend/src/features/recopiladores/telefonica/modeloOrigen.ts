// Origen de la campaña telefónica (ADR 0155 §4): el catálogo de Status agrupado por
// clase y la lista de operadores. Funciones puras; la vista sólo pinta y guarda con
// el PUT de la configuración, que conserva el orden del catálogo, la clase y la definición
// de cada status (collection_campaigns_telefonica.R). Ese PUT reemplaza el catálogo entero:
// toda función que lo rearma copia los cuatro campos, o la primera edición borra lo demás.

import {
  DEFINICION_DE_STATUS_MAX,
  type ClaseDeStatus,
  type DefinicionEstandar,
  type StatusDelBarrido,
} from "../../../api/materialTelefonica";

/** Las cinco clases en el orden del prototipo aprobado. */
export const CLASES_DE_STATUS: readonly ClaseDeStatus[] = ["efectiva", "pendiente", "no_contacto", "rechazo", "invalido"];

export const ROTULO_DE_CLASE: Readonly<Record<ClaseDeStatus, string>> = {
  efectiva: "Efectiva",
  pendiente: "Pendiente",
  no_contacto: "No contacto",
  rechazo: "Rechazo",
  invalido: "Inválido",
};

/** Cómo cuenta Monitoreo cada clase (CLDESC del prototipo). */
export const DESCRIPCION_DE_CLASE: Readonly<Record<ClaseDeStatus, string>> = {
  efectiva: "Cuenta como encuesta lograda",
  pendiente: "El caso sigue abierto",
  no_contacto: "Se intentó y no hubo contacto",
  rechazo: "Hubo contacto y no quiso",
  invalido: "El caso no sirve para el estudio",
};

const PREFIJO_COLUMNA = "clase:";

/** El id de la columna de una clase como destino del arrastre. */
export const idDeColumna = (clase: ClaseDeStatus): string => `${PREFIJO_COLUMNA}${clase}`;

/** La clase de un destino del arrastre: la columna misma o la de la tarjeta sobre la que se suelta. */
export function claseDelDestino(destino: string, catalogo: readonly StatusDelBarrido[]): ClaseDeStatus | null {
  if (destino.startsWith(PREFIJO_COLUMNA)) {
    const c = destino.slice(PREFIJO_COLUMNA.length) as ClaseDeStatus;
    return CLASES_DE_STATUS.includes(c) ? c : null;
  }
  return catalogo.find((s) => s.codigo === destino)?.clase ?? null;
}

export type StatusEnColumna = StatusDelBarrido & { orden: number };

/** Cada clase con sus status y el número de orden en la lista completa (1 en adelante). */
export function agruparPorClase(catalogo: readonly StatusDelBarrido[]): Record<ClaseDeStatus, StatusEnColumna[]> {
  const grupos: Record<ClaseDeStatus, StatusEnColumna[]> = { efectiva: [], pendiente: [], no_contacto: [], rechazo: [], invalido: [] };
  catalogo.forEach((s, i) => { grupos[s.clase].push({ ...s, orden: i + 1 }); });
  return grupos;
}

/**
 * El catálogo con un status en otra clase; el orden de la lista no cambia. Devuelve
 * `null` si no hay nada que guardar (código desconocido o misma clase).
 */
export function moverDeClase(catalogo: readonly StatusDelBarrido[], codigo: string, clase: ClaseDeStatus): StatusDelBarrido[] | null {
  const actual = catalogo.find((s) => s.codigo === codigo);
  if (!actual || actual.clase === clase) return null;
  return catalogo.map((s) => copiaDeStatus(s, s.codigo === codigo ? { clase } : {}));
}

// Solo los cuatro campos del contrato: lo que agrega la vista (`orden`) no viaja al PUT.
function copiaDeStatus(s: StatusDelBarrido, cambio: Partial<Pick<StatusDelBarrido, "clase" | "definicion">>): StatusDelBarrido {
  return { codigo: s.codigo, status: s.status, clase: cambio.clase ?? s.clase, definicion: cambio.definicion ?? s.definicion };
}

// ---- Definición de cada status ------------------------------------------------------------------------------

/** El aviso de una definición demasiado larga, o `null` si cabe. */
export function avisoDeDefinicion(texto: string): string | null {
  const sobran = texto.trim().length - DEFINICION_DE_STATUS_MAX;
  if (sobran <= 0) return null;
  return `${sobran === 1 ? "Sobra 1 carácter" : `Sobran ${sobran} caracteres`}: la definición admite hasta ${DEFINICION_DE_STATUS_MAX}.`;
}

export type CambioDeDefinicion = { catalogo: StatusDelBarrido[] } | { error: string } | null;

/**
 * El catálogo con la definición de un status, recortada. `null` si no hay nada que
 * guardar (código desconocido o el mismo texto); `error` si pasa del límite de R.
 */
export function definirStatus(catalogo: readonly StatusDelBarrido[], codigo: string, texto: string): CambioDeDefinicion {
  const actual = catalogo.find((s) => s.codigo === codigo);
  const definicion = texto.trim();
  if (!actual || actual.definicion === definicion) return null;
  const error = avisoDeDefinicion(definicion);
  if (error) return { error };
  return { catalogo: catalogo.map((s) => copiaDeStatus(s, s.codigo === codigo ? { definicion } : {})) };
}

const indicePorCodigo = (estandar: readonly DefinicionEstandar[]) => new Map(estandar.map((d) => [d.codigo, d.definicion]));

/** Cuántos status sin definición tienen una estándar para su código. */
export function porCompletarConEstandar(catalogo: readonly StatusDelBarrido[], estandar: readonly DefinicionEstandar[]): number {
  const indice = indicePorCodigo(estandar);
  return catalogo.filter((s) => !s.definicion && Boolean(indice.get(s.codigo))).length;
}

/**
 * El catálogo con la definición estándar en cada status vacío cuyo código la tiene. Se
 * empareja por código, nunca por la etiqueta, y lo escrito no se toca. `null` si no hay
 * nada que completar.
 */
export function completarConEstandar(catalogo: readonly StatusDelBarrido[], estandar: readonly DefinicionEstandar[]): StatusDelBarrido[] | null {
  if (!porCompletarConEstandar(catalogo, estandar)) return null;
  const indice = indicePorCodigo(estandar);
  return catalogo.map((s) => copiaDeStatus(s, s.definicion ? {} : { definicion: indice.get(s.codigo) ?? "" }));
}

// ---- Operadores ---------------------------------------------------------------------------------------------

const clave = (nombre: string) => nombre.trim().toLocaleLowerCase("es");

export type ResultadoDeLista = { lista: string[] } | { error: string };

export function agregarOperador(lista: readonly string[], nombre: string): ResultadoDeLista {
  const n = nombre.trim();
  if (!n) return { error: "Falta el nombre del operador." };
  if (lista.some((x) => clave(x) === clave(n))) return { error: `"${n}" ya está en la lista.` };
  return { lista: [...lista, n] };
}

export function renombrarOperador(lista: readonly string[], actual: string, nombre: string): ResultadoDeLista {
  const n = nombre.trim();
  if (!n) return { error: "Falta el nombre del operador." };
  if (!lista.includes(actual)) return { error: `"${actual}" ya no está en la lista.` };
  if (lista.some((x) => x !== actual && clave(x) === clave(n))) return { error: `"${n}" ya está en la lista.` };
  return { lista: lista.map((x) => (x === actual ? n : x)) };
}

export function quitarOperador(lista: readonly string[], nombre: string): string[] {
  return lista.filter((x) => x !== nombre);
}
