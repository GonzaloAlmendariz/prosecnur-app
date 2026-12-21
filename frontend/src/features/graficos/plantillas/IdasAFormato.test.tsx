// @vitest-environment happy-dom
// Dónde se editan los colores de una plantilla (Gonzalo, 2026-12-21): los dos botones abren la pestaña Formato en la
// pieza que cambia esos colores, sin arrastrar el panel de Plantillas; con "En blanco" no se habla de reemplazar paletas.

import { act } from "react";
import { createRoot, type Root } from "react-dom/client";
import { MemoryRouter, useLocation } from "react-router-dom";
import { afterEach, beforeEach, describe, expect, it } from "vitest";
import { IdasAFormato } from "./IdasAFormato";

let host: HTMLDivElement;
let root: Root;
let ubicacion = "";

function Ubicacion() {
  const l = useLocation();
  ubicacion = `${l.pathname}${l.search}`;
  return null;
}

function montar(enBlanco: boolean) {
  act(() => {
    root.render(
      <MemoryRouter initialEntries={["/graficos?pestana=informe&foco=estilo-cliente&panel=x"]}>
        <IdasAFormato enBlanco={enBlanco} />
        <Ubicacion />
      </MemoryRouter>,
    );
  });
}

const boton = (texto: string) => [...host.querySelectorAll("button")].find((b) => b.textContent?.includes(texto))!;

beforeEach(() => {
  (globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true;
  host = document.createElement("div");
  document.body.appendChild(host);
  root = createRoot(host);
});

afterEach(() => {
  act(() => root.unmount());
  host.remove();
});

describe("IdasAFormato", () => {
  it("abre Colores de las respuestas en la pestaña Formato", () => {
    montar(false);
    act(() => boton("Colores de las respuestas").click());
    const url = new URL(ubicacion, "http://x");
    expect(url.pathname).toBe("/graficos");
    expect(url.searchParams.get("pestana")).toBe("identidad");
    expect(url.searchParams.get("foco")).toBe("colores");
    expect(url.searchParams.get("panel")).toBeNull();
  });

  it("abre Portada, sección y pie", () => {
    montar(false);
    act(() => boton("Portada, títulos, sección y pie").click());
    expect(new URL(ubicacion, "http://x").searchParams.get("foco")).toBe("partes");
  });

  it("avisa del reemplazo de paletas solo con una plantilla", () => {
    montar(false);
    expect(host.textContent).toContain("reemplazan");
    montar(true);
    expect(host.textContent).not.toContain("reemplazan");
    expect(host.textContent).toContain("Los colores y la letra se editan en la pestaña Formato.");
  });
});
