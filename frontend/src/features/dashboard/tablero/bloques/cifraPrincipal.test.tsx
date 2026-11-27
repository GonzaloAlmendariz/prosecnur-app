// @vitest-environment happy-dom
/**
 * Cifra principal (pedido de Gonzalo del 2026-11-27): bajo el título de barras, múltiple, ranking y dona va en grande la
 * opción sustantiva más frecuente del resultado que ya llegó; se enciende por bloque y nace encendida en un bloque nuevo.
 */
import { act } from "react";
import { createRoot, type Root } from "react-dom/client";
import { afterEach, beforeEach, describe, expect, it } from "vitest";
import type { ContextoDeBloque } from "../modelo/contratoVista";
import { ESPACIO_PORCENTAJE as E } from "../modelo/formato";
import { bloqueNuevo } from "../modelo/operaciones";
import { conCifraPrincipal } from "../modelo/estiloDeBloque";
import type { Bloque, Resultado } from "../modelo/tipos";
import { Barras } from "./Barras";
import { Dona } from "./Dona";
import { celdaPrincipal, cifraPrincipalDe } from "./cifraPrincipal";
import { bloqueDePrueba, contextoDePrueba, resultadoDePrueba } from "./pruebaDeBloques";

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

const carrera = resultadoDePrueba("frecuencia", 400, [
  ["1", "Economía", 0.455, 182, "publicable"],
  ["2", "Sociología", 0.3, 120, "publicable"],
  ["3", "Antropología", 0.245, 98, "publicable"],
]);
// "No sabe" es la más frecuente, pero es residual: va la primera sustantiva.
const conNoSabe = resultadoDePrueba("frecuencia", 400, [
  ["1", "Sí", 0.2, 80, "publicable"],
  ["2", "No", 0.3, 120, "publicable"],
  ["99", "No sabe", 0.5, 200, "publicable"],
]);
const conOtros = resultadoDePrueba("frecuencia", 100, [
  ["1", "Lima", 0.25, 25, "publicable"],
  ["2", "Otros lugares", 0.75, 75, "publicable"],
]);
const contexto = (noSustantivas: string[] = []): ContextoDeBloque => ({
  ...contextoDePrueba(),
  listas: { P1: { lista: "l1", escala: false, opciones: ["1", "2", "99"], noSustantivas } },
});

function pintarBarras(bloque: Bloque, r: Resultado, ctx: ContextoDeBloque = contexto()) {
  act(() => root.render(<Barras bloque={bloque} carga={{ estado: "listo", resultado: r }} contexto={ctx} resaltado={null} />));
}
const principal = () => host.querySelector(".tb-cifra-principal");

describe("cifra principal", () => {
  it("elige la opción sustantiva más frecuente y deja fuera las residuales", () => {
    expect(celdaPrincipal(carrera, new Set())?.etiqueta).toBe("Economía");
    expect(celdaPrincipal(conNoSabe, new Set(["99"]))?.etiqueta).toBe("No");
    // "Otros lugares" es residual por su rótulo aunque el motor no la marque.
    expect(celdaPrincipal(conOtros, new Set())?.etiqueta).toBe("Lima");
    expect(cifraPrincipalDe(carrera, new Set(), 1)).toMatchObject({ cifra: "45.5", unidad: "%", rotulo: "Economía" });
  });

  it("no hay cifra principal sin porcentajes: base chica o promedio", () => {
    const chica = resultadoDePrueba("frecuencia", 22, [["1", "Uno", null, 13, "base_insuficiente"]]);
    expect(cifraPrincipalDe(chica, new Set(), 1)).toBeNull();
    expect(cifraPrincipalDe({ ...carrera, escala: "media" }, new Set(), 1)).toBeNull();
  });

  it("se ve bajo el título solo con el Switch encendido y cambia con el resultado del filtro", () => {
    const sin = bloqueDePrueba("barras", { variables: ["P1"] }, { titulo: "Carrera" });
    pintarBarras(sin, carrera);
    expect(principal()).toBeNull();
    const con = { ...sin, aspecto: conCifraPrincipal(sin.aspecto, true) };
    pintarBarras(con, carrera);
    expect(principal()?.closest(".tb-bloque-cab")).not.toBeNull();
    expect(principal()?.textContent).toBe(`45.5${E}%Economía`);
    // El gráfico sigue debajo, con todas sus barras.
    expect(host.querySelectorAll(".tb-barra")).toHaveLength(3);
    pintarBarras(con, conNoSabe, contexto(["99"]));
    expect(principal()?.textContent).toBe(`30.0${E}%No`);
  });

  it("también en la dona", () => {
    const dona = bloqueDePrueba("dona", { variables: ["P1"] }, { titulo: "Carrera", cifra_principal: true });
    act(() => root.render(<Dona bloque={dona} carga={{ estado: "listo", resultado: carrera }} contexto={contexto()} resaltado={null} />));
    expect(host.querySelector(".tb-bloque-cab .tb-cifra-principal")?.textContent).toBe(`45.5${E}%Economía`);
  });

  it("un bloque nuevo de una pregunta nace con ella; los demás tipos no la llevan", () => {
    const t = { paginas: [] };
    for (const tipo of ["barras", "multiple", "ranking", "dona"] as const) expect(bloqueNuevo(t, tipo).aspecto.cifra_principal).toBe(true);
    expect(bloqueNuevo(t, "tabla").aspecto).toEqual({});
  });
});
