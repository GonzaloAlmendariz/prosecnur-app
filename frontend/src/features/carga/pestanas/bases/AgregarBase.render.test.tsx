// @vitest-environment happy-dom
// El error de una subida hecha desde "Agregar base" se dibujaba en la pila de
// avisos de la página, detrás del velo del diálogo: el usuario no veía nada.
import { act } from "react";
import { createRoot, type Root } from "react-dom/client";
import { MemoryRouter, useNavigate } from "react-router-dom";
import { afterEach, beforeEach, describe, expect, test, vi } from "vitest";

import { AgregarBase, type AgregarBaseProps } from "./AgregarBase";

const props = (errorDeCarga: string): AgregarBaseProps => ({
  varias: false, estrategia: "integrated", estudio: null, cambiaFuente: false, ocupado: false,
  onOrigen: () => undefined, panelPlataforma: null, panelMonitoreo: null,
  subidaDeUnaBase: <p>Tarjetas de subida</p>, onEstudioCambiado: async () => undefined,
  onBaseSavRegistrada: () => undefined, entradasPrevistas: 1, entradasMinimas: 0,
  onEntradasPrevistas: () => undefined, hayFormularioDeSesion: false, errorDeCarga,
});

let host: HTMLDivElement;
let root: Root;
beforeEach(() => {
  host = document.createElement("div");
  document.body.appendChild(host);
  root = createRoot(host);
});
afterEach(() => {
  act(() => root.unmount());
  host.remove();
});

function pintar(errorDeCarga: string) {
  act(() => {
    root.render(
      <MemoryRouter initialEntries={["/carga?panel=agregar-base&foco=archivos"]}>
        <AgregarBase {...props(errorDeCarga)} />
      </MemoryRouter>,
    );
  });
}

describe("AgregarBase", () => {
  test("el error de la carga se ve dentro del diálogo", () => {
    pintar("El archivo no tiene la hoja \"survey\" de un formulario XLSForm.");
    const dialogo = document.querySelector("[role='dialog']");
    expect(dialogo?.textContent).toContain("Tarjetas de subida");
    expect(dialogo?.textContent).toContain("No se pudo completar la carga");
    expect(dialogo?.textContent).toContain("no tiene la hoja \"survey\"");
  });

  test("sin error no dibuja el aviso", () => {
    pintar("");
    expect(document.querySelector("[role='dialog']")?.textContent).not.toContain("No se pudo completar la carga");
  });

  test("al cerrarse conserva su último contenido mientras corre la animación de salida", () => {
    // happy-dom no anima: se declara una animación distinta al abrir y al cerrar para que la primitiva espere el fin de la salida.
    const real = window.getComputedStyle.bind(window);
    const espia = vi.spyOn(window, "getComputedStyle").mockImplementation((el: Element, pseudo?: string | null) => {
      const estilo = real(el, pseudo);
      if (el instanceof HTMLElement && el.getAttribute("role") === "dialog") {
        return new Proxy(estilo, { get: (t, k) => (k === "animationName" ? (el.getAttribute("data-state") === "closed" ? "salida" : "entra") : Reflect.get(t, k)) });
      }
      return estilo;
    });
    let cerrar: () => void = () => undefined;
    function Cierre() {
      const navigate = useNavigate();
      cerrar = () => navigate("/carga", { replace: true });
      return null;
    }
    try {
      act(() => {
        root.render(
          <MemoryRouter initialEntries={["/carga?panel=agregar-base&foco=archivos"]}>
            <Cierre />
            <AgregarBase {...props("")} />
          </MemoryRouter>,
        );
      });
      expect(document.querySelector("[role='dialog']")?.textContent).toContain("Tarjetas de subida");
      act(() => cerrar());
      // La dirección ya no trae panel ni origen, pero el diálogo sigue en pantalla con el cuerpo de antes.
      const saliendo = document.querySelector("[role='dialog']");
      expect(saliendo).not.toBeNull();
      expect(saliendo?.textContent).toContain("Tarjetas de subida");
      expect(saliendo?.textContent).not.toContain("Origen de la base");
    } finally {
      espia.mockRestore();
    }
  });
});
