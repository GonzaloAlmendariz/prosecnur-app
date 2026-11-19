// @vitest-environment happy-dom
// C7 y C8: subir, bajar y quitar un código deslizan las tarjetas; el código quitado se funde en una copia inerte.
import { act, useRef } from "react";
import { createRoot, type Root } from "react-dom/client";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { CURVA_CERRAR, CURVA_CRUZAR, planDeDeslizamiento, useDeslizarTarjetas, VIGENCIA_DE_LA_FOTO_MS, type Caja } from "./useDeslizarTarjetas";

(globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true;

const caja = (x: number, y: number): Caja => ({ x, y, ancho: 200, alto: 120 });

describe("planDeDeslizamiento", () => {
  it("al cruzar dos códigos, los dos se deslizan con la curva de cruzar", () => {
    const antes = new Map([["a", caja(0, 0)], ["b", caja(210, 0)], ["c", caja(0, 130)]]);
    const despues = new Map([["b", caja(0, 0)], ["a", caja(210, 0)], ["c", caja(0, 130)]]);
    expect(planDeDeslizamiento(antes, despues)).toEqual({
      quitados: [],
      desplazamientos: [{ id: "b", dx: 210, dy: 0 }, { id: "a", dx: -210, dy: 0 }],
      curva: CURVA_CRUZAR,
    });
  });
  it("al quitar uno, sale ese y los de después cierran el hueco con la curva de salida", () => {
    const antes = new Map([["a", caja(0, 0)], ["b", caja(210, 0)], ["c", caja(0, 130)]]);
    const despues = new Map([["a", caja(0, 0)], ["c", caja(210, 0)]]);
    expect(planDeDeslizamiento(antes, despues)).toEqual({ quitados: ["b"], desplazamientos: [{ id: "c", dx: -210, dy: 130 }], curva: CURVA_CERRAR });
  });
  it("si aparece un código no anima: eso lo hace el gesto de recién agregado", () => {
    const antes = new Map([["a", caja(0, 0)]]);
    expect(planDeDeslizamiento(antes, new Map([["a", caja(0, 0)], ["n", caja(210, 0)]]))).toBeNull();
  });
  it("sin cambios no anima", () => {
    const antes = new Map([["a", caja(0, 0)]]);
    expect(planDeDeslizamiento(antes, new Map([["a", caja(0, 0.2)]]))).toBeNull();
  });
});

// Una lista de mentira: cada celda mide según su posición en la rejilla de dos columnas (210 x 130).
let host: HTMLDivElement;
let root: Root;
let fotografiar: () => void = () => undefined;
const animaciones: { nodo: Element; cuadros: Keyframe[]; opciones: KeyframeAnimationOptions }[] = [];

function Lista({ ids }: { ids: string[] }) {
  const ref = useRef<HTMLUListElement>(null);
  fotografiar = useDeslizarTarjetas(ref, ids);
  return (
    <ul ref={ref}>
      {ids.map((id) => (
        <li key={id} data-codigo-id={id} data-qa-geometry-member="">
          <button type="button">{id}</button>
        </li>
      ))}
    </ul>
  );
}

beforeEach(() => {
  animaciones.length = 0;
  vi.spyOn(HTMLElement.prototype, "getBoundingClientRect").mockImplementation(function (this: HTMLElement) {
    const padre = this.parentElement;
    const i = this.tagName === "LI" && padre ? Array.from(padre.children).filter((n) => n.hasAttribute("data-codigo-id")).indexOf(this) : -1;
    const x = i < 0 ? 0 : (i % 2) * 210;
    const y = i < 0 ? 0 : Math.floor(i / 2) * 130;
    return { left: x, top: y, width: 200, height: 120, right: x + 200, bottom: y + 120, x, y, toJSON: () => ({}) } as DOMRect;
  });
  (HTMLElement.prototype as unknown as { animate: unknown }).animate = function (this: Element, cuadros: Keyframe[], opciones: KeyframeAnimationOptions) {
    animaciones.push({ nodo: this, cuadros, opciones });
    return { onfinish: null, oncancel: null };
  };
  host = document.createElement("div");
  document.body.appendChild(host);
  root = createRoot(host);
});
afterEach(() => {
  act(() => root.unmount());
  host.remove();
  vi.restoreAllMocks();
  delete (HTMLElement.prototype as unknown as { animate?: unknown }).animate;
});

describe("useDeslizarTarjetas", () => {
  it("al subir un código las dos tarjetas se cruzan desde su sitio de antes", () => {
    act(() => root.render(<Lista ids={["a", "b", "c"]} />));
    fotografiar();
    act(() => root.render(<Lista ids={["b", "a", "c"]} />));
    const movidas = animaciones.map((a) => [a.nodo.getAttribute("data-codigo-id"), a.cuadros[0]!.transform, a.opciones.easing]);
    expect(movidas).toEqual([
      ["b", "translate(210px, 0px)", CURVA_CRUZAR],
      ["a", "translate(-210px, 0px)", CURVA_CRUZAR],
    ]);
  });

  it("al quitar un código, una copia inerte se funde en su celda y las de después cierran el hueco", () => {
    act(() => root.render(<Lista ids={["a", "b", "c"]} />));
    fotografiar();
    act(() => root.render(<Lista ids={["a", "c"]} />));
    const copia = host.querySelector<HTMLElement>("[data-codigo-saliendo]");
    expect(copia?.getAttribute("aria-hidden")).toBe("true");
    expect(copia?.hasAttribute("inert")).toBe(true);
    expect(copia?.hasAttribute("data-codigo-id")).toBe(false);
    expect(copia?.hasAttribute("data-qa-geometry-member")).toBe(false);
    expect(copia?.style.left).toBe("210px");
    const fundido = animaciones.find((a) => a.nodo === copia);
    expect(fundido?.cuadros[1]).toMatchObject({ opacity: 0 });
    const c = animaciones.find((a) => a.nodo.getAttribute("data-codigo-id") === "c");
    expect(c?.cuadros[0]!.transform).toBe("translate(-210px, 130px)");
    expect(c?.opciones.easing).toBe(CURVA_CERRAR);
  });

  it("un cambio sin gesto en la lista (o con una foto vieja) no se anima", () => {
    act(() => root.render(<Lista ids={["a", "b"]} />));
    act(() => root.render(<Lista ids={["b", "a"]} />));
    expect(animaciones).toHaveLength(0);
    const ahora = Date.now();
    const reloj = vi.spyOn(Date, "now").mockReturnValue(ahora);
    fotografiar();
    reloj.mockReturnValue(ahora + VIGENCIA_DE_LA_FOTO_MS + 1);
    act(() => root.render(<Lista ids={["a", "b"]} />));
    expect(animaciones).toHaveLength(0);
  });

  it("con movimiento reducido no anima", () => {
    const original = window.matchMedia;
    window.matchMedia = ((q: string) => ({ matches: q.includes("reduce"), media: q, addEventListener() {}, removeEventListener() {} })) as unknown as typeof window.matchMedia;
    try {
      act(() => root.render(<Lista ids={["a", "b"]} />));
      fotografiar();
      act(() => root.render(<Lista ids={["b", "a"]} />));
      expect(animaciones).toHaveLength(0);
    } finally {
      window.matchMedia = original;
    }
  });
});
