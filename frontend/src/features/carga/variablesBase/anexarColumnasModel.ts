// Anexar columnas de otro archivo a una base (C-02 de la segunda pasada): el
// estado del panel lateral en un reducer, sus tres pasos y el motivo por el que
// "Anexar" sigue deshabilitado. El componente solo pinta y despacha.

import type { AnexarVista } from "../../../api/estudio";
import { formatoConteo, formatoConteoDe } from "../../../lib/formatoNumero";

export type PasoAnexar = "archivo" | "identificador" | "columnas";

export const PASOS_ANEXAR: readonly { id: PasoAnexar; rotulo: string }[] = [
  { id: "archivo", rotulo: "Archivo" },
  { id: "identificador", rotulo: "Identificador común" },
  { id: "columnas", rotulo: "Columnas" },
];

export type EstadoAnexar = {
  archivoId: string;
  vista: AnexarVista | null;
  clave: string;
  elegidas: string[];
  ocupado: "" | "leyendo" | "anexando";
  mensaje: { ok: boolean; texto: string } | null;
};

export const ANEXAR_INICIAL: EstadoAnexar = {
  archivoId: "",
  vista: null,
  clave: "",
  elegidas: [],
  ocupado: "",
  mensaje: null,
};

export type AccionAnexar =
  | { tipo: "leyendo" }
  | { tipo: "leido"; archivoId: string; vista: AnexarVista }
  | { tipo: "anexando" }
  | { tipo: "anexadas"; texto: string }
  | { tipo: "fallo"; texto: string }
  | { tipo: "clave"; clave: string }
  | { tipo: "alternar"; nombre: string }
  | { tipo: "otro-archivo" };

/** Al leer el archivo se proponen las columnas nuevas con datos; las vacías y las que la base ya tiene, no. */
export function columnasPropuestas(vista: AnexarVista): string[] {
  return vista.columnas.filter((c) => !c.ya_en_la_base && c.n_con_dato > 0).map((c) => c.nombre);
}

export function reducirAnexar(e: EstadoAnexar, a: AccionAnexar): EstadoAnexar {
  switch (a.tipo) {
    case "leyendo":
      return { ...e, ocupado: "leyendo", mensaje: null };
    case "leido":
      return {
        ...e,
        ocupado: "",
        archivoId: a.archivoId,
        vista: a.vista,
        clave: a.vista.claves[0]?.clave ?? "",
        elegidas: columnasPropuestas(a.vista),
      };
    case "anexando":
      return { ...e, ocupado: "anexando", mensaje: null };
    case "anexadas":
      // Vuelve al primer paso: las anexadas ya están en la tabla, en "Por incorporar".
      return { ...ANEXAR_INICIAL, mensaje: { ok: true, texto: a.texto } };
    case "fallo":
      return { ...e, ocupado: "", mensaje: { ok: false, texto: a.texto } };
    case "clave":
      return { ...e, clave: a.clave };
    case "alternar": {
      const columna = e.vista?.columnas.find((c) => c.nombre === a.nombre);
      if (!columna || columna.ya_en_la_base) return e;
      const elegidas = e.elegidas.includes(a.nombre) ? e.elegidas.filter((n) => n !== a.nombre) : [...e.elegidas, a.nombre];
      return { ...e, elegidas };
    }
    case "otro-archivo":
      return { ...ANEXAR_INICIAL };
  }
}

/** Por qué "Anexar" no se puede pulsar todavía; `null` si se puede. */
export function motivoDeAnexar(e: EstadoAnexar): string | null {
  if (e.ocupado === "leyendo") return "Leyendo el archivo.";
  if (!e.vista) return "Elige el archivo con las columnas.";
  if (!e.vista.claves.length) return "El archivo no comparte un identificador con la base.";
  if (!e.clave) return "Elige el identificador común.";
  if (!e.elegidas.length) return "Elige al menos una columna.";
  return null;
}

export function pasosDeAnexar(e: EstadoAnexar): Record<PasoAnexar, "hecho" | "actual" | "pendiente"> {
  if (!e.vista) return { archivo: "actual", identificador: "pendiente", columnas: "pendiente" };
  if (!e.clave) return { archivo: "hecho", identificador: "actual", columnas: "pendiente" };
  return { archivo: "hecho", identificador: "hecho", columnas: e.elegidas.length ? "hecho" : "actual" };
}

/** "Anexar 3 columnas"; sin elegidas, solo "Anexar". */
export function rotuloDeAnexar(n: number): string {
  return n > 0 ? `Anexar ${formatoConteoDe(n, "columna", "columnas")}` : "Anexar";
}

/** "Coinciden 950 de 1,000 casos de la base", con los repetidos del archivo si los hay. */
export function textoDeCoincidencia(k: AnexarVista["claves"][number]): string {
  const base = `Coinciden ${formatoConteo(k.n_coinciden)} de ${formatoConteoDe(k.n_base, "caso", "casos")} de la base.`;
  if (!k.repetidas_en_archivo) return base;
  return `${base} ${formatoConteoDe(k.repetidas_en_archivo, "identificador repetido", "identificadores repetidos")} en el archivo; se usa la primera fila.`;
}

/** Lo que se ve de cada columna del archivo. */
export function detalleDeColumna(c: AnexarVista["columnas"][number]): string {
  if (c.ya_en_la_base) return "La base ya la tiene";
  if (c.n_con_dato === 0) return "Sin datos";
  return `${formatoConteoDe(c.n_valores, "valor", "valores")}, ${formatoConteo(c.n_con_dato)} con dato`;
}

export function textoAnexadas(n: number, r: { n_base: number; n_con_dato: number }): string {
  const cuales = n === 1 ? "Columna anexada" : `${formatoConteo(n)} columnas anexadas`;
  return `${cuales}: ${formatoConteo(r.n_con_dato)} de ${formatoConteoDe(r.n_base, "caso", "casos")} tienen dato. Ya están en "Por incorporar".`;
}
