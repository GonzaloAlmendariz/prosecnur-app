// @vitest-environment happy-dom
/**
 * Etapa 1.1 del plan de maquetas (2026-11-13): "Volver a marcos" no hacía nada,
 * porque el modo territorial lo fija el tipo del estudio. El botón secundario
 * lleva a la Ficha del estudio, donde se cambia el tipo.
 */
import { act } from "react";
import { createRoot, type Root } from "react-dom/client";
import { MemoryRouter, useLocation } from "react-router-dom";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import { EntregaTerritorial } from "../TerritorialHandoff";

(globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true;

let host: HTMLDivElement;
let root: Root;
let ubicacion = "";
beforeEach(() => { host = document.createElement("div"); document.body.appendChild(host); root = createRoot(host); });
afterEach(() => { act(() => root.unmount()); host.remove(); });

function Ubicacion() {
  const location = useLocation();
  ubicacion = `${location.pathname}${location.search}`;
  return null;
}

describe("EntregaTerritorial", () => {
  it("el botón secundario abre la Ficha del estudio", () => {
    const onOpen = vi.fn();
    act(() => root.render(
      <MemoryRouter initialEntries={["/calc-muestra?modo=territorial-handoff"]}>
        <EntregaTerritorial estado={{ clave: "listo", tipo: "Territorial aleatorio" }} onOpen={onOpen} onReintentar={vi.fn()} />
        <Ubicacion />
      </MemoryRouter>,
    ));
    expect(host.textContent ?? "").not.toContain("Volver a marcos");
    const boton = [...host.querySelectorAll("button")].find((b) => b.textContent?.trim() === "Cambiar el tipo en la Ficha del estudio");
    expect(boton).toBeDefined();
    act(() => boton?.click());
    expect(new URL(ubicacion, "http://x").searchParams.get("panel")).toBe("estudio");
    expect(onOpen).not.toHaveBeenCalled();
  });
});
