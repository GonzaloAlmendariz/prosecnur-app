// "Generar y subir a Drive" (ADR 0155 §3, etapa 7): qué se le dice al analista cuando Drive falla. Cada error del
// backend trae su causa en el mensaje; aquí solo se decide qué acción la resuelve.

import { ApiError } from "../../../api/core";
import { splitErrorDetail } from "../../../components/errorPresentation";

/** La acción que resuelve el fallo: conectar o reconectar Google, o llenar el nombre del estudio en la Ficha. */
export type ArregloDeDrive = "conectar-google" | "reconectar-google" | "ficha" | null;

export type FalloDeDrive = { texto: string; arreglo: ArregloDeDrive };

const ARREGLO_POR_CODIGO: Readonly<Record<string, ArregloDeDrive>> = {
  E_DRIVE_SIN_GOOGLE: "conectar-google",
  E_DRIVE_SCOPE: "reconectar-google",
  E_COLLECTION_TELEFONICA_DRIVE_SIN_ESTUDIO: "ficha",
};

export const ROTULO_DEL_ARREGLO: Readonly<Record<Exclude<ArregloDeDrive, null>, string>> = {
  "conectar-google": "Conectar Google",
  "reconectar-google": "Reconectar Google",
  ficha: "Abrir la Ficha del estudio",
};

/** El mensaje de ApiError lleva el código al final; se quita con el separador del kit para leerlo. */
function sinCodigo(mensaje: string): string {
  return splitErrorDetail(mensaje).message.trim();
}

export function falloDeDrive(e: unknown, porDefecto = "No se pudo subir a Drive."): FalloDeDrive {
  if (e instanceof ApiError) {
    const texto = sinCodigo(e.message) || porDefecto;
    const arreglo = ARREGLO_POR_CODIGO[e.code] ?? null;
    // El 502 de Google trae la respuesta cruda ("Drive respondió HTTP 500: ..."): se dice qué no se pudo hacer.
    return { texto: e.code === "E_COLLECTION_TELEFONICA_DRIVE" ? `No se pudo subir a Drive. ${texto}` : texto, arreglo };
  }
  return { texto: e instanceof Error && e.message ? sinCodigo(e.message) : porDefecto, arreglo: null };
}

/** "Barrido: creada (120 filas)"; una pestaña que ya estaba no se toca. */
export function lineaDeHoja(h: { hoja: string; accion: "sembrada" | "respetada"; filas: number }): string {
  if (h.accion === "respetada") return `${h.hoja}: ya existía, sin tocar`;
  return `${h.hoja}: creada${h.filas ? ` (${h.filas.toLocaleString("es-PE")} ${h.filas === 1 ? "fila" : "filas"})` : ""}`;
}
