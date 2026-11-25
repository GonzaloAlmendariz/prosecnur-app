// @vitest-environment happy-dom
/**
 * Cifra destacada en pictograma de una escena cuya página tiene un filtro fijo, en un bloque sin opción guardada
 * (`aspecto.codigo`): la opción es la más frecuente del total sin el filtro del lector (`bloques/opcionDeLaCifra.ts`), y
 * para saberlo la capa pasa el contexto del bloque (filtro de la página y listas). Sin él, la cifra quedaba vacía.
 */
import { act } from "react";
import { createRoot, type Root } from "react-dom/client";
import { afterEach, beforeEach, describe, expect, it } from "vitest";
import { bloqueDePrueba, contextoDePrueba, resultadoDePrueba } from "../bloques/pruebaDeBloques";
import { ESPACIO_PORCENTAJE as E } from "../modelo/formato";
import { PiezasDeTexto, type CifraConCarga } from "./CapaDePresentacion";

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

const mujer = { variable: "E2_sex", codigo: "2" };
// La página fija "Mujer": el resultado viene cortado solo por ese filtro fijo, que es el total del lector.
const resultado = resultadoDePrueba(
  "frecuencia",
  640,
  [
    ["1", "De acuerdo", 0.3, 192, "publicable"],
    ["2", "En desacuerdo", 0.45, 288, "publicable"],
    ["3", "Ni de acuerdo ni en desacuerdo", 0.25, 160, "publicable"],
  ],
  [mujer],
);
const bloque = bloqueDePrueba("cifra", { variables: ["P1"] }, { titulo: "Acuerdo" });

function pintar() {
  const cifra = {
    elemento: { id: "x_picto", tipo: "cifra", bloque: bloque.id, lado: null, codigo: null, item: null, vista: "pictograma", texto: "", lugar: "franja" },
    bloque,
    carga: { estado: "listo", resultado },
    contexto: { ...contextoDePrueba([mujer]), filtroDePagina: mujer },
  } as unknown as CifraConCarga;
  act(() => root.render(<PiezasDeTexto piezas={[{ tipo: "cifra", cifra }]} />));
}

describe("pictograma de una escena con filtro y sin opción guardada", () => {
  it("muestra la cifra de la opción más frecuente del total, nombrada", () => {
    pintar();
    expect(host.querySelector(".tb-esc-picto figcaption b")?.textContent).toBe(`45.0${E}%`);
    expect(host.querySelector(".tb-esc-picto figcaption span")?.textContent).toBe("En desacuerdo");
  });
});
