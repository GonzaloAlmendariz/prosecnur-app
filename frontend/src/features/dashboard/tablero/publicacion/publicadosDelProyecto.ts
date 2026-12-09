/**
 * Publicados > Paquetes: une lo que se armó en esta sesión con la lista del motor (`GET /publicados`), que también
 * lee los zip y HTML que siguen en Entregables/Dashboard junto al proyecto. Sin esta lista, al volver a abrir el
 * proyecto la pestaña quedaba vacía aunque los archivos estuvieran en la carpeta.
 *
 * El motor manda en el orden, la disponibilidad y si el tablero cambió después de armar el archivo; lo que solo
 * sabe la sesión (título con que se armó, enlace, peso del HTML) se conserva por identificador de archivo.
 */

import type { ListaDePublicados, PaquetePublicado } from "../modelo/tipos";
import type { Publicado } from "./usePublicacionStore";

function extension(nombre: string): string {
  const m = /\.([a-z0-9]+)$/i.exec(nombre);
  return m ? m[1].toLowerCase() : "";
}

function desdeElMotor(p: PaquetePublicado, previo: Publicado | undefined): Publicado {
  return {
    ...(previo ?? {}),
    id: p.file_id,
    titulo: previo?.titulo ?? "",
    archivo: {
      ...(previo?.archivo ?? {}),
      fileId: p.file_id,
      nombre: p.archivo,
      formato: extension(p.archivo),
      tamano: p.peso_bytes,
      guardadoEn: p.guardado_en,
      modulo: "dashboard",
    },
    fecha: p.fecha || previo?.fecha || "",
    paginas: p.paginas ?? previo?.paginas ?? 0,
    bloques: p.bloques ?? previo?.bloques ?? 0,
    combinaciones: p.combinaciones ?? previo?.combinaciones ?? 0,
    formato: p.formato,
    disponible: p.disponible,
    desactualizado: p.desactualizado,
  };
}

/** Lista para la tabla: primero lo de la sesión que el motor todavía no lista, después lo del motor en su orden. */
export function mezclarPublicados(deSesion: readonly Publicado[], lista: ListaDePublicados): Publicado[] {
  const porId = new Map(deSesion.map((p) => [p.id, p]));
  const delMotor = lista.publicados.map((p) => desdeElMotor(p, porId.get(p.file_id)));
  const conocidos = new Set(delMotor.map((p) => p.id));
  return [...deSesion.filter((p) => !conocidos.has(p.id)), ...delMotor];
}

/** Aviso de la fila, o `null`. */
export function avisoDelPublicado(p: Pick<Publicado, "disponible" | "desactualizado">): string | null {
  if (p.disponible === false) return "Ya no está en la carpeta";
  if (p.desactualizado) return "El tablero cambió después de armarse";
  return null;
}
