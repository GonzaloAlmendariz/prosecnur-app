/**
 * Variante del bloque (`aspecto.variante`, enmienda del ADR 0151): otra forma de dibujar las mismas cifras de un tipo.
 *
 * - Dona: `torta`, el círculo lleno, sin hueco.
 * - Barras: `lollipop`, una línea fina con un punto en su extremo; `columnas`, las barras de pie, para preguntas
 *   ordinales.
 * - Cruce: `brecha`, una fila por opción con un punto por grupo y la línea que los une (de 2 a 4 grupos).
 * - Dispersión: `cuadrantes`, las líneas de corte en la mediana de cada eje y los cuatro cuadrantes rotulados.
 * - Escala: `divergente`, la escala centrada en el punto neutro, con las respuestas de un lado y del otro.
 *
 * Como el estilo (`estiloDeBloque.ts`), solo cambia la presentación: el motor no la lee y no entra en la clave de cifras
 * (`estado/claveDeCifras.ts`, `ASPECTO_DENTRO`), así que elegir una variante no vuelve a pedir nada y el bloque conserva
 * su tipo en R, en el paquete y en las comparaciones. La forma de partida no se guarda: es la ausencia de la clave. Un
 * valor que no es una variante de su tipo se lee como la forma de partida.
 *
 * Qué tope tiene cada una y cuándo no cabe lo dice `causaDeVariante`; la galería la consulta para no ofrecerla donde no
 * se lee (decisión del 2026-11-25: la app no ofrece combinaciones que no se van a leer).
 *
 * Archivo puro: lo comparten la app y el visor publicado.
 */

import type { Cantidades } from "./capacidadDeTipos";
import type { Bloque, ObjetoLibre, TipoBloque, TipoPregunta } from "./tipos";

export const VARIANTES = ["torta", "lollipop", "columnas", "brecha", "cuadrantes", "divergente"] as const;
export type Variante = (typeof VARIANTES)[number];

/** Las variantes de cada tipo, en el orden en que se ofrecen. */
export const VARIANTES_DEL_TIPO: Readonly<Partial<Record<TipoBloque, readonly Variante[]>>> = {
  dona: ["torta"],
  barras: ["columnas", "lollipop"],
  cruce: ["brecha"],
  dispersion: ["cuadrantes"],
  escala: ["divergente"],
};

export const NOMBRE_DE_VARIANTE: Readonly<Record<Variante, string>> = {
  torta: "Torta",
  lollipop: "Líneas y círculos",
  columnas: "Columnas",
  brecha: "Brecha por opción",
  cuadrantes: "Matriz de cuadrantes",
  divergente: "Barras divergentes",
};

/** Tope de columnas: con más, el rótulo de cada una deja de leerse bajo su columna. */
export const TOPE_DE_COLUMNAS = 12;
/** Grupos de una brecha por opción: `BRECHA_GRUPOS` del motor. */
export const GRUPOS_DE_BRECHA = { minimo: 2, maximo: 4 } as const;

export function variantesDelTipo(tipo: TipoBloque): readonly Variante[] {
  return VARIANTES_DEL_TIPO[tipo] ?? [];
}

/** La variante guardada del bloque; `null` es la forma de partida de su tipo. */
export function varianteDelBloque(bloque: Pick<Bloque, "tipo" | "aspecto">): Variante | null {
  const v = bloque.aspecto.variante;
  return typeof v === "string" && (variantesDelTipo(bloque.tipo) as readonly string[]).includes(v) ? (v as Variante) : null;
}

/** El aspecto con la variante puesta; `null` la quita. Una variante que no es del tipo también la quita. */
export function conVariante(aspecto: ObjetoLibre, tipo: TipoBloque, variante: Variante | null): ObjetoLibre {
  const siguiente = { ...aspecto };
  if (variante && variantesDelTipo(tipo).includes(variante)) siguiente.variante = variante;
  else delete siguiente.variante;
  return siguiente;
}

/** Nombre de lo que el bloque dibuja: el de su variante o, sin ella, `null` (lo nombra su tipo). */
export function nombreDeVariante(bloque: Pick<Bloque, "tipo" | "aspecto">): string | null {
  const v = varianteDelBloque(bloque);
  return v ? NOMBRE_DE_VARIANTE[v] : null;
}

/** ¿La variante tiene sentido para la pregunta? Una que no lo tiene no aparece, ni apagada. */
export function aplicaVariante(variante: Variante, pregunta: TipoPregunta): boolean {
  return variante !== "divergente" || pregunta === "escala";
}

/**
 * Por qué la variante no se ofrece para la pregunta, en una frase con su punto; `null` si se puede elegir. Las
 * cantidades son las del tipo base (`capacidadDeTipos.ts`); un tope del tipo base ya lo aplica la galería antes.
 */
export function causaDeVariante(variante: Variante, pregunta: TipoPregunta, cantidades: Cantidades): string | null {
  switch (variante) {
    case "columnas":
      return (cantidades.opciones ?? 0) > TOPE_DE_COLUMNAS ? `Hasta ${TOPE_DE_COLUMNAS} opciones en columnas.` : null;
    case "divergente":
      if (pregunta !== "escala") return "Las barras divergentes son para preguntas de escala.";
      return (cantidades.opciones ?? 3) < 2 ? "La escala necesita al menos 2 respuestas." : null;
    case "brecha": {
      const g = cantidades.grupos;
      if (g === undefined) return null;
      return g < GRUPOS_DE_BRECHA.minimo || g > GRUPOS_DE_BRECHA.maximo ? `De ${GRUPOS_DE_BRECHA.minimo} a ${GRUPOS_DE_BRECHA.maximo} grupos en una brecha por opción.` : null;
    }
    default:
      return null;
  }
}
