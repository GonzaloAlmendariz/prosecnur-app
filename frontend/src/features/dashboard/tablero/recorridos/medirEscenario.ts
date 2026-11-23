/**
 * Dónde está cada pieza editable de la escena dibujada, en píxeles del marco del escenario: los bloques
 * (`[data-esc-clave]`), los elementos de la capa de presentación (`[data-elemento]`), el titular y el texto de apoyo.
 * Solo se mide la capa que llega (no la que sale en un viaje). La capa de edición pone sus botones encima.
 *
 * Mide con `getBoundingClientRect` en reposo: quien llama vuelve a medir al terminar el viaje y al cambiar el
 * tamaño del marco.
 */

export type Rectangulo = { x: number; y: number; w: number; h: number };

export type PiezasMedidas = {
  bloques: { clave: string; rect: Rectangulo }[];
  elementos: { id: string; rect: Rectangulo }[];
  titular: Rectangulo | null;
  apoyo: Rectangulo | null;
  /** Escala de la escena de 1280 px al ancho del marco. */
  k: number;
};

export const SIN_PIEZAS: PiezasMedidas = { bloques: [], elementos: [], titular: null, apoyo: null, k: 1 };

export function medirEscenario(marco: HTMLElement): PiezasMedidas {
  const base = marco.getBoundingClientRect();
  const capa = marco.querySelector<HTMLElement>(".tb-esc-capa:not(.is-saliendo)");
  if (!capa || !base.width) return SIN_PIEZAS;
  const rect = (el: Element): Rectangulo => {
    const r = el.getBoundingClientRect();
    return { x: r.left - base.left, y: r.top - base.top, w: r.width, h: r.height };
  };
  const visible = (r: Rectangulo) => r.w > 1 && r.h > 1;
  const bloques = [...capa.querySelectorAll<HTMLElement>(".tb-esc-bloques > [data-esc-clave]")]
    .filter((el) => el.getAttribute("data-tenue") === null && el.getAttribute("data-oculto") === null)
    .map((el) => ({ clave: el.dataset.escClave ?? "", rect: rect(el) }))
    .filter((b) => b.clave && visible(b.rect));
  const vistos = new Set<string>();
  const elementos = [...capa.querySelectorAll<Element>("[data-elemento]")].flatMap((el) => {
    const id = el.getAttribute("data-elemento") ?? "";
    if (!id || vistos.has(id)) return [];
    vistos.add(id);
    const r = rect(el);
    return visible(r) ? [{ id, rect: r }] : [];
  });
  const titular = capa.querySelector(".tb-esc-titular");
  const apoyo = capa.querySelector(".tb-esc-apoyo");
  return { bloques, elementos, titular: titular ? rect(titular) : null, apoyo: apoyo ? rect(apoyo) : null, k: base.width / 1280 };
}
