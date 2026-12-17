/**
 * Formatos y paletas que el editor ofrece para el tablero entero (`tema.formato`, `tema.paleta`).
 *
 * El catálogo lo define el frente de formatos (`modelo/formatosDeTablero.ts` y su CSS en
 * `lector/publicado/formatos.css`); este archivo es la única puerta del editor a él: la galería, la tarjeta del
 * inspector y la vista previa leen de aquí. Mientras ese catálogo no esté en la rama, la lista trae solo el formato
 * de la casa y ninguna paleta, y la galería funciona igual con una entrada.
 *
 * Aplicar un formato es un paquete: fija su modo y su paleta cuando el formato los declara y conserva lo demás del
 * tema (animación al comparar, colores por lista). El formato de la casa no escribe la clave: ausente vale la casa.
 *
 * Puro y sin la app.
 */

import type { ModoDeTema } from "../../lector/publicado/temaDelTablero";
import { formatoDelTema, paletaDelTema } from "../../lector/publicado/temaDelTablero";
import type { Tablero } from "../../modelo/tipos";

export type FormatoDeTablero = {
  id: string;
  nombre: string;
  descripcion: string;
  /** Familia del formato, para agrupar la galería ("Informe", "Presentación"). */
  grupo: string;
  /** Modo que fija el formato al aplicarlo; sin él, el tablero conserva el suyo. */
  modo?: ModoDeTema;
  /** Paleta que fija el formato al aplicarlo; sin ella, el tablero conserva la suya. */
  paleta?: string;
  /** Tokens de color para la franja de la tarjeta (`--pulso-…`). */
  muestra: readonly string[];
};

export type PaletaDeTablero = {
  id: string;
  nombre: string;
  descripcion?: string;
  /** Tokens de la paleta en orden (`--pulso-…`). */
  tokens: readonly string[];
};

export const ID_DE_LA_CASA = "casa";

export const FORMATO_DE_LA_CASA: FormatoDeTablero = {
  id: ID_DE_LA_CASA,
  nombre: "Pulso",
  descripcion: "Bloques con borde fino sobre fondo gris claro, títulos en negro y datos en azul.",
  grupo: "De la casa",
  muestra: ["--pulso-tablero-cat-1", "--pulso-tablero-cat-2", "--pulso-tablero-cat-3", "--pulso-tablero-cat-4"],
};

/** La paleta de la casa: la categórica del tablero (`app/tokens-datos.css`). */
export const PALETA_DE_LA_CASA: PaletaDeTablero = {
  id: ID_DE_LA_CASA,
  nombre: "Pulso",
  tokens: ["--pulso-tablero-cat-1", "--pulso-tablero-cat-2", "--pulso-tablero-cat-3", "--pulso-tablero-cat-4", "--pulso-tablero-cat-5", "--pulso-tablero-cat-6"],
};

/** Formatos del catálogo con el de la casa primero (una sola vez aunque el catálogo también lo traiga). */
export function formatosDisponibles(catalogo: readonly FormatoDeTablero[]): FormatoDeTablero[] {
  return [FORMATO_DE_LA_CASA, ...catalogo.filter((f) => f.id !== ID_DE_LA_CASA)];
}

export function paletasDisponibles(catalogo: readonly PaletaDeTablero[]): PaletaDeTablero[] {
  return [PALETA_DE_LA_CASA, ...catalogo.filter((p) => p.id !== ID_DE_LA_CASA)];
}

/** Grupos de la galería en el orden en que aparecen sus formatos. */
export function formatosPorGrupo(formatos: readonly FormatoDeTablero[]): { grupo: string; formatos: FormatoDeTablero[] }[] {
  const grupos: { grupo: string; formatos: FormatoDeTablero[] }[] = [];
  for (const f of formatos) {
    const g = grupos.find((x) => x.grupo === f.grupo);
    if (g) g.formatos.push(f);
    else grupos.push({ grupo: f.grupo, formatos: [f] });
  }
  return grupos;
}

/** Id del formato vigente: el de la casa si el tema no tiene uno o tiene uno que el catálogo no conoce. */
export function idDelFormatoVigente(tema: Tablero["tema"], formatos: readonly FormatoDeTablero[]): string {
  const id = formatoDelTema(tema);
  return id && formatos.some((f) => f.id === id) ? id : ID_DE_LA_CASA;
}

export function idDeLaPaletaVigente(tema: Tablero["tema"], paletas: readonly PaletaDeTablero[]): string {
  const id = paletaDelTema(tema);
  return id && paletas.some((p) => p.id === id) ? id : ID_DE_LA_CASA;
}

function conClave(tema: Tablero["tema"], clave: "formato" | "paleta", id: string): Tablero["tema"] {
  const { [clave]: _anterior, ...resto } = tema;
  return id === ID_DE_LA_CASA ? resto : { ...resto, [clave]: id };
}

/** `tema` con otra paleta. La de la casa borra la clave. */
export function conPaleta(tema: Tablero["tema"], id: string): Tablero["tema"] {
  return conClave(tema, "paleta", id);
}

/** `tema` con otro formato: fija también el modo y la paleta que el formato declara. */
export function conFormato(tema: Tablero["tema"], formato: FormatoDeTablero): Tablero["tema"] {
  let t = conClave(tema, "formato", formato.id);
  if (formato.modo) t = { ...t, modo: formato.modo };
  if (formato.paleta) t = conPaleta(t, formato.paleta);
  return t;
}
