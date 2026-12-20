/**
 * Escribir los colores de una base: la operación que comparten Datos > Paletas (`ColoresPorLista`) y el control
 * "Paleta" del inspector de un bloque (`inspector/formato/PaletaDelBloque`). Los colores van por lista de opciones,
 * así que cambian en todas las preguntas que usan la lista.
 */

import { editarDocumento } from "../../datos/editarDocumento";
import { capasDe, conCapa } from "../../modelo/bases";
import { conPaletaDelCatalogo, type ListaParaColor, type TipoDePaleta } from "../../modelo/paletas";
import type { PaletasDeBase } from "../../modelo/tipos";

/**
 * Cambia los colores de la base con `cambiar`, sobre el documento vigente. Parte de los que se leen en la base
 * (`paletasDeLectura`: los suyos y los de las listas que solo otra base pintó) y guarda en la base solo las listas
 * que cambiaron, para que una lista heredada siga a la otra base mientras nadie la toque aquí.
 */
export function editarPaletas(base: string, cambiar: (p: PaletasDeBase) => PaletasDeBase): void {
  editarDocumento((d) => {
    const leidas = capasDe(d, base).paletas;
    const nuevas = cambiar(leidas);
    const propias: PaletasDeBase = { ...(d.paletas[base] ?? {}) };
    for (const [lista, colores] of Object.entries(nuevas)) if (colores !== leidas[lista]) propias[lista] = colores;
    // Quitar los colores de una lista que otra base pintó la deja vacía aquí (sin vacío, volvería a heredarlos).
    const enOtra = (lista: string) => Object.entries(d.paletas).some(([b, p]) => b !== base && Object.keys(p?.[lista] ?? {}).length > 0);
    for (const lista of Object.keys(leidas)) {
      if (lista in nuevas) continue;
      if (enOtra(lista)) propias[lista] = {};
      else delete propias[lista];
    }
    return conCapa(d, base, "paletas", propias);
  });
}

/** Aplica una paleta del catálogo a una lista de la base. */
export function aplicarPaletaALista(base: string, lista: ListaParaColor, tipo: TipoDePaleta): void {
  editarPaletas(base, (p) => conPaletaDelCatalogo(p, lista, tipo));
}
