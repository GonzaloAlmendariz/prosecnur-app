// @vitest-environment happy-dom
/**
 * Barras, Múltiple y Ranking en los tres estados (ADR 0151 §7), con cifras de
 * los paquetes reales de acnur_acg y acrconta.
 */
import { act } from "react";
import { createRoot, type Root } from "react-dom/client";
import { afterEach, beforeEach, describe, expect, it } from "vitest";
import type { CargaDeBloque, FiltroActivo } from "../modelo/contratoVista";
import { ESPACIO_PORCENTAJE as E } from "../modelo/formato";
import type { Bloque } from "../modelo/tipos";
import { Barras } from "./Barras";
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

const rotulos = { E2_sex: "Sexo", p6: "Ciclo" };
function pintar(bloque: Bloque, carga: CargaDeBloque, filtro: FiltroActivo = []) {
  act(() => root.render(<Barras bloque={bloque} carga={carga} contexto={contextoDePrueba(filtro, rotulos)} resaltado={null} />));
}
const filas = () => [...host.querySelectorAll<HTMLLIElement>(".tb-barra")];
const texto = () => host.textContent ?? "";

const dondeVio = bloqueDePrueba("multiple", { medida: "multiple", variables: ["D1_information"] }, { titulo: "Dónde vio los mensajes" });
const multiple = resultadoDePrueba("multiple", 560, [
  ["1", "Redes sociales", 0.633928571428571, 355, "publicable"],
  ["2", "Televisión", 0.271428571428571, 152, "publicable"],
  ["3", "Radio", 0.0464285714285714, 26, "publicable"],
]);

describe("Barras", () => {
  it("publicable: porcentaje de R en cada fila y largo sobre 100", () => {
    pintar(dondeVio, { estado: "listo", resultado: multiple });
    expect(filas().map((f) => f.querySelector(".tb-barra-valor")?.textContent)).toEqual([`63.4${E}%`, `27.1${E}%`, `4.6${E}%`]);
    // El largo es la escala del relleno (transform), no su ancho: así cambia de valor sin desmontarse.
    const anchos = filas().map((f) => Number(f.querySelector<HTMLElement>(".tb-barra-relleno")?.style.getPropertyValue("--tb-relleno")));
    // Un porcentaje se dibuja sobre 100: la barra de 63.4 % no llena la pista.
    expect(anchos[0]).toBeCloseTo(0.634, 3);
    expect(anchos[1]).toBeCloseTo(0.271, 3);
    expect(texto()).toContain("Base: 560 casos que marcaron alguna opción.");
    // C1: el grupo se declara. Las filas no se reparten el alto (lo vigila bloquesCss.test.ts).
    const lista = host.querySelector<HTMLElement>(".tb-barras");
    expect(lista?.getAttribute("data-qa-geometry-group")).toBe("barras-b1");
    expect(lista?.getAttribute("data-qa-geometry-contract")).toBe("intrinsic");
    expect(host.querySelector(".tb-aviso-conteos")).toBeNull();
  });

  it("base insuficiente: puntos, un punto por caso, el número de casos y ningún porcentaje ni pista de la base", () => {
    const genero = bloqueDePrueba("barras", { variables: ["p5"] }, { titulo: "Género" });
    const ciclo1 = [{ variable: "p6", codigo: "1" }];
    const r = resultadoDePrueba(
      "frecuencia",
      22,
      [
        ["1", "Masculino", null, 13, "base_insuficiente"],
        ["2", "Femenino", null, 9, "base_insuficiente"],
        ["3", "Prefiero no responder", null, 0, "base_insuficiente"],
      ],
      ciclo1,
    );
    pintar(genero, { estado: "listo", resultado: r }, ciclo1);
    expect(host.querySelector(".tb-aviso-conteos")?.textContent).toBe("22 casos: se muestran conteos, sin porcentajes");
    expect(filas().map((f) => f.querySelectorAll(".tb-hilera-puntos > i").length)).toEqual([13, 9, 0]);
    expect(filas().map((f) => f.querySelector(".tb-barra-valor")?.textContent)).toEqual(["13 casos", "9 casos", "0 casos"]);
    expect(host.querySelector(".tb-barra-relleno")).toBeNull();
    expect(texto()).not.toContain("%");
  });

  it("sin cifra: el filtro entero tiene menos de 5 casos", () => {
    const sexo3 = [{ variable: "E2_sex", codigo: "3" }];
    const r = resultadoDePrueba("multiple", null, [], sexo3);
    pintar(dondeVio, { estado: "listo", resultado: r }, sexo3);
    expect(filas()).toHaveLength(0);
    expect(texto()).toContain("Sin cifra con este filtro");
    expect(texto()).toContain("Este filtro tiene menos de 5 casos.");
    expect(host.querySelector(".tb-guion")).not.toBeNull();
  });

  it("una fila sin cifra conserva su lugar; con filtro, la pista dice Sin cifra y el pie explica por qué", () => {
    const sexo1 = [{ variable: "E2_sex", codigo: "1" }];
    const empleo = bloqueDePrueba("barras", { variables: ["M4_employment"] });
    const r = resultadoDePrueba(
      "frecuencia",
      640,
      [
        ["1", "Trabaja", 0.542, 347, "publicable"],
        ["98", "No sabe", null, null, "suprimida"],
      ],
      sexo1,
    );
    pintar(empleo, { estado: "listo", resultado: r }, sexo1);
    expect(filas()).toHaveLength(2);
    expect(filas()[1].className).toContain("is-sin-cifra");
    expect(filas()[1].querySelector(".tb-barra-causa")?.textContent).toBe("Sin cifra");
    expect(host.querySelector(".tb-leyenda-estados")?.textContent).toBe(
      "Sin cifra: respuestas con menos de 5 casos o que permitirían deducir una que los tiene.",
    );
  });

  it("sin filtro, la pista dice Menos de 5 casos y no hace falta la leyenda", () => {
    const r = resultadoDePrueba("frecuencia", 1283, [
      ["1", "Hombre", 0.4988, 640, "publicable"],
      ["3", "Otro", null, null, "suprimida"],
    ]);
    pintar(bloqueDePrueba("barras", { variables: ["E2_sex"] }), { estado: "listo", resultado: r });
    expect(filas()[1].querySelector(".tb-barra-causa")?.textContent).toBe("Menos de 5 casos");
    expect(host.querySelector(".tb-leyenda-estados")).toBeNull();
  });

  it("ranking: de mayor a menor, numerado, las primeras y sin las opciones sin cifra ni casos", () => {
    const ranking = bloqueDePrueba("ranking", { variables: ["M4_employment"] }, { primeras: 3 });
    const r = resultadoDePrueba("frecuencia", 1283, [
      ["1", "Trabaja", 0.4747, 609, "publicable"],
      ["2", "Estudia", 0.244, 313, "publicable"],
      ["3", "Jubilado", 0.0553, 71, "publicable"],
      ["4", "Desempleado", 0.1769, 227, "publicable"],
      ["5", "Otra", 0, 0, "publicable"],
      ["98", "No sabe", null, null, "suprimida"],
    ]);
    pintar(ranking, { estado: "listo", resultado: r });
    expect(filas().map((f) => f.querySelector(".tb-barra-rot")?.textContent)).toEqual(["Trabaja", "Estudia", "Desempleado"]);
    expect(filas().map((f) => f.querySelector(".tb-rank")?.textContent)).toEqual(["1", "2", "3"]);
  });

  it("un bloque que no responde a los filtros lo dice: ficha y pie", () => {
    const edu = bloqueDePrueba("barras", { variables: ["M3_edu"], cortes: false }, { titulo: "Nivel educativo" });
    const r = resultadoDePrueba("frecuencia", 1283, [["1", "Primaria", 0.045, 58, "publicable"]]);
    pintar(edu, { estado: "listo", resultado: r }, [{ variable: "E2_sex", codigo: "1" }]);
    expect(host.querySelector(".tb-bloque-corte")?.textContent).toBe("Total del estudio");
    expect(host.querySelector(".tb-bloque-pie")?.textContent).toBe("Base: 1,283 casos. No responde al filtro Sexo.");
  });

  it("un filtro sobre la variable del bloque marca su categoría y atenúa las demás", () => {
    const sexo = bloqueDePrueba("barras", { variables: ["E2_sex"] });
    const r = resultadoDePrueba("frecuencia", 1283, [
      ["1", "Hombre", 0.4988, 640, "publicable"],
      ["2", "Mujer", 0.4996, 641, "publicable"],
    ]);
    pintar(sexo, { estado: "listo", resultado: r }, [{ variable: "E2_sex", codigo: "2" }]);
    expect(filas().map((f) => f.className.includes("is-fijado"))).toEqual([false, true]);
    expect(filas()[0].className).toContain("is-atenuado");
    expect(host.querySelector(".tb-bloque-corte")).toBeNull();
  });

  it("espera dentro del marco, con el título a la vista", () => {
    pintar(dondeVio, { estado: "cargando" });
    expect(host.querySelector("h3")?.textContent).toBe("Dónde vio los mensajes");
    expect(host.querySelector("[aria-busy='true']")).not.toBeNull();
    expect(host.querySelector(".tb-bloque-pie")).toBeNull();
  });
});
