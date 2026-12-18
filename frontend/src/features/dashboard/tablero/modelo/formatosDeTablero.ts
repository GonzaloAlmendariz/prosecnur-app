/**
 * Formatos y paletas del tablero (pedido de Gonzalo del 2026-12-17: "muchísimos más formatos", algunos parecidos a los
 * informes de acreditación pero dinámicos). El tablero guarda su elección en el documento, como escalares de `tema`
 * (`tema.formato` y `tema.paleta`); ausentes valen el formato y la paleta de la casa, que no ponen atributo.
 *
 * - Un FORMATO es la presentación: fondo, tarjeta, borde, radio, sombra, cabecera, títulos de bloque y de sección y
 *   cifras. Cada uno trae una paleta sugerida y, si la necesita, un modo (el de Noche es oscuro).
 * - Una PALETA son los colores de los datos: los seis tonos de la categórica del tablero (`--pulso-tablero-cat-*`),
 *   la secuencial que se arma con el primero y el acento. La escala de acuerdo (naranja a verde) es la del estándar y
 *   no cambia con la paleta.
 *
 * Quien monta la superficie esparce `atributosDeFormato(tema)` junto a `data-tb-tema`; `lector/publicado/formatos.css`
 * hace el resto con los tokens de `app/tokens-tablero-formatos.css`. Los bloques no saben del formato.
 *
 * Puro y sin la app: lo usan el editor, la Vista previa y el visor publicado.
 */

import { atributosDeFormato, FORMATO_DE_LA_CASA, idDeLaPaleta, idDelFormato, PALETA_DE_LA_CASA } from "./atributosDeFormato";
import type { Tablero } from "./tipos";

export { atributosDeFormato, FORMATO_DE_LA_CASA, PALETA_DE_LA_CASA };

/**
 * Las muestras se pintan con los tokens de siempre (`--pulso-tablero-cat-1`, `--pulso-tablero-fondo`…) dentro de un
 * contenedor con `atributosDeMuestra(formato, paleta, modo)`: así la miniatura sale de los mismos valores que el
 * tablero y no hay una segunda lista de colores.
 */
export interface FormatoDeTablero {
  id: string;
  nombre: string;
  /** Una línea: para qué sirve. */
  descripcion: string;
  /** Grupo con que se ofrece en el selector. */
  grupo: "casa" | "informe" | "presentacion";
  /** Modo que pide el formato; sin él, el que elija el analista. */
  modo?: "claro" | "oscuro";
  /** Paleta que trae de partida. */
  paleta?: string;
  /** Tokens para la miniatura, dentro de `atributosDeMuestra`: fondo, tarjeta, cabecera y dos tintas de dato. */
  muestra: readonly string[];
}

export interface PaletaDeTablero {
  id: string;
  nombre: string;
  descripcion: string;
  /** Los seis tonos, en orden, para la miniatura dentro de `atributosDeMuestra`. En el oscuro cada uno llega a 4 a 1. */
  tokens: readonly string[];
}

const casa = (n: number) => `--pulso-tablero-cat-${n}`;
const SEIS = [1, 2, 3, 4, 5, 6].map(casa);
/** Fondo, tarjeta, cabecera y dos tintas de dato. */
const muestra = (cabecera: string): readonly string[] => ["--pulso-tablero-fondo", "--pulso-tablero-superficie", cabecera, casa(1), casa(2)];

/** Paletas en el orden en que se ofrecen. Los valores, por tema, viven en `app/tokens-tablero-formatos.css`. */
export const PALETAS_DE_TABLERO: readonly PaletaDeTablero[] = [
  {
    id: PALETA_DE_LA_CASA,
    nombre: "Pulso",
    descripcion: "Azul de la marca, ocre, verde azulado, violeta, mostaza y coral.",
    tokens: SEIS,
  },
  ...(
    [
      ["acredita", "Acreditación", "Azul marino y coral de los informes de acreditación, con azul, verde, ámbar y violeta."],
      ["oceano", "Océano", "Azules profundos y verde azulado con un coral que destaca."],
      ["tierra", "Tierra", "Terracota, oliva y musgo: tonos cálidos y sobrios."],
      ["bosque", "Bosque", "Verde profundo como tono principal, con ocre y azul petróleo."],
      ["ciruela", "Ciruela", "Ciruela y frambuesa con azul petróleo y ámbar."],
      ["grafito", "Grafito", "Grises con un acento naranja: el dato importante es el único en color."],
      ["vibrante", "Vibrante", "Colores saturados para proyectar en sala."],
      ["andino", "Andino", "Granate, azul petróleo, ocre y violeta."],
    ] as const
  ).map(([id, nombre, descripcion]) => ({ id, nombre, descripcion, tokens: SEIS })),
];

/** Formatos en el orden en que se ofrecen. */
export const FORMATOS_DE_TABLERO: readonly FormatoDeTablero[] = [
  {
    id: FORMATO_DE_LA_CASA,
    nombre: "Pulso",
    descripcion: "Tarjetas blancas sobre gris claro, como el resto de la app.",
    grupo: "casa",
    muestra: muestra("--pulso-tablero-texto"),
  },
  {
    id: "informe",
    nombre: "Informe institucional",
    descripcion: "El de los informes de acreditación: cabecera azul marino, secciones en mayúsculas y tarjetas con filete.",
    grupo: "informe",
    paleta: "acredita",
    muestra: muestra("--pulso-fmt-banda"),
  },
  {
    id: "editorial",
    nombre: "Editorial",
    descripcion: "Papel cálido, sin tarjetas: cada bloque abre con una línea fuerte y las cifras van grandes.",
    grupo: "informe",
    paleta: "grafito",
    muestra: muestra("--pulso-tablero-texto"),
  },
  {
    id: "ejecutivo",
    nombre: "Ejecutivo",
    descripcion: "Cabecera oscura, rótulos de bloque en versalitas y cifras protagonistas.",
    grupo: "presentacion",
    paleta: "oceano",
    muestra: muestra("--pulso-fmt-banda"),
  },
  {
    id: "paneles",
    nombre: "Paneles",
    descripcion: "Cada bloque con su franja de título, como un panel de control.",
    grupo: "presentacion",
    paleta: "bosque",
    muestra: muestra("--pulso-fmt-cabeza"),
  },
  {
    id: "minimo",
    nombre: "Mínimo",
    descripcion: "Blanco, sin bordes ni sombras: los bloques se separan por aire y un filete fino.",
    grupo: "informe",
    muestra: muestra("--pulso-tablero-borde"),
  },
  {
    id: "noche",
    nombre: "Noche",
    descripcion: "Azul noche para proyectar en sala, con colores luminosos.",
    grupo: "presentacion",
    modo: "oscuro",
    paleta: "vibrante",
    muestra: muestra("--pulso-fmt-banda"),
  },
];

const FORMATOS = new Map(FORMATOS_DE_TABLERO.map((f) => [f.id, f]));
const PALETAS = new Map(PALETAS_DE_TABLERO.map((p) => [p.id, p]));

/** El formato guardado; un id que no existe (o ninguno) vale el de la casa. */
export function formatoDelTema(tema: Tablero["tema"]): FormatoDeTablero {
  return FORMATOS.get(idDelFormato(tema)) ?? FORMATOS_DE_TABLERO[0];
}

/** La paleta guardada; sin paleta propia, la que trae el formato. */
export function paletaDelTema(tema: Tablero["tema"]): PaletaDeTablero {
  return PALETAS.get(idDeLaPaleta(tema)) ?? PALETAS_DE_TABLERO[0];
}

/**
 * `tema` con otro formato. El de la casa no se escribe; uno que pide modo lo pone. Elegir un formato no toca la paleta guardada: si el analista
 * ya eligió una, la conserva; si no, se ve la del formato.
 */
export function conFormato(tema: Tablero["tema"], id: string): Tablero["tema"] {
  const { formato: _anterior, ...resto } = tema;
  const elegido = FORMATOS.get(id);
  if (!elegido || id === FORMATO_DE_LA_CASA) return resto;
  // Un formato que pide modo (Noche es oscuro) lo trae consigo.
  return { ...resto, formato: id, ...(elegido.modo ? { modo: elegido.modo } : {}) };
}

/** `tema` con otra paleta. Volver a la del formato borra la elección. */
export function conPaleta(tema: Tablero["tema"], id: string | null): Tablero["tema"] {
  const { paleta: _anterior, ...resto } = tema;
  return id === null || !PALETAS.has(id) ? resto : { ...resto, paleta: id };
}

/**
 * Atributos del contenedor de una miniatura: el formato `formato` con la paleta `paleta` (o la suya) en el modo `modo`
 * (o el que pide el formato). Dentro, los tokens de `muestra` y `tokens` valen lo que valdrían en el tablero.
 */
export function atributosDeMuestra(formato: string, paleta: string | null = null, modo: "claro" | "oscuro" = "claro"): Record<string, string> {
  const tema = conPaleta(conFormato({ modo }, formato), paleta);
  return { "data-tb-tema": tema.modo === "oscuro" ? "oscuro" : "claro", ...atributosDeFormato(tema) };
}
