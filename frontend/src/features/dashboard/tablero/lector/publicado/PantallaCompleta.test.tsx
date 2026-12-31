// @vitest-environment happy-dom
import { act, useRef } from "react";
import { createRoot } from "react-dom/client";
import { afterEach, describe, expect, it, vi } from "vitest";
import { BotonPantallaCompleta, escalaDePantalla, pantallaCompletaDisponible } from "./PantallaCompleta";

function Prueba() {
  const ref = useRef<HTMLDivElement>(null);
  return (
    <div ref={ref} id="objetivo">
      <BotonPantallaCompleta objetivo={ref} conRotulo />
    </div>
  );
}

function definir(nombre: string, valor: unknown, en: object = document) {
  Object.defineProperty(en, nombre, { configurable: true, value: valor, writable: true });
}

afterEach(() => {
  definir("fullscreenEnabled", undefined);
  definir("fullscreenElement", null);
});

describe("pantalla completa", () => {
  it("sin la API el botón no se muestra", () => {
    definir("fullscreenEnabled", false);
    expect(pantallaCompletaDisponible()).toBe(false);
    const host = document.createElement("div");
    const root = createRoot(host);
    (globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true;
    act(() => root.render(<Prueba />));
    expect(host.querySelector("button")).toBeNull();
    act(() => root.unmount());
  });

  it("pide la pantalla completa del nodo y se marca activa al entrar", async () => {
    definir("fullscreenEnabled", true);
    const pedir = vi.fn(function (this: HTMLElement) {
      definir("fullscreenElement", this);
      document.dispatchEvent(new Event("fullscreenchange"));
      return Promise.resolve();
    });
    definir("requestFullscreen", pedir, HTMLElement.prototype);
    const host = document.createElement("div");
    document.body.appendChild(host);
    const root = createRoot(host);
    act(() => root.render(<Prueba />));
    const boton = host.querySelector("button");
    expect(boton?.textContent).toBe("Pantalla completa");
    await act(async () => boton?.click());
    expect(pedir).toHaveBeenCalledTimes(1);
    expect(pedir.mock.contexts[0]).toBe(host.querySelector("#objetivo"));
    expect(boton?.getAttribute("aria-pressed")).toBe("true");
    expect(boton?.textContent).toBe("Salir de pantalla completa");
    act(() => root.unmount());
    host.remove();
  });
});

describe("ampliación de un bloque en pantalla completa", () => {
  it("crece con la pantalla, sin reducir en una chica ni pasar de tres veces", () => {
    expect(escalaDePantalla(1440, 1000)).toBe(1.6);
    expect(escalaDePantalla(800, 500)).toBe(1);
    expect(escalaDePantalla(7680, 4320)).toBe(3);
  });
});
