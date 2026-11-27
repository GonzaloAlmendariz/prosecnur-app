// @vitest-environment happy-dom
/** "Comparar por" muestra solo las preguntas que se ofrecen y no aparece sin ninguna. */
import { act } from "react";
import { createRoot, type Root } from "react-dom/client";
import { afterEach, beforeEach, describe, expect, it } from "vitest";
import { CompararPor } from "./CompararPor";
import { preguntasDeComparar } from "./compararEnLaPagina";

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

const fuente = [
  { variable: "sexo", rotulo: "Sexo", unica: true, conCasos: 2 },
  { variable: "facultad", rotulo: "Facultad", unica: true, conCasos: 8 },
];
const cortes = (comparar?: string[]) => ({ cortes: { variables: ["sexo", "facultad"], cruzar_dos: false, formas: {}, ...(comparar ? { comparar } : {}) } });
const pintar = (comparar?: string[]) =>
  act(() => root.render(<CompararPor preguntas={preguntasDeComparar(cortes(comparar), fuente)} elegida={null} filtro={[]} alElegir={() => undefined} />));

describe("CompararPor", () => {
  it("ofrece solo las preguntas marcadas, además de la opción para no comparar", () => {
    pintar(["sexo"]);
    const texto = host.querySelector(".tb-comparar-por")?.textContent ?? "";
    expect(texto).toContain("Sexo");
    expect(texto).toContain("Sin comparar");
    expect(texto).not.toContain("Facultad");
  });

  it("sin ninguna marcada el control no aparece", () => {
    pintar([]);
    expect(host.querySelector(".tb-comparar-por")).toBeNull();
  });
});
