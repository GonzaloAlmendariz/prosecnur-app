/**
 * La copia del dibujo anterior al comparar (`usePartida.ts`): mientras las marcas viajan en la capa de dibujo, los
 * textos del dibujo que se fue siguen a la vista en una copia, encima del dibujo nuevo. Para que sus filas coincidan
 * con las barras que viajan, la copia lleva lo que el ajuste puso en el lugar al dibujarlo (letra, paso y aire entre
 * filas, compactado, líneas de los rótulos, foco) y las reglas de `escenario.css` y `foco.css` que leen esos atributos
 * valen también para ella (`:is(.tb-esc-bloque, .tb-partida-copia)`).
 *
 * La copia no es un lugar de la escena: no lleva `tb-esc-bloque`, ni su clave, ni sus topes de escala, así nadie la
 * cuenta, la ajusta ni la vuela. Va fuera del lugar, a su lado y en la caja que ocupaba el dibujo, para que el ajuste
 * nuevo del lugar (el del dibujo que llega) no la alcance.
 *
 * Superficie publicada: sin store, sin `src/lib`, `src/api` ni `src/components`.
 */

/** Atributos del lugar que deciden cómo se dibuja su gráfico. */
export const ATRIBUTOS_DEL_LUGAR = ["compacto", "lineas", "ajuste", "arriba", "principal", "foco-justo"] as const;

const DATASET: Readonly<Record<(typeof ATRIBUTOS_DEL_LUGAR)[number], string>> = {
  compacto: "compacto",
  lineas: "lineas",
  ajuste: "ajuste",
  arriba: "arriba",
  principal: "principal",
  "foco-justo": "focoJusto",
};

/**
 * La copia del dibujo `lam` de su lugar `slot`, tal como está ahora: las clases del lugar (sin la de lugar), sus
 * atributos de ajuste y sus variables, y el dibujo clonado sin ids ni tipo. No queda puesta en ningún sitio.
 */
export function copiaDelLugar(slot: HTMLElement, lam: HTMLElement): HTMLElement {
  const copia = document.createElement("div");
  copia.className = `${slot.className.replace(/\btb-esc-bloque\b/, "").trim()} tb-partida-copia`.trim();
  for (const a of ATRIBUTOS_DEL_LUGAR) {
    const v = slot.dataset[DATASET[a]];
    if (v !== undefined) copia.dataset[DATASET[a]] = v;
  }
  for (let i = 0; i < slot.style.length; i += 1) {
    const p = slot.style.item(i);
    if (p.startsWith("--")) copia.style.setProperty(p, slot.style.getPropertyValue(p));
  }
  const dibujo = lam.cloneNode(true) as HTMLElement;
  // Ningún estilo lee el tipo del lugar del dibujo; quien cuenta gráficos sí: la copia no dice el suyo.
  dibujo.removeAttribute("data-tipo");
  dibujo.querySelectorAll("[data-tipo]").forEach((el) => el.removeAttribute("data-tipo"));
  dibujo.querySelectorAll("[id]").forEach((el) => el.removeAttribute("id"));
  copia.appendChild(dibujo);
  return copia;
}

/** Caja en píxeles del lugar (sin la escala del marco). */
export type CajaEnElLugar = { x: number; y: number; w: number; h: number };

/**
 * Pone la copia junto a su lugar, en la caja `caja` (la del dibujo que se fue, relativa al lugar), encima del dibujo
 * que llega. La copia vuelve a ser un contenedor en columna para que su dibujo crezca en ella como en el lugar.
 */
export function ponerJuntoAlLugar(slot: HTMLElement, copia: HTMLElement, caja: CajaEnElLugar): HTMLElement {
  const c = copia.cloneNode(true) as HTMLElement;
  c.setAttribute("aria-hidden", "true");
  c.setAttribute("inert", "");
  Object.assign(c.style, {
    position: "absolute",
    boxSizing: "border-box",
    display: "flex",
    flexDirection: "column",
    left: `${slot.offsetLeft + caja.x}px`,
    top: `${slot.offsetTop + caja.y}px`,
    width: `${caja.w}px`,
    height: `${caja.h}px`,
    padding: "0",
    margin: "0",
    pointerEvents: "none",
    zIndex: "4",
  });
  (slot.parentElement ?? slot).appendChild(c);
  // Un clon recién puesto vuelve a correr las entradas de su dibujo (la barra que crece desde el eje): la copia es el
  // dibujo que ya estaba, así que llega con ellas terminadas.
  if (typeof c.getAnimations === "function") {
    for (const a of c.getAnimations({ subtree: true })) if (a.effect?.getComputedTiming().endTime !== Infinity) a.finish();
  }
  return c;
}
