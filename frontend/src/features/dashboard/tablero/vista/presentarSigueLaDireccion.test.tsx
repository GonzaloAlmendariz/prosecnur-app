// @vitest-environment happy-dom
/**
 * S11: con la sala abierta, otra escena en la dirección (`desde`, que la sección lee de `foco`) lleva a esa escena,
 * también con atrás y adelante del navegador. La que la presentación avisó por `alCambiar` no la mueve otra vez.
 */
import { act } from "react";
import { createRoot, type Root } from "react-dom/client";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import { pasoNuevo } from "../modelo/operacionesDeRecorridos";
import type { Recorrido } from "../modelo/tipos";
import { Presentacion, type OpcionesDeDibujo } from "./Presentacion";

const recorrido: Recorrido = {
  id: "r1",
  nombre: "Resumen",
  estilo: "editorial",
  patron: { logo: "ninguno", estudio: false, fecha: false, numero: true, margen: "normal" },
  publicar: true, graficos: [],
  pasos: [
    pasoNuevo("s1", "portada", { titular: "Portada", construir: false }),
    pasoNuevo("s2", "grafico", { titular: "Confianza", construir: false }),
    pasoNuevo("s3", "cierre", { titular: "Cierre", construir: false }),
  ],
};
const dibujar = (i: number, _o: OpcionesDeDibujo) => (
  <div className="tb-lam-marco">
    <div className="tb-lam" data-i={i}>
      <h2 data-parte="1">{recorrido.pasos[i].titular}</h2>
    </div>
  </div>
);

let host: HTMLDivElement;
let root: Root;
beforeEach(() => {
  (globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true;
  vi.useFakeTimers();
  host = document.createElement("div");
  document.body.appendChild(host);
  root = createRoot(host);
});
afterEach(() => {
  act(() => root.unmount());
  host.remove();
  vi.useRealTimers();
});

const anuncio = () => document.querySelector(".tb-pres-anuncio")?.textContent ?? "";

describe("Presentar sigue la escena de la dirección", () => {
  it("otro `desde` con la sala abierta cambia de escena, y volver al anterior también", () => {
    const alCambiar = vi.fn();
    const montar = (desde: number) =>
      act(() => {
        root.render(<Presentacion recorrido={recorrido} desde={desde} movimientoReducido dibujar={dibujar} alSalir={() => undefined} alCambiar={alCambiar} />);
      });
    montar(0);
    expect(anuncio()).toBe("Lámina 1 de 3: Portada");
    montar(2);
    act(() => vi.advanceTimersByTime(800));
    expect(anuncio()).toBe("Lámina 3 de 3: Cierre");
    // Atrás en el navegador: la dirección vuelve a la escena 2.
    montar(1);
    act(() => vi.advanceTimersByTime(800));
    expect(anuncio()).toBe("Lámina 2 de 3: Confianza");
    expect(alCambiar).toHaveBeenLastCalledWith(1);
  });

  it("cada cambio de escena se avisa a quien monta, con la escena que se ve (la app escribe `foco` con él)", () => {
    const alCambiar = vi.fn();
    act(() => {
      root.render(<Presentacion recorrido={recorrido} desde={1} movimientoReducido dibujar={dibujar} alSalir={() => undefined} alCambiar={alCambiar} />);
    });
    const tecla = (key: string) =>
      act(() => {
        document.querySelector<HTMLElement>(".tb-pres")?.dispatchEvent(new KeyboardEvent("keydown", { key, bubbles: true }));
      });
    tecla("ArrowRight");
    act(() => vi.advanceTimersByTime(800));
    tecla("ArrowLeft");
    act(() => vi.advanceTimersByTime(800));
    tecla("ArrowLeft");
    act(() => vi.advanceTimersByTime(800));
    expect(alCambiar.mock.calls.map((c) => c[0])).toEqual([1, 2, 1, 0]);
  });

  it("el mismo `desde` de siempre no la mueve aunque se haya avanzado con el teclado", () => {
    const montar = () =>
      act(() => {
        root.render(<Presentacion recorrido={recorrido} desde={0} movimientoReducido dibujar={dibujar} alSalir={() => undefined} />);
      });
    montar();
    act(() => {
      document.querySelector<HTMLElement>(".tb-pres")?.dispatchEvent(new KeyboardEvent("keydown", { key: "ArrowRight", bubbles: true }));
    });
    act(() => vi.advanceTimersByTime(800));
    montar();
    expect(anuncio()).toBe("Lámina 2 de 3: Confianza");
  });
});
