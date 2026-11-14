// @vitest-environment happy-dom
// El botón "Atajos" de Codificar: la tecla ? lo abre (salvo escribiendo en un campo) y la lista dice las
// teclas de la vista; Mayús para sumar un código solo aparece donde la pregunta lo admite.
import { act } from "react";
import { createRoot, type Root } from "react-dom/client";
import { afterEach, beforeEach, describe, expect, test } from "vitest";
import { AtajosDeCodificar, atajosDeCodificar } from "./AyudaDeTeclas";

let host: HTMLDivElement;
let root: Root;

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

const panel = () => document.querySelector<HTMLElement>('[role="dialog"][aria-label="Atajos de teclado"]');

function pulsar(destino: EventTarget, key: string) {
  act(() => {
    destino.dispatchEvent(new KeyboardEvent("keydown", { key, bubbles: true, cancelable: true }));
  });
}

describe("atajos de Codificar", () => {
  test("Mayús para sumar otro código solo donde la pregunta admite varios", () => {
    const sumar = (vista: "tarjetas" | "tabla", varios: boolean) =>
      atajosDeCodificar(vista, varios, false).some((a) => a.teclas.includes("Mayús") && a.accion.startsWith("Sumar otro código"));
    expect(sumar("tarjetas", false)).toBe(false);
    expect(sumar("tarjetas", true)).toBe(true);
    expect(sumar("tabla", false)).toBe(false);
    expect(sumar("tabla", true)).toBe(true);
  });

  test("deshacer se rotula con la tecla del sistema", () => {
    expect(atajosDeCodificar("tarjetas", false, true).at(-1)?.teclas).toEqual(["⌘Z"]);
    expect(atajosDeCodificar("tarjetas", false, false).at(-1)?.teclas).toEqual(["Ctrl+Z"]);
  });

  test("la tecla ? abre el panel con las teclas de la vista", () => {
    act(() => root.render(<AtajosDeCodificar vista="tabla" permiteVarios={false} />));
    const boton = host.querySelector<HTMLButtonElement>('button[aria-keyshortcuts="?"]');
    expect(boton?.textContent).toContain("Atajos");
    expect(panel()).toBeNull();

    pulsar(document.body, "?");
    expect(panel()?.textContent).toContain("Atajos de la tabla");
    expect(boton?.getAttribute("aria-expanded")).toBe("true");
  });

  test("atiende ? antes que la ayuda general de la app, aunque esta escuche desde antes", () => {
    // La ayuda general (PaletaDeComandos) escucha en window desde que monta el Layout y se retira si la
    // tecla ya fue atendida: tiene que verla atendida aunque se haya registrado primero.
    let vistaAtendida: boolean | null = null;
    const general = (e: KeyboardEvent) => {
      if (e.key === "?") vistaAtendida = e.defaultPrevented;
    };
    window.addEventListener("keydown", general);
    try {
      act(() => root.render(<AtajosDeCodificar vista="tarjetas" permiteVarios={false} />));
      pulsar(document.body, "?");
      expect(vistaAtendida).toBe(true);
    } finally {
      window.removeEventListener("keydown", general);
    }
  });

  test("escribiendo en un campo, ? es un carácter y no abre nada", () => {
    act(() =>
      root.render(
        <>
          <input aria-label="Buscar" />
          <AtajosDeCodificar vista="tarjetas" permiteVarios={false} />
        </>,
      ),
    );
    const campo = host.querySelector("input");
    if (!campo) throw new Error("sin campo");
    pulsar(campo, "?");
    expect(panel()).toBeNull();
  });
});
