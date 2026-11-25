/**
 * Los límites de cada tipo de gráfico, con la firma que necesitan la galería y el paso de completar un tipo.
 *
 * ESTE ES EL ÚNICO PUNTO DONDE LA GALERÍA CONSULTA LA TABLA DE CAPACIDAD (`modelo/capacidadDeTipos.ts`): los topes,
 * los tamaños mínimos y sus frases son los de la tabla; aquí no se escribe ningún número ni se redacta otra causa. Si
 * la firma de la tabla cambia, se ajusta este archivo y nada más.
 *
 * Lo único que la tabla no dice es a qué tamaño queda el bloque al cambiar de tipo: eso lo decide la operación que
 * aplica el cambio (`operaciones.cambiarTipo`) y se lee de ella, sin una segunda fórmula.
 *
 * Archivo puro: sin React.
 */

import { CAPACIDAD, ofertaDeTipos, veredictoDeTamano, type Cantidades } from "../../modelo/capacidadDeTipos";
import { cambiarTipo } from "../../modelo/operaciones";
import { TABLERO_COLUMNAS, type Bloque, type Tablero, type TipoBloque } from "../../modelo/tipos";

export type { Cantidades };

/** La frase de la tabla si el tipo no admite esas cantidades (opciones, preguntas); `null` si las admite. */
export function causaPorCantidad(tipo: TipoBloque, cantidades: Cantidades): string | null {
  // Sin celda: el lugar del bloque lo decide `cabidaDelTipo`, que sabe a qué tamaño queda al cambiar de tipo.
  return ofertaDeTipos([tipo], null, cantidades)[0]?.causa ?? null;
}

/** Tope de preguntas del tipo y la frase que lo dice; `null` si el tipo no lo tiene. */
export function topeDePreguntas(tipo: TipoBloque): { maximo: number; causa: string } | null {
  const tope = CAPACIDAD[tipo].topes.preguntas;
  return tope?.maximo !== undefined ? { maximo: tope.maximo, causa: tope.causa } : null;
}

export type Tamano = { ancho: number; alto: number };

/** Qué pasa con el tamaño del bloque al elegir el tipo. */
export type Cabida =
  | { estado: "cabe" }
  /** El bloque crece a `tamano`. `causa`: la frase de la tabla si el bloque de ahora es menor que el mínimo del tipo. */
  | { estado: "crece"; tamano: Tamano; causa: string | null }
  /** Ni creciendo llega al mínimo del tipo: no se ofrece, con la frase de la tabla. */
  | { estado: "no-cabe"; causa: string };

/**
 * El tamaño con que queda el bloque al cambiar de tipo (el que le pone la operación del modelo) y si con él llega al
 * mínimo de la tabla. Sin el bloque en el tablero no se sabe y se da por bueno el que tiene.
 */
export function cabidaDelTipo(tablero: Tablero | null, bloque: Pick<Bloque, "id" | "tipo" | "posicion">, tipo: TipoBloque): Cabida {
  if (!tablero || bloque.tipo === tipo) return { estado: "cabe" };
  if (!tablero.paginas.some((p) => p.bloques.some((b) => b.id === bloque.id))) return { estado: "cabe" };
  const despues = cambiarTipo(tablero, bloque.id, tipo)
    .paginas.flatMap((p) => p.bloques)
    .find((b) => b.id === bloque.id);
  if (!despues) return { estado: "cabe" };
  const tamano = { ancho: despues.posicion.ancho, alto: despues.posicion.alto };
  const alLlegar = veredictoDeTamano(tipo, tamano);
  if (!alLlegar.cabe || tamano.ancho > TABLERO_COLUMNAS) return { estado: "no-cabe", causa: alLlegar.cabe ? CAPACIDAD[tipo].causaDeTamano : alLlegar.causa };
  if (tamano.ancho === bloque.posicion.ancho && tamano.alto === bloque.posicion.alto) return { estado: "cabe" };
  const ahora = veredictoDeTamano(tipo, { ancho: bloque.posicion.ancho, alto: bloque.posicion.alto });
  return { estado: "crece", tamano, causa: ahora.cabe ? null : ahora.causa };
}

/** Lo que pasa con el bloque al crecer, dicho corto para la tarjeta del tipo. */
export function textoDeCrecimiento(tamano: Tamano): string {
  return `Crece a ${tamano.ancho} por ${tamano.alto}`;
}

/** Lo mismo en una frase entera, con la causa de la tabla delante cuando el bloque de ahora no llega al mínimo. */
export function notaDeEspacio(cabida: Cabida): string | null {
  if (cabida.estado === "no-cabe") return cabida.causa;
  if (cabida.estado !== "crece") return null;
  const crece = `El bloque crece a ${cabida.tamano.ancho} por ${cabida.tamano.alto}.`;
  return cabida.causa ? `${cabida.causa} ${crece}` : crece;
}
