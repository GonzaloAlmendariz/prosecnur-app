// @vitest-environment happy-dom
/**
 * M4-4: la fila de ajuste de Población, Muestra y Manzanas es un solo botón. Antes solo respondía el "Ajustar" de
 * 70 por 24 px; la tarjeta con el valor vigente no hacía nada. Debe seguir abriendo la ventana en su grupo
 * (`?panel=ajustes&foco=<grupo>`) y no anidar botones.
 */
import { act } from "react";
import { createRoot, type Root } from "react-dom/client";
import { MemoryRouter, useLocation } from "react-router-dom";
import { afterEach, beforeEach, describe, expect, it } from "vitest";

import { AccesoAjustes } from "./AccesoAjustes";

(globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true;

let raiz: Root;
let caja: HTMLDivElement;
let ruta = "";
function Espia() { const l = useLocation(); ruta = l.search; return null; }

beforeEach(() => {
  caja = document.createElement("div");
  document.body.appendChild(caja);
  raiz = createRoot(caja);
  ruta = "";
  act(() => {
    raiz.render(
      <MemoryRouter initialEntries={["/hojas-ruta?seccion=poblacion"]}>
        <AccesoAjustes grupo="cuotas" titulo="Dimensiones de cuota" valor="6 rangos de edad, por sexo" />
        <Espia />
      </MemoryRouter>,
    );
  });
});
afterEach(() => { act(() => raiz.unmount()); caja.remove(); });

describe("AccesoAjustes", () => {
  it("la fila entera es un solo botón con el nombre accesible de siempre", () => {
    const botones = caja.querySelectorAll("button");
    expect(botones).toHaveLength(1);
    expect(botones[0].getAttribute("aria-label")).toBe("Ajustar dimensiones de cuota");
    expect(botones[0].textContent).toContain("Dimensiones de cuota");
    expect(botones[0].textContent).toContain("6 rangos de edad, por sexo");
    expect(botones[0].querySelector("button")).toBeNull();
  });

  it("pulsar el valor, y no solo el rótulo, abre la ventana en su grupo", () => {
    const valor = caja.querySelector("b");
    expect(valor).not.toBeNull();
    act(() => { valor?.dispatchEvent(new MouseEvent("click", { bubbles: true })); });
    expect(new URLSearchParams(ruta).get("panel")).toBe("ajustes");
    expect(new URLSearchParams(ruta).get("foco")).toBe("cuotas");
  });
});
