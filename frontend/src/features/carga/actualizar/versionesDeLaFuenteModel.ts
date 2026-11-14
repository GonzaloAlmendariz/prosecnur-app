// C-10: lo que se ve bajo la zona de "Actualizar" mientras se elige el archivo:
// la versión que tiene hoy la base y, si el motor guardó una copia legible, la
// anterior a la que se puede volver. El motor guarda una sola copia: no hay
// historial de versiones que listar, y no se inventa.

import type { RespaldoDeActualizacion } from "../../../api/cargaActualizar";
import { formatoConteoDe } from "../../../lib/formatoNumero";
import type { BaseDeLaColeccion } from "../pestanas/bases/basesModel";
import { importedAtLabel } from "../surveymonkey/smBasesModel";

export type DatoDeVersion = { rotulo: string; valor: string; esArchivo?: boolean };

function texto(valor: unknown): string {
  const limpio = String(valor ?? "").trim();
  return limpio === "NA" ? "" : limpio;
}

/** Archivo, fecha de carga, respuestas y columnas de la versión actual; solo los datos que el motor publica. */
export function datosDeVersionActual(fila: Pick<BaseDeLaColeccion, "base" | "fuentes" | "respuestas" | "columnas">): DatoDeVersion[] {
  const fuente = fila.fuentes.length === 1 ? fila.fuentes[0] : null;
  const archivo = texto(fila.base?.data_file_name) || (fuente?.esArchivo ? fuente.titulo : "");
  const fecha = texto(fila.base?.imported_at);
  const datos: DatoDeVersion[] = [];
  if (archivo) datos.push({ rotulo: "Archivo", valor: archivo, esArchivo: true });
  if (fecha) datos.push({ rotulo: "Cargada", valor: importedAtLabel(fecha) });
  if (fila.respuestas !== null) datos.push({ rotulo: "Respuestas", valor: formatoConteoDe(fila.respuestas, "respuesta") });
  if (fila.columnas !== null) datos.push({ rotulo: "Columnas", valor: formatoConteoDe(fila.columnas, "columna") });
  return datos;
}

/** La copia anterior, si se puede leer; `null` sin copia o con copia dañada (esa causa la dice `lineaDeRespaldo`). */
export function datosDeVersionAnterior(r: RespaldoDeActualizacion | null): DatoDeVersion[] | null {
  if (!r || !r.legible) return null;
  const datos: DatoDeVersion[] = [];
  if (texto(r.archivo)) datos.push({ rotulo: "Archivo", valor: texto(r.archivo), esArchivo: true });
  if (texto(r.creadoEn)) datos.push({ rotulo: "Guardada", valor: importedAtLabel(texto(r.creadoEn)) });
  if (r.nFilas !== null) datos.push({ rotulo: "Respuestas", valor: formatoConteoDe(r.nFilas, "respuesta") });
  return datos;
}
