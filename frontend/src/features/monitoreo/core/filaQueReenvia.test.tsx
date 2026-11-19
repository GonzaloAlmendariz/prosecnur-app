// @vitest-environment happy-dom
import { act } from "react";
import { createRoot, type Root } from "react-dom/client";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import { alClicDeFilaQueReenvia } from "./filaQueReenvia";

(globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true;

let contenedor: HTMLDivElement;
let raiz: Root;
const elegir = vi.fn();
const otra = vi.fn();

function Tabla() {
  return (
    <table>
      <tbody data-filas-reenvian="" data-clic-delegado="prueba" onClick={alClicDeFilaQueReenvia}>
        <tr data-fila="ana">
          <th scope="row"><button type="button" onClick={() => elegir("ana")}>Ana</button></th>
          <td data-celda="numero">61</td>
          <td><button type="button" data-otra="" onClick={otra}>Otra acción</button></td>
        </tr>
        <tr data-fila="total">
          <th scope="row">Sin asignar</th>
          <td data-celda="total">3</td>
        </tr>
      </tbody>
    </table>
  );
}

function clic(selector: string) {
  const el = contenedor.querySelector<HTMLElement>(selector);
  if (!el) throw new Error(`no existe ${selector}`);
  act(() => {
    el.dispatchEvent(new MouseEvent("click", { bubbles: true, button: 0 }));
  });
}

beforeEach(() => {
  elegir.mockReset();
  otra.mockReset();
  contenedor = document.createElement("div");
  document.body.append(contenedor);
  raiz = createRoot(contenedor);
  act(() => raiz.render(<Tabla />));
});

afterEach(() => {
  act(() => raiz.unmount());
  contenedor.remove();
  window.getSelection()?.removeAllRanges();
});

describe("la fila entera reenvía al botón de su primera celda", () => {
  it("un clic en cualquier celda de la fila elige la fila una sola vez", () => {
    clic('[data-celda="numero"]');
    expect(elegir).toHaveBeenCalledTimes(1);
    expect(elegir).toHaveBeenCalledWith("ana");
  });

  it("un clic en el propio botón no se repite", () => {
    clic('[data-fila="ana"] th button');
    expect(elegir).toHaveBeenCalledTimes(1);
  });

  it("un clic en otro control de la fila atiende solo a ese control", () => {
    clic("[data-otra]");
    expect(otra).toHaveBeenCalledTimes(1);
    expect(elegir).not.toHaveBeenCalled();
  });

  it("una fila sin botón en su primera celda no hace nada", () => {
    clic('[data-celda="total"]');
    expect(elegir).not.toHaveBeenCalled();
  });

  it("terminar una selección de texto dentro de la fila no la elige", () => {
    const celda = contenedor.querySelector('[data-celda="numero"]');
    if (!celda?.firstChild) throw new Error("sin texto");
    const rango = document.createRange();
    rango.selectNodeContents(celda);
    window.getSelection()?.removeAllRanges();
    window.getSelection()?.addRange(rango);
    clic('[data-celda="numero"]');
    expect(elegir).not.toHaveBeenCalled();
  });
});
