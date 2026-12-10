import type { JSX } from "react";

/**
 * Título de la ventana: el estudio abierto y el módulo donde se está. Con varios proyectos abiertos en
 * Electron (ADR 0154), es lo que distingue una ventana de otra en el menú Ventana, el dock y Alt+Tab.
 * React 19 sube el <title> al <head> desde cualquier punto del árbol, sin efectos ni document.title.
 */
export function tituloDeVentana(proyecto: string | null | undefined, modulo: string | null | undefined): string {
  const estudio = proyecto?.trim();
  if (!estudio) return "Prosecnur";
  const lugar = modulo?.trim();
  return lugar ? `${estudio}: ${lugar}` : estudio;
}

export function TituloDeVentana({ proyecto, modulo }: { proyecto: string | null | undefined; modulo: string | null | undefined }): JSX.Element {
  return <title>{tituloDeVentana(proyecto, modulo)}</title>;
}
