/**
 * Puerta del editor al catálogo de formatos y paletas del tablero (`modelo/formatosDeTablero.ts`): la galería, la
 * tarjeta del inspector y la vista previa leen de aquí. Suma lo que solo hace falta para elegir: familias con su
 * rótulo y la paleta que vuelve a seguir al formato cuando se elige la que el formato ya trae.
 *
 * Puro y sin la app.
 */

import { idDeLaPaleta, idDelFormato, PALETA_DEL_FORMATO } from "../../modelo/atributosDeFormato";
import {
  conFormato as conFormatoDelModelo,
  conPaleta as conPaletaDelModelo,
  FORMATOS_DE_TABLERO,
  PALETAS_DE_TABLERO,
  type FormatoDeTablero,
  type PaletaDeTablero,
} from "../../modelo/formatosDeTablero";
import type { Tablero } from "../../modelo/tipos";

export type { FormatoDeTablero, PaletaDeTablero };
export { FORMATOS_DE_TABLERO, PALETAS_DE_TABLERO };

const ROTULO_DE_FAMILIA: Readonly<Record<FormatoDeTablero["grupo"], string>> = {
  casa: "De la casa",
  informe: "Informe",
  presentacion: "Presentación",
};

export function rotuloDeFamilia(grupo: FormatoDeTablero["grupo"]): string {
  return ROTULO_DE_FAMILIA[grupo] ?? grupo;
}

/** Formatos agrupados por familia, en el orden en que aparece la primera de cada una. */
export function formatosPorGrupo(formatos: readonly FormatoDeTablero[]): { grupo: string; formatos: FormatoDeTablero[] }[] {
  const grupos: { grupo: string; formatos: FormatoDeTablero[] }[] = [];
  for (const f of formatos) {
    const rotulo = rotuloDeFamilia(f.grupo);
    const g = grupos.find((x) => x.grupo === rotulo);
    if (g) g.formatos.push(f);
    else grupos.push({ grupo: rotulo, formatos: [f] });
  }
  return grupos;
}

export function formatoVigente(tema: Tablero["tema"]): FormatoDeTablero {
  const id = idDelFormato(tema);
  return FORMATOS_DE_TABLERO.find((f) => f.id === id) ?? FORMATOS_DE_TABLERO[0];
}

export function paletaVigente(tema: Tablero["tema"]): PaletaDeTablero {
  const id = idDeLaPaleta(tema);
  return PALETAS_DE_TABLERO.find((p) => p.id === id) ?? PALETAS_DE_TABLERO[0];
}

/** La paleta vigente es la que trae el formato (no una elegida aparte). */
export function paletaSigueAlFormato(tema: Tablero["tema"]): boolean {
  return idDeLaPaleta(tema) === PALETA_DEL_FORMATO[idDelFormato(tema)];
}

export function conFormato(tema: Tablero["tema"], id: string): Tablero["tema"] {
  return conFormatoDelModelo(tema, id);
}

/**
 * `tema` con otra paleta. Elegir la que trae el formato no la fija: borra la elección y la paleta vuelve a seguir
 * al formato, así otro formato trae la suya.
 */
export function conPaleta(tema: Tablero["tema"], id: string): Tablero["tema"] {
  return conPaletaDelModelo(tema, id === PALETA_DEL_FORMATO[idDelFormato(tema)] ? null : id);
}
