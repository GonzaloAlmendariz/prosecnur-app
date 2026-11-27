/**
 * Estilo del bloque (`aspecto.estilo`, enmienda del ADR 0151): cómo se apoya el bloque en la página.
 *
 * - `tarjeta`: la caja de siempre. No se guarda: es la ausencia de la clave.
 * - `destacado`: la misma tarjeta, con la cifra y el título un paso más grandes. Para la cifra o el hallazgo
 *   principal de la página. El énfasis es de letra, no de fondo.
 * - `seccion`: solo en el bloque de texto. Un título a todo el ancho, sin caja, que divide la página en partes. No es
 *   un bloque de datos: es lo único que va sin tarjeta.
 *
 * Todos los bloques de datos van en tarjeta blanca (decisión de Gonzalo, 26 nov 2026): no hay variante sin marco ni
 * fondo de color. Un valor guardado que ya no existe se lee como la tarjeta.
 *
 * Solo cambia la presentación: el motor no lo lee y no entra en la clave de cifras (`estado/claveDeCifras.ts`,
 * `ASPECTO_DENTRO`), así que cambiar de estilo no vuelve a pedir nada. Tampoco cambia el tamaño de la celda.
 *
 * Archivo puro: lo comparten la app y el visor publicado.
 */

import type { Bloque, ObjetoLibre, TipoBloque } from "./tipos";

export const ESTILOS_DE_BLOQUE = ["tarjeta", "destacado", "seccion"] as const;
export type EstiloDeBloque = (typeof ESTILOS_DE_BLOQUE)[number];

export const NOMBRE_DE_ESTILO: Readonly<Record<EstiloDeBloque, string>> = {
  tarjeta: "Tarjeta",
  destacado: "Destacado",
  seccion: "Título de sección",
};

const COMUNES: readonly EstiloDeBloque[] = ["tarjeta", "destacado"];

/** Los estilos que admite un tipo: el título de sección es solo del texto. */
export function estilosDelTipo(tipo: TipoBloque): readonly EstiloDeBloque[] {
  return tipo === "texto" ? [...COMUNES, "seccion"] : COMUNES;
}

/** El estilo guardado del bloque; lo que no es un estilo de su tipo se lee como la tarjeta. */
export function estiloDelBloque(bloque: Pick<Bloque, "tipo" | "aspecto">): EstiloDeBloque {
  const v = bloque.aspecto.estilo;
  return typeof v === "string" && (estilosDelTipo(bloque.tipo) as readonly string[]).includes(v) ? (v as EstiloDeBloque) : "tarjeta";
}

export function esTituloDeSeccion(bloque: Pick<Bloque, "tipo" | "aspecto">): boolean {
  return estiloDelBloque(bloque) === "seccion";
}

/** El aspecto con el estilo puesto; la tarjeta quita la clave. */
export function conEstilo(aspecto: ObjetoLibre, estilo: EstiloDeBloque): ObjetoLibre {
  const siguiente = { ...aspecto };
  if (estilo === "tarjeta") delete siguiente.estilo;
  else siguiente.estilo = estilo;
  return siguiente;
}

/**
 * Tamaño con que nace un título de sección: todo el ancho de la página y una fila, que es también su mínimo. El título y
 * su filete se apoyan al pie de la celda (`bloques/manual.css`): con dos filas quedaban unos 40 px bajo el filete y el
 * manual pide 16 (decisión de Gonzalo, 2026-11-27). Quien quiera más aire encima le da otra fila.
 */
export const TAMANO_DE_SECCION = { ancho: 12, alto: 1 } as const;

// --- Color del bloque ---------------------------------------------------------------

/**
 * Tono de un gráfico de una serie (`aspecto.color`, manual de estética del tablero): lo elige el analista por bloque
 * entre los seis de la categórica del tablero (`--pulso-tablero-cat-1` a `-6`, `app/tokens-datos.css`), en su orden
 * fijo. Sin elección, el 1. No hay color libre. En una cifra destacada el tono elegido va a la cifra.
 */
export const COLORES_DE_BLOQUE = [1, 2, 3, 4, 5, 6] as const;
export type ColorDeBloque = (typeof COLORES_DE_BLOQUE)[number];

export const NOMBRE_DE_COLOR: Readonly<Record<ColorDeBloque, string>> = { 1: "Azul", 2: "Ocre", 3: "Verde azulado", 4: "Violeta", 5: "Mostaza", 6: "Coral" };

/** Tipos que dibujan una sola serie con el tono del bloque. */
export const TIPOS_CON_COLOR: ReadonlySet<TipoBloque> = new Set<TipoBloque>(["barras", "multiple", "ranking", "areas", "cifra"]);

/** El tono guardado; lo que no es uno de los seis, o un tipo sin serie única, se lee como el 1. */
export function colorDelBloque(bloque: Pick<Bloque, "tipo" | "aspecto">): ColorDeBloque {
  const v = bloque.aspecto.color;
  return TIPOS_CON_COLOR.has(bloque.tipo) && typeof v === "number" && (COLORES_DE_BLOQUE as readonly number[]).includes(v) ? (v as ColorDeBloque) : 1;
}

/** El aspecto con el tono puesto; el 1, que es el de partida, quita la clave. */
export function conColor(aspecto: ObjetoLibre, color: ColorDeBloque): ObjetoLibre {
  const siguiente = { ...aspecto };
  if (color === 1) delete siguiente.color;
  else siguiente.color = color;
  return siguiente;
}

// --- Cifra principal --------------------------------------------------------------

/**
 * Cifra principal (`aspecto.cifra_principal`, pedido de Gonzalo del 2026-11-27 sobre sus referencias de tableros): bajo
 * el título de un gráfico de una pregunta va en grande la opción más frecuente, con su rótulo en gris, y el gráfico queda
 * debajo. Se enciende por bloque en Formato. Los bloques nuevos de estos tipos nacen con ella; los guardados sin la clave
 * no la muestran, así que un tablero ya armado no cambia al abrirse.
 */
export const TIPOS_CON_CIFRA_PRINCIPAL: ReadonlySet<TipoBloque> = new Set<TipoBloque>(["barras", "multiple", "ranking", "dona"]);

/** ¿El bloque muestra la cifra principal? Solo en los tipos que la admiten y con la clave encendida. */
export function conCifraPrincipalActiva(bloque: Pick<Bloque, "tipo" | "aspecto">): boolean {
  return TIPOS_CON_CIFRA_PRINCIPAL.has(bloque.tipo) && bloque.aspecto.cifra_principal === true;
}

/** El aspecto con la cifra principal encendida o apagada; apagada quita la clave. */
export function conCifraPrincipal(aspecto: ObjetoLibre, si: boolean): ObjetoLibre {
  const siguiente = { ...aspecto };
  if (si) siguiente.cifra_principal = true;
  else delete siguiente.cifra_principal;
  return siguiente;
}

/** Aspecto con que nace un bloque del tipo: con la cifra principal si la admite. */
export function aspectoDePartida(tipo: TipoBloque): ObjetoLibre {
  return TIPOS_CON_CIFRA_PRINCIPAL.has(tipo) ? { cifra_principal: true } : {};
}
