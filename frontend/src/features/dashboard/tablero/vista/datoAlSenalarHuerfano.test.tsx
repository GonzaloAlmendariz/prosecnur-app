// @vitest-environment happy-dom
/**
 * El dato al señalar no queda fijo en la sala (prueba con un estudio real, D10): al pasar los controles a la esfera, la
 * marca que lo abrió se fue sin avisar y el dato quedaba en la esquina superior izquierda.
 */
import { act, useContext, useEffect } from "react";
import { createRoot, type Root } from "react-dom/client";
import { afterEach, beforeEach, describe, expect, it } from "vitest";
import { resultadoDePrueba } from "../bloques/pruebaDeBloques";
import { ContextoDelSenalar } from "../escenas/datoAlSenalar";
import { ProveedorDelSenalar } from "./DatoAlSenalar";

(globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true;

const r = resultadoDePrueba("frecuencia", 400, [["1", "En otra región del Perú", 0.258, 16, "publicable", 62]]);

function Marca() {
  const senalar = useContext(ContextoDelSenalar);
  useEffect(() => {
    senalar?.({ celda: r.celdas[0], resultado: r, comparado: false, bloque: "b" });
  }, [senalar]);
  return <span data-marca="si">marca</span>;
}

let raiz: Root;
let sala: HTMLElement;
let host: HTMLElement;
beforeEach(() => {
  sala = document.createElement("div");
  host = document.createElement("div");
  document.body.append(sala, host);
  raiz = createRoot(host);
});
afterEach(() => {
  act(() => raiz.unmount());
  document.body.innerHTML = "";
});

const dato = () => sala.querySelector(".tb-dato");

describe("dato al señalar sin lugar", () => {
  it("sin puntero ni teclado no se muestra; con el puntero, sí; tocar un control de la sala lo cierra", () => {
    act(() => {
      raiz.render(
        <ProveedorDelSenalar activo sala={sala} minimo={{ suprimir: 5, insuficiente: 30 }}>
          <Marca />
        </ProveedorDelSenalar>,
      );
    });
    expect(dato()).toBeNull();
    act(() => {
      window.dispatchEvent(new PointerEvent("pointermove", { clientX: 300, clientY: 200, pointerType: "mouse" }));
    });
    expect(dato()?.textContent).toContain("En otra región del Perú");
    const control = document.createElement("button");
    document.body.appendChild(control);
    act(() => {
      control.dispatchEvent(new PointerEvent("pointerdown", { bubbles: true, pointerType: "mouse" }));
    });
    expect(dato()).toBeNull();
  });
});
