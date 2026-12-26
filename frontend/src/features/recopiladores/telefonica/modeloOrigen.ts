// Origen de la campaña telefónica (ADR 0155 §4): el catálogo de estados agrupado por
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

/** Cada clase con sus estados y el número de orden en la lista completa (1 en adelante). */
export function agruparPorClase(catalogo: readonly StatusDelBarrido[]): Record<ClaseDeStatus, StatusEnColumna[]> {
  const grupos: Record<ClaseDeStatus, StatusEnColumna[]> = { efectiva: [], pendiente: [], no_contacto: [], rechazo: [], invalido: [] };
  catalogo.forEach((s, i) => { grupos[s.clase].push({ ...s, orden: i + 1 }); });
  return grupos;
}

/**
 * El catálogo con un estado en otra clase; el orden de la lista no cambia. Devuelve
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

// ---- Definición de cada estado ------------------------------------------------------------------------------

/** El aviso de una definición demasiado larga, o `null` si cabe. */
export function avisoDeDefinicion(texto: string): string | null {
  const sobran = texto.trim().length - DEFINICION_DE_STATUS_MAX;
  if (sobran <= 0) return null;
  return `${sobran === 1 ? "Sobra 1 carácter" : `Sobran ${sobran} caracteres`}: la definición admite hasta ${DEFINICION_DE_STATUS_MAX}.`;
}

export type CambioDeDefinicion = { catalogo: StatusDelBarrido[] } | { error: string } | null;

/**
 * El catálogo con la definición de un estado, recortada. `null` si no hay nada que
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

/** Cuántos estados sin definición tienen una estándar para su código. */
export function porCompletarConEstandar(catalogo: readonly StatusDelBarrido[], estandar: readonly DefinicionEstandar[]): number {
  const indice = indicePorCodigo(estandar);
  return catalogo.filter((s) => !s.definicion && Boolean(indice.get(s.codigo))).length;
}

/**
 * El catálogo con la definición estándar en cada estado vacío cuyo código la tiene. Se
 * empareja por código, nunca por la etiqueta, y lo escrito no se toca. `null` si no hay
 * nada que completar.
 */
export function completarConEstandar(catalogo: readonly StatusDelBarrido[], estandar: readonly DefinicionEstandar[]): StatusDelBarrido[] | null {
  if (!porCompletarConEstandar(catalogo, estandar)) return null;
  const indice = indicePorCodigo(estandar);
  return catalogo.map((s) => copiaDeStatus(s, s.definicion ? {} : { definicion: indice.get(s.codigo) ?? "" }));
}

// ---- Guardado en cola --------------------------------------------------------------------------------------
// El PUT lleva la revisión leída: dos a la vez se pisarían. Lo que se confirma mientras uno viaja espera en la
// cola y sale en el siguiente, ya con la revisión nueva. La cola guarda operaciones y no catálogos: se aplican
// sobre el catálogo que devolvió R, así que un PUT rechazado no arrastra su cambio al siguiente, y lo que
// esperaba detrás de él (que nunca se envió) sigue en la cola.

export type OperacionDeStatus =
  | { tipo: "clase"; codigo: string; clase: ClaseDeStatus }
  | { tipo: "definicion"; codigo: string; texto: string }
  | { tipo: "estandar"; estandar: readonly DefinicionEstandar[] };

function aplicarOperacion(catalogo: StatusDelBarrido[], op: OperacionDeStatus): StatusDelBarrido[] {
  if (op.tipo === "clase") return moverDeClase(catalogo, op.codigo, op.clase) ?? catalogo;
  if (op.tipo === "estandar") return completarConEstandar(catalogo, op.estandar) ?? catalogo;
  const cambio = definirStatus(catalogo, op.codigo, op.texto);
  return cambio && "catalogo" in cambio ? cambio.catalogo : catalogo;
}

/** El catálogo con las operaciones aplicadas en orden. Cada una es idempotente: aplicarla dos veces no cambia nada. */
export function aplicarOperaciones(catalogo: readonly StatusDelBarrido[], ops: readonly OperacionDeStatus[]): StatusDelBarrido[] {
  return ops.reduce(aplicarOperacion, [...catalogo]);
}

/** Si dos catálogos dicen lo mismo, campo por campo y en el mismo orden. */
export function mismoCatalogo(a: readonly StatusDelBarrido[], b: readonly StatusDelBarrido[]): boolean {
  return a.length === b.length && a.every((s, i) => {
    const o = b[i];
    return s.codigo === o.codigo && s.status === o.status && s.clase === o.clase && s.definicion === o.definicion;
  });
}

export type EstadoDelTablero = {
  /** El estado con el editor abierto. */
  abierto: string | null;
  /** Las operaciones del PUT que viaja; `null` si no hay ninguno. */
  enVuelo: readonly OperacionDeStatus[] | null;
  /** Lo confirmado que todavía no salió. */
  cola: readonly OperacionDeStatus[];
  /** Por código, cada definición que R rechazó y por qué: la tarjeta la conserva hasta guardarla o descartarla. */
  rechazos: Readonly<Record<string, DefinicionRechazada>>;
};

/** El texto escrito y la causa que dio R; la causa se guarda aquí porque el siguiente guardado borra el error. */
export type DefinicionRechazada = { texto: string; causa: string };

export type AccionDelTablero =
  | { tipo: "abrir"; codigo: string | null }
  | { tipo: "encolar"; operacion: OperacionDeStatus }
  /** Las operaciones exactas que salieron en el PUT: solo esas dejan la cola. */
  | { tipo: "enviar"; operaciones: readonly OperacionDeStatus[] }
  | { tipo: "guardado" }
  | { tipo: "rechazado"; causa: string }
  /** Se suelta el texto rechazado de un status (Escape, o se confirma lo que ya guardó R). */
  | { tipo: "descartar"; codigo: string };

export const TABLERO_INICIAL: EstadoDelTablero = { abierto: null, enVuelo: null, cola: [], rechazos: {} };

type Rechazos = EstadoDelTablero["rechazos"];

function sinRechazo(rechazos: Rechazos, codigo: string): Rechazos {
  if (!(codigo in rechazos)) return rechazos;
  const resto = { ...rechazos };
  delete resto[codigo];
  return resto;
}

export function tableroDeStatus(estado: EstadoDelTablero, accion: AccionDelTablero): EstadoDelTablero {
  switch (accion.tipo) {
    case "abrir":
      return { ...estado, abierto: accion.codigo };
    case "encolar": {
      const op = accion.operacion;
      return { ...estado, cola: [...estado.cola, op], rechazos: op.tipo === "definicion" ? sinRechazo(estado.rechazos, op.codigo) : estado.rechazos };
    }
    case "enviar":
      if (estado.enVuelo || !accion.operaciones.length) return estado;
      return { ...estado, enVuelo: accion.operaciones, cola: estado.cola.filter((op) => !accion.operaciones.includes(op)) };
    case "guardado":
      return { ...estado, enVuelo: null };
    case "descartar":
      return { ...estado, rechazos: sinRechazo(estado.rechazos, accion.codigo) };
    case "rechazado": {
      // R no guardó lo que viajaba. Un cambio de clase se ve volver a su columna junto al error; cada
      // definición queda en su tarjeta como texto sin guardar, salvo que la cola ya traiga otra más nueva
      // del mismo status. La cola no se toca: nunca salió y sale con la revisión que se releyó.
      const pendientes = new Set(estado.cola.flatMap((op) => (op.tipo === "definicion" ? [op.codigo] : [])));
      const rechazos: Record<string, DefinicionRechazada> = { ...estado.rechazos };
      let ultima: string | null = null;
      for (const op of estado.enVuelo ?? []) {
        if (op.tipo !== "definicion" || pendientes.has(op.codigo)) continue;
        rechazos[op.codigo] = { texto: op.texto, causa: accion.causa };
        ultima = op.codigo;
      }
      // Se abre la última solo si no hay otro editor abierto: abrirla cerraría uno con texto sin confirmar.
      return { ...estado, abierto: estado.abierto ?? ultima, enVuelo: null, rechazos };
    }
  }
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
