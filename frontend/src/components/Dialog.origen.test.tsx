// @vitest-environment happy-dom
/**
 * Origen de apertura del diálogo del kit (W8): con una interacción reciente el contenido recibe
 * `--pulso-origen-x/y` acotadas; sin ella no se escribe nada y el marcado queda como antes.
 */
import { act, useState } from "react";
import { createRoot, type Root } from "react-dom/client";
import { afterEach, beforeEach, describe, expect, test, vi } from "vitest";
import { Dialog } from "./Dialog";
import { Sideover } from "./Sideover";
import { olvidarOrigen } from "./origenDeApertura";

let host: HTMLDivElement;
let root: Root;
const original = {
  rect: HTMLElement.prototype.getBoundingClientRect,
  ancho: Object.getOwnPropertyDescriptor(HTMLElement.prototype, "offsetWidth"),
  alto: Object.getOwnPropertyDescriptor(HTMLElement.prototype, "offsetHeight"),
};

function rect(left: number, top: number, width: number, height: number): DOMRect {
  return { left, top, width, height, right: left + width, bottom: top + height, x: left, y: top, toJSON: () => ({}) } as DOMRect;
}

beforeEach(() => {
  (globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true;
  // Layout simulado: el botón arriba a la derecha (1300,20 de 100x40) y el diálogo de 720x400 centrado en 1440x1000,
  // medido a mitad de su escala inicial (0.96 alrededor del centro): el centro no se mueve.
  HTMLElement.prototype.getBoundingClientRect = function (this: HTMLElement) {
    if (this.tagName === "BUTTON" && this.textContent === "Abrir") return rect(1300, 20, 100, 40);
    if (this.classList.contains("pulso-overlay")) return rect(374.4, 308, 691.2, 384);
    return rect(0, 0, 0, 0);
  };
  Object.defineProperty(HTMLElement.prototype, "offsetWidth", {
    configurable: true,
    get(this: HTMLElement) { return this.classList.contains("pulso-overlay") ? 720 : 0; },
  });
  Object.defineProperty(HTMLElement.prototype, "offsetHeight", {
    configurable: true,
    get(this: HTMLElement) { return this.classList.contains("pulso-overlay") ? 400 : 0; },
  });
  host = document.createElement("div");
  document.body.appendChild(host);
  root = createRoot(host);
  olvidarOrigen();
});

afterEach(() => {
  act(() => root.unmount());
  host.remove();
  document.body.innerHTML = "";
  HTMLElement.prototype.getBoundingClientRect = original.rect;
  if (original.ancho) Object.defineProperty(HTMLElement.prototype, "offsetWidth", original.ancho);
  if (original.alto) Object.defineProperty(HTMLElement.prototype, "offsetHeight", original.alto);
});

function Demo({ lateral = false }: { lateral?: boolean }) {
  const [abierto, setAbierto] = useState(false);
  const Overlay = lateral ? Sideover : Dialog;
  return (
    <>
      <button type="button" onClick={() => setAbierto(true)}>Abrir</button>
      <Overlay open={abierto} onOpenChange={setAbierto} title="Demo" module={null}>
        <p>cuerpo</p>
      </Overlay>
    </>
  );
}

function boton(): HTMLButtonElement {
  const b = Array.from(document.querySelectorAll("button")).find((x) => x.textContent === "Abrir");
  if (!b) throw new Error("sin botón");
  return b;
}

function contenido(): HTMLElement {
  const el = document.querySelector<HTMLElement>(".pulso-overlay");
  if (!el) throw new Error("sin diálogo");
  return el;
}

describe("Dialog: origen de apertura", () => {
  test("con interacción reciente escribe las dos variables, acotadas a 40 % por fuera", () => {
    act(() => root.render(<Demo />));
    act(() => {
      boton().dispatchEvent(new Event("pointerdown", { bubbles: true }));
      boton().click();
    });
    const el = contenido();
    // Centro del botón (1350, 40) relativo a la caja final (360, 300): x = 990 dentro de [−288, 1008]; y = −260
    // acotado a −160.
    expect(el.style.getPropertyValue("--pulso-origen-x")).toBe("990px");
    expect(el.style.getPropertyValue("--pulso-origen-y")).toBe("-160px");
  });

  test("con Enter sobre el disparador también toma su origen", () => {
    act(() => root.render(<Demo />));
    act(() => {
      boton().focus();
      boton().dispatchEvent(new KeyboardEvent("keydown", { key: "Enter", bubbles: true }));
      boton().click();
    });
    expect(contenido().style.getPropertyValue("--pulso-origen-x")).toBe("990px");
  });

  test("sin interacción reciente no escribe nada", () => {
    act(() => root.render(<Demo />));
    act(() => boton().click());
    const el = contenido();
    expect(el.style.getPropertyValue("--pulso-origen-x")).toBe("");
    expect(el.style.getPropertyValue("--pulso-origen-y")).toBe("");
    expect(el.getAttribute("style") ?? "").not.toContain("--pulso-origen");
  });

  test("un nuevo render con el origen ya caducado no borra las variables", () => {
    function ConTitulo() {
      const [abierto, setAbierto] = useState(false);
      const [n, setN] = useState(0);
      return (
        <>
          <button type="button" onClick={() => setAbierto(true)}>Abrir</button>
          <Dialog open={abierto} onOpenChange={setAbierto} title={`Demo ${n}`} module={null}>
            <button type="button" onClick={() => setN((v) => v + 1)}>Otro</button>
          </Dialog>
        </>
      );
    }
    act(() => root.render(<ConTitulo />));
    act(() => {
      boton().dispatchEvent(new Event("pointerdown", { bubbles: true }));
      boton().click();
    });
    const t = performance.now();
    const reloj = vi.spyOn(performance, "now").mockReturnValue(t + 5000);
    const otro = Array.from(document.querySelectorAll("button")).find((x) => x.textContent === "Otro");
    act(() => otro?.click());
    expect(contenido().querySelector("h2")?.textContent).toBe("Demo 1");
    expect(contenido().style.getPropertyValue("--pulso-origen-x")).toBe("990px");
    reloj.mockRestore();
  });

  test("el sideover no toma origen", () => {
    act(() => root.render(<Demo lateral />));
    act(() => {
      boton().dispatchEvent(new Event("pointerdown", { bubbles: true }));
      boton().click();
    });
    expect(contenido().style.getPropertyValue("--pulso-origen-x")).toBe("");
  });
});
