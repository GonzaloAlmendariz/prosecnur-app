// Fundido cruzado al repintar una imagen (visor y miniaturas de Láminas). Cuando cambia el dibujo de la MISMA lámina, la
// imagen nueva espera invisible a cargarse sobre la anterior, entra con un fundido y la anterior se retira al terminar:
// nunca hay un cuadro vacío entre las dos. Si cambia de lámina (otra `clave`), la nueva también espera a cargarse pero
// reemplaza a la anterior en seco, como antes. Pura: el componente ImagenConFundido la conecta con la carga y la animación.

/**
 * `lista`: la imagen actual se muestra sola (la primera vez entra con el fundido de la hoja, `@starting-style`).
 * `espera`: la nueva carga invisible y la anterior sigue a la vista debajo.
 * `entra`: la nueva entra con fundido sobre la anterior.
 * `seco`: la nueva ya se ve, sin fundido (otra lámina o movimiento reducido).
 */
export type FaseCapa = "lista" | "espera" | "entra" | "seco";

export type Capas = {
  clave: string;
  actual: string;
  /** La imagen que se ve debajo mientras la nueva carga o entra; `null` cuando ya no hace falta (se libera). */
  anterior: string | null;
  fase: FaseCapa;
  /** La nueva entra con fundido (misma clave) o en seco (otra clave). */
  fundir: boolean;
};

export function capasIniciales(src: string, clave: string): Capas {
  return { clave, actual: src, anterior: null, fase: "lista", fundir: false };
}

/** La imagen que se ve ahora: mientras la nueva espera su carga, la anterior. */
function mostrada(c: Capas): string {
  return c.fase === "espera" && c.anterior ? c.anterior : c.actual;
}

export function cambiarImagen(c: Capas, src: string, clave: string): Capas {
  // `clave` es la del dibujo que se ve, no la del rótulo: el visor conserva la imagen de la lámina anterior mientras
  // carga la nueva, así que la clave nueva llega antes que su imagen. Si se adoptara ya, esa imagen fundiría como un
  // repintado de la misma lámina en vez de entrar en seco.
  if (src === c.actual) return c;
  const visible = mostrada(c);
  if (visible === src) return { clave, actual: src, anterior: null, fase: "lista", fundir: false };
  return { clave, actual: src, anterior: visible, fase: "espera", fundir: clave === c.clave };
}

/** La imagen nueva terminó de cargar: entra con fundido o, sin fundido, reemplaza a la anterior y la libera. */
export function imagenCargada(c: Capas, src: string, reducido: boolean): Capas {
  if (c.fase !== "espera" || src !== c.actual) return c;
  return c.fundir && !reducido ? { ...c, fase: "entra" } : { ...c, anterior: null, fase: "seco" };
}

/** Terminó el fundido (o no hay animación que esperar): la anterior se libera. */
export function fundidoTerminado(c: Capas): Capas {
  return c.fase === "entra" && c.anterior ? { ...c, anterior: null } : c;
}

/** La nueva no cargó: se queda la que hay, sin capa anterior (el visor ya dice el error por su cuenta). */
export function imagenFallida(c: Capas, src: string): Capas {
  if (src !== c.actual || !c.anterior) return c;
  return { ...c, anterior: null, fase: "seco" };
}
