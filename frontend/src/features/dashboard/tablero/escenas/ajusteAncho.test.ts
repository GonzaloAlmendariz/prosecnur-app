// @vitest-environment happy-dom
/**
 * Un mapa de calor comparado con muchos grupos no esconde columnas (revisión del 2026-11-23): en la escena no hay
 * desplazamiento a lo ancho, así que el ajuste baja la escala del bloque hasta que entran todas las columnas.
 */
import { describe, expect, it } from "vitest";

import { ajustarBloque, ajustarBloquesDeEscena, centrarJuntos } from "./ajuste";

const caja = (w: number, h: number) => ({ x: 0, y: 0, left: 0, top: 0, right: w, bottom: h, width: w, height: h, toJSON: () => ({}) }) as DOMRect;

function montar(anchoDeLaRejilla: (zoom: number) => number) {
  const slot = document.createElement("div");
  slot.className = "tb-esc-bloque";
  slot.dataset.zoomMax = "2";
  slot.dataset.zoomMin = "0.6";
  slot.innerHTML = `<div class="tb-lam-bloque" data-tipo="mapa_calor"><article class="tb-bloque"><div class="tb-bloque-cuerpo"><div class="tb-calor"></div></div></article></div>`;
  document.body.appendChild(slot);
  const lugar = slot.querySelector<HTMLElement>(".tb-lam-bloque") as HTMLElement;
  const articulo = slot.querySelector<HTMLElement>(".tb-bloque") as HTMLElement;
  const rejilla = slot.querySelector<HTMLElement>(".tb-calor") as HTMLElement;
  const zoom = () => Number(lugar.style.getPropertyValue("--lam-zoom")) || 1;
  lugar.getBoundingClientRect = () => caja(600, 400);
  articulo.getBoundingClientRect = () => caja(500, 300);
  Object.defineProperty(rejilla, "clientWidth", { configurable: true, get: () => 500 });
  Object.defineProperty(rejilla, "scrollWidth", { configurable: true, get: () => anchoDeLaRejilla(zoom()) });
  return slot;
}

describe("el ajuste respeta el ancho del mapa de calor", () => {
  it("con columnas que no entran a la escala mayor, baja la escala hasta que entran todas", () => {
    // Las columnas miden 300 px por punto de escala: a 2 piden 600 px y el lugar da 500.
    const slot = montar((z) => 300 * z);
    const r = ajustarBloque(slot);
    expect(r?.lleno).toBe(false);
    expect(r?.zoom).toBeLessThanOrEqual(1.67);
    expect(r?.zoom).toBeGreaterThan(1.5);
    slot.remove();
  });

  it("si las columnas entran, queda en la escala mayor", () => {
    const slot = montar(() => 480);
    expect(ajustarBloque(slot)?.zoom).toBe(2);
    slot.remove();
  });

  it("dos gráficos comparados de la misma escena quedan con la misma letra: la menor de las dos", () => {
    const raiz = document.createElement("div");
    const a = montar((z) => 300 * z);
    const b = montar(() => 480);
    for (const s of [a, b]) {
      s.dataset.formaComparada = "calor";
      raiz.appendChild(s);
    }
    document.body.appendChild(raiz);
    ajustarBloquesDeEscena(raiz);
    const zoom = (s: HTMLElement) => s.querySelector<HTMLElement>(".tb-lam-bloque")?.style.getPropertyValue("--lam-zoom");
    expect(zoom(a)).toBe(zoom(b));
    expect(Number(zoom(b))).toBeLessThan(2);
    raiz.remove();
  });

  it("lado a lado, el conjunto baja la mitad de lo que le sobra al más alto: ni desalineados ni con el vacío solo abajo", () => {
    const par = [300, 200].map((alto) => {
      const slot = document.createElement("div");
      slot.innerHTML = `<div class="tb-lam-bloque"><article class="tb-bloque"></article></div>`;
      const lugar = slot.querySelector<HTMLElement>(".tb-lam-bloque") as HTMLElement;
      (slot.querySelector(".tb-bloque") as HTMLElement).getBoundingClientRect = () => caja(400, alto);
      lugar.getBoundingClientRect = () => caja(400, 400);
      slot.getBoundingClientRect = () => caja(400, 440);
      Object.defineProperty(slot, "offsetHeight", { configurable: true, get: () => 440 });
      return slot;
    });
    centrarJuntos(par);
    // Al más alto le sobran 100 px: los dos bajan 50.
    expect(par.map((s) => s.style.getPropertyValue("--esc-desfase"))).toEqual(["50px", "50px"]);
  });
});
