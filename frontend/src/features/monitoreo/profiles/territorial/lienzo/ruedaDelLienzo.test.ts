// @vitest-environment happy-dom
import { describe, expect, it } from "vitest";
import { desplazamientoConMayus, destinoDeLaRueda } from "./ruedaDelLienzo";

describe("rueda sobre los mapas de Monitoreo", () => {
  it("la rueda sola desplaza la página; pellizco, Ctrl, Cmd o Mayús mueven el mapa", () => {
    expect(destinoDeLaRueda({ ctrlKey: false, metaKey: false, shiftKey: false })).toBe("pagina");
    // El pellizco del trackpad llega como rueda con ctrlKey.
    expect(destinoDeLaRueda({ ctrlKey: true, metaKey: false, shiftKey: false })).toBe("mapa");
    expect(destinoDeLaRueda({ ctrlKey: false, metaKey: true, shiftKey: false })).toBe("mapa");
    expect(destinoDeLaRueda({ ctrlKey: false, metaKey: false, shiftKey: true })).toBe("mapa-con-mayus");
  });

  it("con Mayús recupera el desplazamiento que el sistema pasó a horizontal", () => {
    expect(desplazamientoConMayus({ deltaX: -120, deltaY: 0 })).toBe(-120);
    expect(desplazamientoConMayus({ deltaX: 0, deltaY: 53 })).toBe(53);
  });
});

import { act, createElement, useRef } from "react";
import { createRoot } from "react-dom/client";
import { useRuedaDelLienzo } from "./ruedaDelLienzo";

describe("filtro de la rueda en el DOM", () => {
  it("la rueda sola no llega al canvas ni se cancela; con Ctrl sí llega; con Mayús llega vertical", async () => {
    (globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true;
    let avisos = 0;
    function Prueba() {
      const ref = useRef<HTMLDivElement | null>(null);
      useRuedaDelLienzo(ref, () => { avisos += 1; });
      return createElement("div", { ref }, createElement("canvas", { id: "c" }));
    }
    const host = document.createElement("div");
    document.body.appendChild(host);
    const root = createRoot(host);
    await act(async () => root.render(createElement(Prueba)));
    const canvas = host.querySelector("canvas")!;
    const recibidas: number[] = [];
    canvas.addEventListener("wheel", (ev) => { ev.preventDefault(); recibidas.push(ev.deltaY); }, { passive: false });

    const sola = new WheelEvent("wheel", { bubbles: true, cancelable: true, deltaY: 40 });
    canvas.dispatchEvent(sola);
    expect(recibidas).toEqual([]);
    expect(sola.defaultPrevented).toBe(false);
    expect(avisos).toBe(1);

    // happy-dom no copia los modificadores del init de WheelEvent: se fijan en la instancia.
    const conCtrl = new WheelEvent("wheel", { bubbles: true, cancelable: true, deltaY: -8 });
    Object.defineProperty(conCtrl, "ctrlKey", { value: true });
    canvas.dispatchEvent(conCtrl);
    expect(recibidas).toEqual([-8]);

    const mayus = new WheelEvent("wheel", { bubbles: true, cancelable: true, deltaX: 30, deltaY: 0 });
    Object.defineProperty(mayus, "shiftKey", { value: true });
    canvas.dispatchEvent(mayus);
    expect(recibidas).toEqual([-8, 30]);
    expect(mayus.defaultPrevented).toBe(true);
    await act(async () => root.unmount());
  });
});
