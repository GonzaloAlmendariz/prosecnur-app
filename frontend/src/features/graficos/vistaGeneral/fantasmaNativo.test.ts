// @vitest-environment happy-dom
// El fantasma del arrastre nativo de la Vista general es un clon de la tarjeta o de la cabecera del capítulo: no lleva
// `data-vg-tarjeta` ni ids (el FLIP consulta por ese atributo) y se retira en el siguiente cuadro o en `dragend`.
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { clonSinIdentidad, fijarFantasmaNativo, retirarFantasmaNativo } from "./fantasmaNativo";

let tarjeta: HTMLElement;
beforeEach(() => {
  document.body.innerHTML = `<div class="pulso-f6-vg" data-tamano="chico"><ul>
    <li class="pulso-f6-vg-tarjeta" data-vg-tarjeta="a" id="t-a" draggable="true" tabindex="0"><span id="x" data-vg-tarjeta="interno">Edad</span></li>
  </ul></div>`;
  tarjeta = document.querySelector<HTMLElement>("[data-vg-tarjeta='a']")!;
});
afterEach(() => { retirarFantasmaNativo(); vi.restoreAllMocks(); document.body.innerHTML = ""; });

const arrastre = (setDragImage: ReturnType<typeof vi.fn>) =>
  ({ dataTransfer: { setDragImage } as unknown as DataTransfer, clientX: 30, clientY: 20 });

describe("fantasma del arrastre nativo", () => {
  it("el clon no lleva data-vg-tarjeta ni ids, y la tarjeta real los conserva", () => {
    const clon = clonSinIdentidad(tarjeta);
    expect(clon.outerHTML).not.toContain("data-vg-tarjeta");
    expect(clon.outerHTML).not.toContain("id=");
    expect(clon.outerHTML).not.toContain("draggable");
    expect(clon.textContent).toBe("Edad");
    expect(tarjeta.dataset.vgTarjeta).toBe("a");
    expect(tarjeta.id).toBe("t-a");
  });

  it("entrega el clon a setDragImage con el punto del puntero y no duplica el atributo en el documento", () => {
    const setDragImage = vi.fn();
    const envoltorio = fijarFantasmaNativo(arrastre(setDragImage), tarjeta)!;
    expect(setDragImage).toHaveBeenCalledTimes(1);
    expect(setDragImage.mock.calls[0][0]).toBe(envoltorio);
    expect(envoltorio.dataset.tamano).toBe("chico");
    expect(document.body.contains(envoltorio)).toBe(true);
    expect(document.querySelectorAll("[data-vg-tarjeta]")).toHaveLength(2); // la tarjeta real y su hijo de prueba
    expect(envoltorio.querySelector("[data-vg-tarjeta]")).toBeNull();
  });

  it("se retira en el siguiente cuadro", async () => {
    const envoltorio = fijarFantasmaNativo(arrastre(vi.fn()), tarjeta)!;
    expect(document.body.contains(envoltorio)).toBe(true);
    await new Promise((r) => requestAnimationFrame(() => r(null)));
    await new Promise((r) => setTimeout(r, 0));
    expect(document.body.contains(envoltorio)).toBe(false);
  });

  it("se retira en dragend si el cuadro no llegó", () => {
    vi.spyOn(globalThis, "requestAnimationFrame").mockImplementation(() => 0);
    const envoltorio = fijarFantasmaNativo(arrastre(vi.fn()), tarjeta)!;
    expect(document.body.contains(envoltorio)).toBe(true);
    retirarFantasmaNativo();
    expect(document.body.contains(envoltorio)).toBe(false);
  });

  it("sin setDragImage (navegador sin soporte) no hace nada", () => {
    expect(fijarFantasmaNativo({ dataTransfer: {} as DataTransfer, clientX: 0, clientY: 0 }, tarjeta)).toBeNull();
    expect(document.querySelector(".pulso-f6-vg-fantasma-nativo")).toBeNull();
  });
});
