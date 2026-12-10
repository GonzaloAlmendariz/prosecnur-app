// @vitest-environment happy-dom
/**
 * D5 (sexta ronda, 16/11): en la Bandeja sólo el botón del código abría la ficha; la fila no respondía al clic. Toda
 * la fila abre el caso, una sola vez, y no cuando el clic cierra una selección de texto.
 */
import { act } from "react";
import { createRoot, type Root } from "react-dom/client";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import type { CasoDeBandeja } from "./bandejaModel";
import { FilaDeCaso } from "./FilaDeCaso";

const CASO: CasoDeBandeja = {
  id: "c1",
  responseId: "55d44a44-0000",
  etiqueta: "55d44a44",
  motivo: "gps-lejos" as CasoDeBandeja["motivo"],
  rotuloDeMotivo: "GPS lejos de su manzana",
  senales: ["GPS lejos de su manzana"],
  detalle: "",
  dia: "23/06",
  fechaIso: "2026-06-23",
  hora: "10:15",
  distrito: "Cercado",
  ump: "67",
  idManzana: "150117028000180",
  umpDeLaManzana: "66",
  manzana: "0180",
  aplicador: "P316, Huanca Criollo Daniel Angel",
  conGps: true,
  distanciaM: 360,
  distancia: "360 m",
  duracion: "118 h 18 min",
};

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
  window.getSelection()?.removeAllRanges();
});

function montar(elegido = false, caso: CasoDeBandeja = CASO) {
  const onAlternar = vi.fn();
  act(() => {
    root.render(<table><tbody><FilaDeCaso caso={caso} elegido={elegido} onAlternar={onAlternar} /></tbody></table>);
  });
  return onAlternar;
}

const clic = (el: Element) => act(() => { el.dispatchEvent(new MouseEvent("click", { bubbles: true, button: 0 })); });

describe("la fila entera de la Bandeja abre el caso (D5)", () => {
  it("el clic en cualquier celda abre la ficha", () => {
    const onAlternar = montar();
    const celdas = host.querySelectorAll("tbody td");
    clic(celdas[4]);
    expect(onAlternar).toHaveBeenCalledTimes(1);
    clic(celdas[6]);
    expect(onAlternar).toHaveBeenCalledTimes(2);
  });

  it("el botón del código abre una sola vez, no dos (botón y fila)", () => {
    const onAlternar = montar();
    clic(host.querySelector("tbody th button")!);
    expect(onAlternar).toHaveBeenCalledTimes(1);
  });

  it("terminar una selección de texto dentro de la fila no abre nada", () => {
    const onAlternar = montar();
    const celda = host.querySelectorAll("tbody td")[4];
    const rango = document.createRange();
    rango.selectNodeContents(celda);
    window.getSelection()!.addRange(rango);
    clic(celda);
    expect(onAlternar).not.toHaveBeenCalled();
  });

  it("el botón sigue siendo el control de teclado y la fila marca el caso abierto", () => {
    montar(true);
    const fila = host.querySelector("tbody tr")!;
    expect(fila.classList.contains("is-abrible")).toBe(true);
    expect(fila.classList.contains("is-elegido")).toBe(true);
    expect(fila.hasAttribute("tabindex")).toBe(false);
    expect(host.querySelector("tbody th button")!.getAttribute("aria-pressed")).toBe("true");
  });
});

describe("el encuestador nunca queda a medio nombre (N6)", () => {
  it("código y nombre van en piezas separadas; el nombre completo, en el title de la celda", () => {
    montar();
    const celda = host.querySelector("td.is-aplicador")!;
    expect(celda.getAttribute("title")).toBe("P316, Huanca Criollo Daniel Angel");
    expect(celda.querySelector(".mon-ban-aplicador-codigo")?.textContent).toBe("P316");
    expect(celda.querySelector(".mon-ban-aplicador-nombre")?.textContent).toBe(", Huanca Criollo Daniel Angel");
    expect(celda.textContent).toBe("P316, Huanca Criollo Daniel Angel");
  });
});

describe("la celda UMP de la fila (G7-6)", () => {
  it("un reemplazo se lee R66 con su explicación al pasar el cursor, y una titular solo su número: la columna ya se llama UMP", () => {
    montar(false, { ...CASO, ump: "R66" });
    expect(host.querySelectorAll("td")[2]?.textContent).toBe("R66");
    expect(host.querySelector("abbr")?.getAttribute("title")).toBe("Reemplazo de la UMP 66");
    montar(false, CASO);
    expect(host.querySelectorAll("td")[2]?.textContent).toBe("67");
    expect(host.textContent).not.toMatch(/UMP/);
  });
});
