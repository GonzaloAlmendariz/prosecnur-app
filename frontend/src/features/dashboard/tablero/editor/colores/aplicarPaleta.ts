/**
 * Escribir los colores de una base: la operación que comparten Datos > Paletas (`ColoresPorLista`) y el control
 * "Paleta" del inspector de un bloque (`inspector/formato/PaletaDelBloque`). Los colores van por lista de opciones,
 * así que cambian en todas las preguntas que usan la lista.
 */

import { editarDocumento } from "../../datos/editarDocumento";
import { capasDe, conCapa } from "../../modelo/bases";
import { conPaletaDelCatalogo, type ListaParaColor, type TipoDePaleta } from "../../modelo/paletas";
import type { PaletasDeBase } from "../../modelo/tipos";

/** Cambia los colores de la base con `cambiar`, sobre el documento vigente. */
export function editarPaletas(base: string, cambiar: (p: PaletasDeBase) => PaletasDeBase): void {
  editarDocumento((d) => conCapa(d, base, "paletas", cambiar(capasDe(d, base).paletas)));
}

/** Aplica una paleta del catálogo a una lista de la base. */
export function aplicarPaletaALista(base: string, lista: ListaParaColor, tipo: TipoDePaleta): void {
  editarPaletas(base, (p) => conPaletaDelCatalogo(p, lista, tipo));
}
