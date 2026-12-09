// @vitest-environment happy-dom
import { act } from "react";
import { createRoot } from "react-dom/client";
import { renderToStaticMarkup } from "react-dom/server";
import { MemoryRouter, Route, Routes, useLocation } from "react-router-dom";
import { afterEach, describe, expect, it, vi } from "vitest";

import { AbrirEnModulo, rotuloAbrirEnModulo } from "./AbrirEnModulo";

(globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true;

afterEach(() => {
  document.body.innerHTML = "";
});

describe("AbrirEnModulo", () => {
  it("nombra el destino con el título del módulo, el mismo del Home", () => {
    expect(rotuloAbrirEnModulo("monitoreo")).toBe("Abrir Monitoreo");
    expect(rotuloAbrirEnModulo("material-campo")).toBe("Abrir Material de campo");
    expect(rotuloAbrirEnModulo("monitoreo", "Fuentes")).toBe("Abrir Fuentes en Monitoreo");
  });

  it("lleva el ícono del destino en su tono y la flecha de navegación del kit", () => {
    const html = renderToStaticMarkup(
      <MemoryRouter><AbrirEnModulo modulo="monitoreo" /></MemoryRouter>,
    );
    expect(html).toContain("pulso-button--secondary");
    expect(html).toContain("pulso-button--nav");
    expect(html).toContain('data-modulo-destino="monitoreo"');
    expect(html).toContain("--pulso-abrir-tono:var(--pulso-module-monitoring)");
    expect(html).toContain("pulso-abrir-en-modulo-icono");
    expect(html).toContain("pulso-button-nav-arrow");
  });

  it("navega a la ruta pedida, o al módulo, después de onAntes", async () => {
    const orden: string[] = [];
    const onAntes = vi.fn(() => orden.push("antes"));
    function Donde() {
      const l = useLocation();
      orden.push(`ruta:${l.pathname}${l.search}`);
      return null;
    }
    const host = document.createElement("div");
    document.body.appendChild(host);
    const root = createRoot(host);
    await act(async () => {
      root.render(
        <MemoryRouter initialEntries={["/material-campo"]}>
          <Routes>
            <Route path="/material-campo" element={<AbrirEnModulo modulo="monitoreo" ruta="/monitoreo?seccion=insumos" onAntes={onAntes} />} />
            <Route path="/monitoreo" element={<Donde />} />
          </Routes>
        </MemoryRouter>,
      );
    });
    await act(async () => {
      host.querySelector("button")!.click();
    });
    expect(onAntes).toHaveBeenCalledOnce();
    expect(orden).toEqual(["antes", "ruta:/monitoreo?seccion=insumos"]);
    root.unmount();
  });
});
