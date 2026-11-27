/**
 * La tinta de una cifra escrita sobre un color (celda del mapa de calor, tramo apilado, segmento de la escala): clara u
 * oscura según APCA, la medida perceptual del borrador WCAG 3. Gana la tinta con mayor |Lc|.
 *
 * Decisión de Gonzalo del 2026-11-27: reemplaza el corte WCAG 2 de 4.5 a 1. WCAG 2 sobrevalora el negro sobre los azules
 * medios y saturados; la celda de 9.2 % de Distrito (76 % de la secuencia 4) salía en negro aunque el ojo la lee oscura.
 *
 * Como |Lc| de la tinta clara baja y el de la oscura sube con la luminancia APCA del fondo, la elección es un corte
 * sobre esa luminancia (`CORTE_APCA`). La hoja (`bloques.css`) escribe la misma cuenta con color relativo
 * (`color(from … srgb …)` y `pow(r, 2.4)`), resuelta por el navegador una vez por color, sin medir celdas.
 * `tintaDelCalor.test.ts` comprueba que las dos llevan las mismas constantes. Archivo puro.
 *
 * Piso buscado: Lc 60 para cifras en negrita del tamaño de cuerpo. En el corte las dos tintas empatan en Lc 51.8: los
 * fondos de luminancia intermedia no llegan a 60 con ninguna tinta neutra, y ahí queda la de mayor |Lc|.
 */

export type Rgb = readonly [number, number, number];

/** Luminancia APCA de la tinta oscura: la del texto del tablero (`--pulso-text`). */
export const LUMINANCIA_TINTA_OSCURA = 0.0145;
/** Canal sRGB (0 a 1) de esa tinta oscura neutra: `0.0145 ** (1 / 2.4)`. */
export const CANAL_TINTA_OSCURA = 0.172;
/** Luminancia APCA del fondo donde la tinta clara y la oscura empatan en |Lc|: por debajo, tinta clara. */
export const CORTE_APCA = 0.3677;
/** Piso de Lc para cifras en negrita del tamaño de cuerpo. */
export const PISO_LC = 60;

/** Luminancia APCA (sRGB con gamma 2.4 simple) de un color en 0 a 255. */
export function luminanciaApca(c: Rgb): number {
  const f = (v: number) => (v / 255) ** 2.4;
  return 0.2126729 * f(c[0]) + 0.7151522 * f(c[1]) + 0.072175 * f(c[2]);
}

const conPiso = (y: number) => (y > 0.022 ? y : y + (0.022 - y) ** 1.414);

/** |Lc| APCA (0 a ~106) de una tinta de luminancia `texto` sobre un fondo de luminancia `fondo`. */
export function lcApca(texto: number, fondo: number): number {
  const t = conPiso(texto);
  const b = conPiso(fondo);
  if (b > t) {
    const s = (b ** 0.56 - t ** 0.57) * 1.14;
    return s < 0.1 ? 0 : (s - 0.027) * 100;
  }
  const s = (b ** 0.65 - t ** 0.62) * 1.14;
  return s > -0.1 ? 0 : -(s + 0.027) * 100;
}

/** La tinta de mayor |Lc| sobre un fondo de luminancia APCA `y`. */
export function tintaPorLuminancia(y: number): "clara" | "oscura" {
  return y < CORTE_APCA ? "clara" : "oscura";
}

/** La tinta de mayor |Lc| sobre un fondo sRGB (0 a 255). */
export function tintaSobre(c: Rgb): "clara" | "oscura" {
  return tintaPorLuminancia(luminanciaApca(c));
}

/** ¿Un `#RRGGBB` pide tinta oscura encima? */
export function pideTintaOscura(hex: string): boolean {
  const canal = (i: number) => parseInt(hex.slice(1 + i * 2, 3 + i * 2), 16);
  return tintaSobre([canal(0), canal(1), canal(2)]) === "oscura";
}

/** |Lc| de la tinta elegida sobre un fondo de luminancia APCA `y`. */
export function lcDeLaTinta(y: number): number {
  return lcApca(tintaPorLuminancia(y) === "clara" ? 1 : LUMINANCIA_TINTA_OSCURA, y);
}
