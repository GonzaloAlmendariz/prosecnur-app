import { mezclar } from "../../../../hojasRuta/mapa/lienzo/capas";

/**
 * Los colores que el lienzo de Monitoreo pinta, leídos de los tokens del tema
 * en el momento de dibujar (el Canvas no entiende `var()`). Son los mismos que
 * usaban Avance › Mapa y la exploración de UMP en SVG: el estado de la UMP, el
 * estado del caso, el tono de cada encuestador y el de cada grupo de edad.
 *
 * Los grupos de edad usan cuatro tonos vivos y bien separados entre sí (cian,
 * violeta, verde y magenta) que no se confunden con los semánticos del caso
 * (ámbar, en observación; rojo, anulado) ni con el granate del módulo. Antes
 * eran el verde azulado, el oliva y el granate apagados de Paul Tol "muted":
 * el granate se leía como "En observación". No hay tokens propios: salen de
 * los acentos del tema y de la paleta categórica de los mapas.
 */

export type ColoresDelRecorrido = {
  tinta: string;
  sombra: string;
  texto: string;
  suave: string;
  borde: string;
  superficie: string;
  superficie2: string;
  fuente: string;
  navy: string;
  acento: string;
  /** `atrasado`: el distrito atrasado en el mapa del campo (atrasoDeAvance.ts), con el color de alerta. */
  ump: { completa: string; subsanada: string; pendiente: string; atrasado: string; conParte: string; sinParte: string };
  caso: { cuenta: string; observacion: string; noCuenta: string; anulado: string };
  encuestadores: string[];
  edades: string[];
  sinDato: string;
  manzanaEnUso: string;
};

/** Tokens de los grupos de edad, en orden: 18 a 29, 30 a 44, 45 a 59 y 60 o más en la cuota de ACNUR. */
export const TOKENS_DE_EDAD = ["--pulso-accent-cyan", "--pulso-accent-violet", "--pulso-mapa-tono-3", "--pulso-mapa-tono-1", "--pulso-accent-steel", "--pulso-mapa-tono-7"] as const;
/** Tokens de los encuestadores, en el orden en que aparecen en la UMP. */
export const TOKENS_DE_ENCUESTADOR = ["--pulso-brand-navy", "--pulso-module-monitoring", "--pulso-warn-accent", "--pulso-success-fg"] as const;

export function leerColoresDelRecorrido(): ColoresDelRecorrido {
  const css = getComputedStyle(document.documentElement);
  const v = (nombre: string) => css.getPropertyValue(nombre).trim();
  const superficie = v("--pulso-surface");
  const navy = v("--pulso-brand-navy");
  const advertencia = v("--pulso-warn-accent");
  return {
    tinta: superficie,
    sombra: v("--pulso-text"),
    texto: v("--pulso-text"),
    suave: v("--pulso-text-soft"),
    borde: v("--pulso-border-strong"),
    superficie,
    superficie2: v("--pulso-surface-3"),
    fuente: getComputedStyle(document.body).fontFamily || "system-ui, sans-serif",
    navy,
    acento: v("--pulso-module-monitoring"),
    ump: {
      completa: mezclar(navy, superficie, 0.38),
      subsanada: v("--pulso-info-fg"),
      pendiente: advertencia,
      atrasado: v("--pulso-danger-fg"),
      conParte: mezclar(navy, superficie, 0.38),
      sinParte: advertencia,
    },
    caso: {
      cuenta: navy,
      observacion: advertencia,
      noCuenta: v("--pulso-text-faint"),
      anulado: v("--pulso-danger-fg"),
    },
    encuestadores: TOKENS_DE_ENCUESTADOR.map(v),
    edades: TOKENS_DE_EDAD.map(v),
    sinDato: v("--pulso-text-faint"),
    // El tono de foco del diseño (azul gris claro) sale del navy de la marca sobre la superficie, con borde navy.
    manzanaEnUso: mezclar(navy, superficie, 0.78),
  };
}

/** Un color del tema (hex o rgb) con alfa, para sombras del Canvas, que no entiende `color-mix`. */
export function conAlfa(color: string, alfa: number): string {
  const hex = /^#([0-9a-f]{6})$/i.exec(color.trim());
  if (hex) {
    const [r, g, b] = [0, 2, 4].map((i) => parseInt(hex[1].slice(i, i + 2), 16));
    return `rgba(${r}, ${g}, ${b}, ${alfa})`;
  }
  const rgb = /^rgba?\(\s*(\d+)[,\s]+(\d+)[,\s]+(\d+)/i.exec(color.trim());
  return rgb ? `rgba(${rgb[1]}, ${rgb[2]}, ${rgb[3]}, ${alfa})` : color;
}
