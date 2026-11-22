// @vitest-environment happy-dom
/**
 * El resaltado cruzado llega bloque por bloque (`resaltados` de `PaginaRender`): un clic
 * fijado en "Sexo" resalta "Mujer" en otro bloque de la misma pregunta, salvo que el
 * bloque de origen lo declare "No afecta". Ninguna cifra cambia.
 */
import { act } from "react";
import { createRoot, type Root } from "react-dom/client";
import { afterEach, beforeEach, describe, expect, it } from "vitest";
import { bloqueDePrueba, resultadoDePrueba } from "../../bloques/pruebaDeBloques";
import type { CargaDeBloque } from "../../modelo/contratoVista";
import { tableroVacio } from "../../modelo/normalizar";
import type { Bloque, Pagina, Tablero } from "../../modelo/tipos";
import { PaginaRender } from "../../vista/PaginaRender";
import { conModoDeClic, resaltadosDeLaPagina, type Fijado } from "./Resaltado";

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

const enLugar = (b: Bloque, col: number): Bloque => ({ ...b, posicion: { col, fila: 0, ancho: 6, alto: 4 } });
const origen = enLugar(bloqueDePrueba("barras", { variables: ["E2_sex"] }, { titulo: "Sexo" }, "origen"), 0);
const otro = enLugar(bloqueDePrueba("barras", { variables: ["E2_sex"] }, { titulo: "Sexo otra vez" }, "otro"), 6);
const rSexo = resultadoDePrueba("frecuencia", 1283, [
  ["1", "Hombre", 0.4988, 640, "publicable"],
  ["2", "Mujer", 0.4996, 641, "publicable"],
]);
const cargas: Record<string, CargaDeBloque> = { origen: { estado: "listo", resultado: rSexo }, otro: { estado: "listo", resultado: rSexo } };
const mujer = { variable: "E2_sex", codigo: "2" };
const fijado: Fijado = { categoria: mujer, origen: "origen", accion: "resalta" };

function pintar(pagina: Pagina) {
  const tablero: Tablero = { ...tableroVacio(), paginas: [pagina] };
  act(() =>
    root.render(
      <PaginaRender
        tablero={tablero}
        pagina={pagina}
        cargas={cargas}
        filtro={[]}
        columnas={12}
        modo="lector"
        movimientoReducido
        resaltado={mujer}
        resaltados={resaltadosDeLaPagina(pagina, fijado, null)}
      />,
    ),
  );
}

const resaltadasEn = (id: string) => [...host.querySelectorAll(`.tb-celda[data-bloque="${id}"] .is-resaltado`)].length;

describe("resaltado cruzado en la página", () => {
  it("resalta la categoría en el otro bloque y no cambia sus cifras", () => {
    pintar({ id: "p1", nombre: "Panorama", icono: "", base_datos: null, filtro: null, bloques: [origen, otro] });
    expect(resaltadasEn("origen")).toBe(1);
    expect(resaltadasEn("otro")).toBe(1);
    expect(host.textContent).toMatch(/Mujer50\.0\s%/);
  });

  it("un destino declarado No afecta no resalta", () => {
    const callado = { ...origen, interaccion: conModoDeClic(origen.interaccion, "otro", "ignora") };
    pintar({ id: "p1", nombre: "Panorama", icono: "", base_datos: null, filtro: null, bloques: [callado, otro] });
    expect(resaltadasEn("origen")).toBe(1);
    expect(resaltadasEn("otro")).toBe(0);
  });
});
