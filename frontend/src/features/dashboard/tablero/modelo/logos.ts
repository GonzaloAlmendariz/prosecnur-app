/**
 * Logos del tablero (`identidad.logos`, contrato E4, 10.5): subir, ordenar, describir, reemplazar y quitar, sobre el
 * documento. Un logo es `{id, alt}`; `id` es el de la imagen registrada en el proyecto
 * (`api/R/dashboard_tablero_imagenes.R`).
 *
 * El motor rechaza un documento donde un bloque Imagen o un elemento de una escena cita una imagen que no está entre
 * los logos: quitar un logo lo saca también de donde se usa (`usosDelLogo` lo dice antes), en el mismo documento, para
 * que sea un solo paso de deshacer.
 *
 * Archivo puro: sin React, sin `src/lib`, `src/api` ni `src/components`.
 */

import { escenaDelPaso, pasoConEscena } from "./operacionesDeEscenas";
import type { Bloque, Escena, Logo, ObjetoLibre, Recorrido, Tablero } from "./tipos";

/** Tope del motor (`TABLERO_IMAGEN_MAX_BYTES`). */
export const MAX_BYTES_DE_IMAGEN = 1024 * 1024;
/** Largo máximo del texto alternativo que guarda el motor. */
export const LARGO_ALT = 200;

// --- Archivo ----------------------------------------------------------------------------

export type TipoDeImagen = "png" | "jpeg";

const FIRMA_PNG = [0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a];

/**
 * El tipo según los bytes, como lo lee el motor: el nombre o el tipo que declara el sistema pueden mentir (un PNG
 * guardado como .jpg) y el motor rechaza un tipo declarado que no es el de los bytes.
 */
export function tipoDeImagen(bytes: Uint8Array): TipoDeImagen | null {
  if (bytes.length >= FIRMA_PNG.length && FIRMA_PNG.every((b, i) => bytes[i] === b)) return "png";
  if (bytes.length >= 3 && bytes[0] === 0xff && bytes[1] === 0xd8 && bytes[2] === 0xff) return "jpeg";
  return null;
}

/** Los bytes como data URI en base64, que es como el motor recibe la imagen. */
export function dataUriDeImagen(bytes: Uint8Array, tipo: TipoDeImagen): string {
  let binario = "";
  const trozo = 0x8000;
  for (let i = 0; i < bytes.length; i += trozo) binario += String.fromCharCode(...bytes.subarray(i, i + trozo));
  return `data:image/${tipo};base64,${btoa(binario)}`;
}

/** Por qué un archivo no se puede subir, sin mandarlo; `null` si se puede. Las medidas las revisa el motor. */
export function causaDeArchivo(tamano: number, tipo: TipoDeImagen | null): string | null {
  if (tamano === 0) return "El archivo está vacío.";
  if (tamano > MAX_BYTES_DE_IMAGEN) return "Pesa más de 1 MB.";
  if (tipo === null) return "No es PNG ni JPEG.";
  return null;
}

// --- Lecturas ---------------------------------------------------------------------------

/** Nombre visible de un logo: su texto alternativo o, sin él, su lugar ("Logo 2"). Nunca su identificador. */
export function nombreDeLogo(logos: readonly Logo[], id: string): string {
  const i = logos.findIndex((l) => l.id === id);
  return i < 0 ? "Logo" : logos[i].alt.trim() || `Logo ${i + 1}`;
}

export type UsoDeLogo =
  /** Un bloque Imagen de una página. */
  | { clase: "bloque"; id: string; pagina: string }
  /** Una imagen puesta en una escena de un recorrido. */
  | { clase: "escena"; id: string; recorrido: string; numero: number; titular: string }
  /** El logo del patrón de lámina de un recorrido (portada y demás escenas): es el primer logo del tablero. */
  | { clase: "patron"; id: string; recorrido: string };

const citaLaImagen = (b: Pick<Bloque, "tipo" | "aspecto">, id: string) => b.tipo === "imagen" && b.aspecto.imagen === id;
const escenaCita = (e: Escena, id: string) => e.elementos.some((el) => el.tipo === "imagen" && el.imagen === id);

/** Dónde se usa un logo además de la cabecera del tablero publicado, que los lleva todos. */
export function usosDelLogo(t: Tablero, id: string): UsoDeLogo[] {
  const usos: UsoDeLogo[] = [];
  for (const p of t.paginas) for (const b of p.bloques) if (citaLaImagen(b, id)) usos.push({ clase: "bloque", id: b.id, pagina: p.nombre });
  const primero = t.identidad.logos[0]?.id === id;
  for (const r of t.recorridos) {
    if (primero && r.patron.logo !== "ninguno" && r.pasos.length) usos.push({ clase: "patron", id: r.id, recorrido: r.nombre });
    r.pasos.forEach((paso, i) => {
      const e = escenaDelPaso(t, r, paso);
      if (escenaCita(e, id)) usos.push({ clase: "escena", id: e.id, recorrido: r.nombre, numero: i + 1, titular: e.titular.trim() });
    });
  }
  return usos;
}

// --- Cambios ----------------------------------------------------------------------------

const conLogos = (t: Tablero, logos: Logo[]): Tablero => ({ ...t, identidad: { ...t.identidad, logos } });

/** Los bloques Imagen que citan `id`, con su aspecto cambiado. */
function conBloquesDeImagen(t: Tablero, id: string, cambiar: (aspecto: ObjetoLibre) => ObjetoLibre): Tablero {
  if (!t.paginas.some((p) => p.bloques.some((b) => citaLaImagen(b, id)))) return t;
  return {
    ...t,
    paginas: t.paginas.map((p) =>
      p.bloques.some((b) => citaLaImagen(b, id)) ? { ...p, bloques: p.bloques.map((b) => (citaLaImagen(b, id) ? { ...b, aspecto: cambiar(b.aspecto) } : b)) } : p,
    ),
  };
}

/** Las escenas que citan `id`, con sus elementos cambiados. Las demás quedan tal cual. */
function conEscenasDeImagen(t: Tablero, id: string, cambiar: (elementos: Escena["elementos"]) => Escena["elementos"]): Tablero {
  let cambio = false;
  const recorridos = t.recorridos.map((r): Recorrido => {
    let delRecorrido = false;
    const pasos = r.pasos.map((p) => {
      const e = escenaDelPaso(t, r, p);
      if (!escenaCita(e, id)) return p;
      delRecorrido = true;
      return pasoConEscena(t, { ...e, elementos: cambiar(e.elementos) });
    });
    if (!delRecorrido) return r;
    cambio = true;
    return { ...r, pasos };
  });
  return cambio ? { ...t, recorridos } : t;
}

/** Suma logos al final. Uno que ya está no se repite (el motor da el mismo id a los mismos bytes). */
export function agregarLogos(t: Tablero, nuevos: readonly Logo[]): Tablero {
  const logos = [...t.identidad.logos];
  for (const l of nuevos) if (!logos.some((x) => x.id === l.id)) logos.push({ id: l.id, alt: l.alt.trim().slice(0, LARGO_ALT) });
  return logos.length === t.identidad.logos.length ? t : conLogos(t, logos);
}

/**
 * Cambia el texto alternativo. Los bloques Imagen y las escenas guardan una copia de él al elegir el logo: la copia
 * que nadie cambió a mano sigue al logo; una propia se conserva.
 */
export function describirLogo(t: Tablero, id: string, texto: string): Tablero {
  const alt = texto.replace(/\s+/g, " ").trim().slice(0, LARGO_ALT);
  const actual = t.identidad.logos.find((l) => l.id === id);
  if (!actual || actual.alt === alt) return t;
  const heredado = (x: unknown) => (typeof x === "string" ? x : "") === actual.alt;
  let siguiente = conLogos(t, t.identidad.logos.map((l) => (l.id === id ? { ...l, alt } : l)));
  siguiente = conBloquesDeImagen(siguiente, id, (a) => {
    if (!heredado(a.alt)) return a;
    const { alt: _previo, ...resto } = a;
    return alt ? { ...resto, alt } : resto;
  });
  return conEscenasDeImagen(siguiente, id, (els) => els.map((el) => (el.tipo === "imagen" && el.imagen === id && heredado(el.alt) ? { ...el, alt } : el)));
}

/** Cambia el lugar del logo: -1 lo sube, +1 lo baja. El primero es el del patrón de lámina de los recorridos. */
export function moverLogo(t: Tablero, id: string, delta: number): Tablero {
  const logos = [...t.identidad.logos];
  const i = logos.findIndex((l) => l.id === id);
  const j = i + Math.sign(delta);
  if (i < 0 || j === i || j < 0 || j >= logos.length) return t;
  [logos[i], logos[j]] = [logos[j], logos[i]];
  return conLogos(t, logos);
}

/** Quita el logo y lo saca de los bloques Imagen (quedan por completar) y de las escenas que lo mostraban. */
export function quitarLogo(t: Tablero, id: string): Tablero {
  if (!t.identidad.logos.some((l) => l.id === id)) return t;
  let siguiente = conEscenasDeImagen(t, id, (els) => els.filter((el) => !(el.tipo === "imagen" && el.imagen === id)));
  siguiente = conBloquesDeImagen(siguiente, id, ({ imagen: _imagen, alt: _alt, ...resto }) => resto);
  return conLogos(siguiente, siguiente.identidad.logos.filter((l) => l.id !== id));
}

/**
 * Pone otra imagen en el lugar del logo, en el tablero y en todo lo que lo usa (una imagen que ya no está en el
 * proyecto se sube de nuevo y llega con otro id). Si la imagen nueva ya era otro logo, queda una sola vez.
 */
export function reemplazarLogo(t: Tablero, id: string, nuevo: string): Tablero {
  const actual = t.identidad.logos.find((l) => l.id === id);
  if (!actual || id === nuevo) return t;
  const repetido = t.identidad.logos.some((l) => l.id === nuevo);
  const logos = repetido ? t.identidad.logos.filter((l) => l.id !== id) : t.identidad.logos.map((l) => (l.id === id ? { ...l, id: nuevo } : l));
  let siguiente = conEscenasDeImagen(t, id, (els) => els.map((el) => (el.tipo === "imagen" && el.imagen === id ? { ...el, imagen: nuevo } : el)));
  siguiente = conBloquesDeImagen(siguiente, id, (a) => ({ ...a, imagen: nuevo }));
  return conLogos(siguiente, logos);
}
