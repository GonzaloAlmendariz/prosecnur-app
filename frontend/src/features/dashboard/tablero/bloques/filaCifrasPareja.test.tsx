// @vitest-environment happy-dom
/** La fila de cifras pone sus columnas con `columnasDeLaFila`: cuatro cifras en 500 px van 2 y 2, no 3 y 1. */
import { act } from "react";
import { createRoot } from "react-dom/client";
import { afterEach, expect, it } from "vitest";
import { contextoDelArnes, piezaDelArnes } from "../arnes/datosDelArnes";
import { FilaCifras } from "./FilaCifras";

const ancho = Object.getOwnPropertyDescriptor(HTMLElement.prototype, "clientWidth");
afterEach(() => {
  if (ancho) Object.defineProperty(HTMLElement.prototype, "clientWidth", ancho);
});

function columnas(n: number, w: number): string | undefined {
  (globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true;
  Object.defineProperty(HTMLElement.prototype, "clientWidth", { configurable: true, get: () => w });
  const p = piezaDelArnes({ tipo: "fila_cifras", categorias: n, largo: "corto" } as Parameters<typeof piezaDelArnes>[0]);
  const host = document.createElement("div");
  document.body.append(host);
  const raiz = createRoot(host);
  act(() => raiz.render(<FilaCifras bloque={p.bloque} carga={{ estado: "listo", resultado: p.resultado }} contexto={contextoDelArnes("lector", p.contexto)} resaltado={null} />));
  const v = host.querySelector<HTMLElement>(".tb-cifras")?.style.getPropertyValue("--tb-cols");
  act(() => raiz.unmount());
  host.remove();
  return v;
}

it("cuatro cifras: 4 si caben, 2 y 2 si no; cinco en 3 y 2", () => {
  expect(columnas(4, 600)).toBe("4");
  expect(columnas(4, 500)).toBe("2");
  expect(columnas(5, 500)).toBe("3");
});
