// @vitest-environment happy-dom
import { act } from "react";
import { createRoot } from "react-dom/client";
import { describe, expect, it } from "vitest";
import { TituloDeVentana, tituloDeVentana } from "./TituloDeVentana";

(globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true;

describe("título de la ventana", () => {
  it("nombra el estudio y el módulo; sin proyecto queda el nombre de la app", () => {
    expect(tituloDeVentana("UNSA 2026", "Monitoreo")).toBe("UNSA 2026: Monitoreo");
    expect(tituloDeVentana("UNSA 2026", null)).toBe("UNSA 2026");
    expect(tituloDeVentana("  ", "Monitoreo")).toBe("Prosecnur");
    expect(tituloDeVentana(null, null)).toBe("Prosecnur");
  });

  it("React 19 lo sube al <head> y lo cambia al cambiar de módulo", () => {
    const host = document.createElement("div");
    document.body.appendChild(host);
    const root = createRoot(host);
    act(() => root.render(<TituloDeVentana proyecto="UNSA 2026" modulo="Monitoreo" />));
    expect(document.head.querySelector("title")?.textContent).toBe("UNSA 2026: Monitoreo");
    expect(host.querySelector("title")).toBeNull();
    act(() => root.render(<TituloDeVentana proyecto="UNSA 2026" modulo="Procesamiento" />));
    expect(document.title).toBe("UNSA 2026: Procesamiento");
    act(() => root.unmount());
    host.remove();
  });
});
