// @vitest-environment happy-dom
/**
 * Escala, Fila de cifras, Dona y Tabla con resultados de la forma que congeló
 * el motor en E2 (`dashboard_tablero_resolver_partes.R`): contenedor con
 * `partes`, situación y causas por parte, `sin_su_propio_filtro` en llano y el
 * promedio todavía sin calcular. Cifras de acnur_acg.
 */
import { act, type JSX } from "react";
import { createRoot, type Root } from "react-dom/client";
import { afterEach, beforeEach, describe, expect, it } from "vitest";
import type { BloqueProps, CargaDeBloque, ModoDeVista } from "../modelo/contratoVista";
import { ESPACIO_PORCENTAJE as E } from "../modelo/formato";
import { normalizarResultado } from "../modelo/normalizar";
import type { Bloque, Resultado } from "../modelo/tipos";
import { Dona, arcosDeLaDona } from "./Dona";
import { Escala } from "./Escala";
import { FilaCifras } from "./FilaCifras";
import { bloqueDePrueba, contextoDePrueba, resultadoDePrueba } from "./pruebaDeBloques";
import { componenteDe, tieneVista } from "./registro";
import { Tabla } from "./Tabla";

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

function pintar(C: (p: BloqueProps) => JSX.Element, bloque: Bloque, carga: CargaDeBloque, rotulos: Record<string, string> = {}, filtro = contextoDePrueba().filtro, modo: ModoDeVista = "lector") {
  act(() => root.render(<C bloque={bloque} carga={carga} contexto={{ ...contextoDePrueba(filtro, rotulos), modo }} resaltado={null} />));
}
const texto = () => host.textContent ?? "";
const listo = (resultado: Resultado | null): CargaDeBloque => ({ estado: "listo", resultado });

const ACUERDO: [string, string][] = [
  ["1", "Totalmente en desacuerdo"],
  ["2", "En desacuerdo"],
  ["3", "Ni de acuerdo ni en desacuerdo"],
  ["4", "De acuerdo"],
  ["5", "Totalmente de acuerdo"],
];
const parteCruda = (variable: string, base: number | null, celdas: [string, string, number | null, number | null, string][], corte: unknown[] = [], avisos: unknown[] = []) => ({
  clave: variable,
  resultado: {
    medida: "frecuencia",
    variables: [variable],
    cruce: null,
    corte,
    ponderado: false,
    escala: "proporcion",
    orden_filas: "cuestionario",
    proporciones_suman_uno: true,
    base,
    avisos,
    celdas: celdas.map(([codigo, etiqueta, valor, n, estado]) => ({ codigo, etiqueta, segmento_codigo: null, segmento_etiqueta: null, valor, n, denominador: n === null ? null : base, estado })),
  },
});
function contenedor(partes: unknown[], extra: Record<string, unknown> = {}): Resultado {
  const r = normalizarResultado({
    medida: "frecuencia",
    variables: partes.map((p) => (p as { clave: string }).clave),
    cruce: null,
    corte: [],
    ponderado: false,
    escala: "proporcion",
    orden_filas: "consulta",
    proporciones_suman_uno: null,
    base: null,
    avisos: [],
    celdas: [],
    partes,
    ...extra,
  });
  if (!r) throw new Error("vacío");
  return r;
}

const huyen = parteCruda("A1_leg", 1283, ACUERDO.map(([c, e], i) => [c, e, [0.0148, 0.0943, 0.3009, 0.5144, 0.0756][i], [19, 121, 386, 660, 97][i], "publicable"]));
const pocos = parteCruda("A7_trust", 14, [["1", "Totalmente en desacuerdo", null, 5, "base_insuficiente"], ["2", "En desacuerdo", null, null, "suprimida"]], [{ variable: "E6_impact", codigo: "3" }]);
const sinBase = parteCruda("A3_int", null, [], [{ variable: "E2_sex", codigo: "3" }], [{ codigo: "base_suprimida", mensaje: "x", etiquetas: [], codigos: [], casos: null }]);
const escala = bloqueDePrueba("escala", { variables: ["A1_leg", "A7_trust", "A3_int"] }, { titulo: "Actitudes", enunciados: { A3_int: "Pueden integrarse" } });

describe("Escala", () => {
  it("una fila por parte, con la situación de cada una: tramos, conteos o la causa", () => {
    pintar(Escala, escala, listo(contenedor([huyen, pocos, sinBase])), { A1_leg: "Huyen por violencia" });
    const filas = [...host.querySelectorAll(".tb-escala-fila")];
    expect(filas).toHaveLength(3);
    expect(filas[0].querySelector(".tb-escala-rot")?.textContent).toBe("Huyen por violencia");
    // Un tramo por opción con cifra: su zona de puntero mide lo que vale y la cifra va dentro.
    const tramos = filas[0].querySelectorAll<HTMLElement>(".tb-tramos-tacto > span");
    expect(tramos).toHaveLength(5);
    expect(tramos[3].style.flexBasis).toBe("51.440%");
    expect(filas[0].querySelectorAll(".tb-tramo-cifra")[3].querySelector(".tb-tramo-cifra-txt.is-larga")?.textContent).toBe("51\u202F%");
    // Base de 5 a 29: conteos, ningún tramo proporcional.
    expect(filas[1].querySelector(".tb-tramos")).toBeNull();
    expect(filas[1].querySelector(".tb-escala-conteo")?.textContent).toContain("5");
    expect(filas[1].querySelector(".tb-escala-rot")?.textContent).toBe("A7_trust");
    // Base suprimida en una parte: su causa en la pista, no un bloque entero sin cifra.
    expect(filas[2].querySelector(".tb-escala-rot")?.textContent).toBe("Pueden integrarse");
    expect(filas[2].querySelector(".tb-escala-pista.is-vacia")?.textContent).toBe("Este filtro tiene menos de 5 casos.");
    expect(texto()).toContain("14 casos: se muestran conteos, sin porcentajes");
    expect(texto()).toContain("Base: de 14 a 1,283 casos.");
    expect(host.querySelector(".tb-escala-ley")?.children).toHaveLength(5);
  });

  it("una sola pregunta llega sin partes y se dibuja como una fila sin rótulo", () => {
    const una = resultadoDePrueba("frecuencia", 1283, ACUERDO.map(([c, e], i) => [c, e, [0.1, 0.2, 0.3, 0.3, 0.1][i], 100, "publicable"]));
    pintar(Escala, bloqueDePrueba("escala", { variables: ["A1_leg"] }, { titulo: "Huyen" }), listo(una));
    expect(host.querySelectorAll(".tb-escala-fila")).toHaveLength(1);
    expect(host.querySelector(".tb-escala-rot")).toBeNull();
  });

  it("varias preguntas sin partes: todavía no se calcula, sin dibujar nada incompleto", () => {
    pintar(Escala, escala, listo(contenedor([]).partes.length ? null : { ...contenedor([huyen]), partes: [] }));
    expect(texto()).toContain("Todavía no se calcula");
    expect(host.querySelector(".tb-seg")).toBeNull();
  });

  it("preguntas con otra lista: sin leyenda común y lo dice", () => {
    const otra = contenedor([huyen, pocos], { avisos: [{ codigo: "partes_con_otra_lista", mensaje: "x", variables: ["M3_edu"] }] });
    pintar(Escala, bloqueDePrueba("escala", { variables: ["A1_leg", "A7_trust"] }), listo(otra));
    expect(host.querySelector<HTMLElement>(".tb-escala-ley")?.hidden).toBe(true);
    expect(texto()).toContain("Las preguntas no comparten opciones");
  });
});

describe("Fila de cifras", () => {
  const items = [
    { id: "i_casos", medida: "conteo" as const, variables: [], codigo: null },
    { id: "i_mujeres", medida: "frecuencia" as const, variables: ["E2_sex"], codigo: "2" },
    { id: "i_edad", medida: "promedio" as const, variables: ["edad"], codigo: null },
  ];
  const fila = bloqueDePrueba("fila_cifras", { medida: "conteo", variables: [], items }, { titulo: "La muestra en tres cifras" });
  const mujer = [{ variable: "E2_sex", codigo: "2" }];
  const r = normalizarResultado({
    medida: "conteo",
    variables: [],
    cruce: null,
    corte: mujer,
    ponderado: false,
    escala: "conteo",
    orden_filas: "consulta",
    proporciones_suman_uno: null,
    base: null,
    avisos: [],
    celdas: [],
    partes: [
      { clave: "i_casos", resultado: { medida: "conteo", variables: [], cruce: null, corte: mujer, ponderado: false, escala: "conteo", orden_filas: "cuestionario", proporciones_suman_uno: null, base: 641, avisos: [], celdas: [{ codigo: "casos", etiqueta: "Casos", segmento_codigo: null, segmento_etiqueta: null, valor: 641, n: 641, denominador: null, estado: "publicable" }] } },
      {
        clave: "i_mujeres",
        resultado: {
          medida: "frecuencia",
          variables: ["E2_sex"],
          cruce: null,
          corte: [],
          ponderado: false,
          escala: "proporcion",
          orden_filas: "cuestionario",
          proporciones_suman_uno: true,
          base: 1283,
          avisos: [{ codigo: "sin_su_propio_filtro", mensaje: "x", variables: ["E2_sex"] }],
          celdas: [
            { codigo: "1", etiqueta: "Hombre", segmento_codigo: null, segmento_etiqueta: null, valor: 0.5004, n: 642, denominador: 1283, estado: "publicable" },
            { codigo: "2", etiqueta: "Mujer", segmento_codigo: null, segmento_etiqueta: null, valor: 0.4996, n: 641, denominador: 1283, estado: "publicable" },
          ],
        },
      },
    ],
  });

  it("una cifra por ítem, con la celda de su código y la nota en llano de la cifra sin su propio filtro", () => {
    pintar(FilaCifras, fila, listo(r), { E2_sex: "Sexo" }, mujer);
    const cifras = [...host.querySelectorAll(".tb-cifras > .tb-cifra")];
    expect(cifras).toHaveLength(3);
    expect(cifras[0].querySelector(".tb-cifra-num")?.textContent).toBe("641");
    expect(cifras[0].querySelector(".tb-cifra-rot")?.textContent).toBe("Casos");
    expect(cifras[1].querySelector(".tb-cifra-num")?.textContent).toBe(`50.0${E}%`);
    expect(cifras[1].querySelector(".tb-cifra-rot")?.textContent).toBe("Sexo: Mujer");
    expect(cifras[1].querySelector(".tb-cifra-nota")?.textContent).toBe("Sin el filtro de Sexo: total del estudio (1,283 casos)");
    expect(texto()).not.toContain("sin_su_propio_filtro");
    expect(texto()).not.toContain("E2_sex");
    // E3: el promedio ya se calcula; si R no trae su parte, la cifra lo dice sin dibujar nada.
    expect(cifras[2].textContent).not.toContain("Todavía no se calcula");
    expect(cifras[2].textContent).toContain("El resultado no trae esta cifra.");
    expect(cifras[2].querySelector("b.tb-cifra-num")).toBeNull();
    expect(host.querySelector(".tb-cifras")?.getAttribute("data-qa-geometry-contract")).toBe("equal");
  });

  it("sin partes en el resultado: todavía no se calcula", () => {
    pintar(FilaCifras, fila, listo(resultadoDePrueba("conteo", 1283, [["casos", "Casos", 1283, 1283, "publicable", null]])));
    expect(texto()).toContain("Todavía no se calcula");
  });
});

const sexo = resultadoDePrueba("frecuencia", 1283, [
  ["1", "Hombre", 0.5004, 642, "publicable"],
  ["2", "Mujer", 0.4996, 641, "publicable"],
  ["3", "Otro", null, null, "suprimida"],
]);
const donaB = bloqueDePrueba("dona", { variables: ["E2_sex"] }, { titulo: "Sexo" });

describe("Dona", () => {
  it("publicable: un arco por opción con cifra, la mayor al centro y la leyenda con todas", () => {
    expect(arcosDeLaDona(sexo).map((a) => [a.desde.toFixed(2), a.largo.toFixed(2)])).toEqual([
      ["0.00", "50.04"],
      ["50.04", "49.96"],
    ]);
    pintar(Dona, donaB, listo(sexo));
    expect(host.querySelectorAll(".tb-dona-arco")).toHaveLength(2);
    expect(host.querySelector(".tb-dona-centro b")?.textContent).toBe(`50.0${E}%`);
    expect(host.querySelector(".tb-dona-centro small")?.textContent).toBe("Hombre");
    const ley = [...host.querySelectorAll(".tb-dona-ley li")].map((li) => li.querySelector("b")?.textContent);
    expect(ley).toEqual([`50.0${E}%`, `50.0${E}%`, "Menos de 5 casos"]);
    expect(texto()).toContain("Base: 1,283 casos.");
  });

  it("más opciones que tonos distintos: ningún color nombra dos porciones; las menores van a un arco, la lista sigue completa", () => {
    // Doce opciones de mayor a menor, del 20 % al 3.5 %; suman 100.
    const pesos = [0.2, 0.15, 0.12, 0.1, 0.09, 0.08, 0.07, 0.055, 0.045, 0.04, 0.015, 0.035];
    const doce = resultadoDePrueba(
      "frecuencia",
      1000,
      pesos.map((v, i) => [String(i + 1), `Opción ${i + 1}`, v, Math.round(v * 1000), "publicable"] as [string, string, number, number, "publicable"]),
    );
    pintar(Dona, donaB, listo(doce));
    const arcos = [...host.querySelectorAll<SVGCircleElement>(".tb-dona-arco")];
    expect(arcos).toHaveLength(8);
    const tonos = arcos.filter((a) => !a.classList.contains("is-otras")).map((a) => a.style.getPropertyValue("--tb-tono"));
    expect(new Set(tonos).size).toBe(7);
    expect(host.querySelectorAll(".tb-dona-arco.is-otras")).toHaveLength(1);
    // Arco reunido: las cinco menores (8, 9, 10, 11 y 12). Ocupa lo que ocupaban (19 %), pero no escribe esa suma: el
    // navegador no suma cifras (K2); dice cuántas reúne y cada una sigue abajo con su cifra.
    const otras = host.querySelector(".tb-dona-otras");
    expect(otras?.textContent).toBe("Otras opciones (5)");
    const filas = [...host.querySelectorAll(".tb-dona-ley > li:not(.tb-dona-otras)")];
    expect(filas).toHaveLength(12);
    expect(host.querySelectorAll(".tb-dona-ley > li.is-reunida")).toHaveLength(5);
    // Las filas con color propio usan los mismos siete tonos que los arcos.
    const tonosDeFilas = filas.filter((li) => !li.classList.contains("is-reunida")).map((li) => (li as HTMLElement).style.getPropertyValue("--tb-tono"));
    expect(new Set(tonosDeFilas)).toEqual(new Set(tonos));
  });

  it("base de 5 a 29: sin anillo, conteos en la leyenda", () => {
    const pocos = resultadoDePrueba("frecuencia", 22, [
      ["1", "Hombre", null, 15, "base_insuficiente"],
      ["2", "Mujer", null, 7, "base_insuficiente"],
    ]);
    pintar(Dona, donaB, listo(pocos));
    expect(host.querySelector("svg")).toBeNull();
    expect(texto()).toContain("15 casos");
    expect(texto()).not.toContain("%");
  });

  it("base menor que 5: sin cifra y su causa", () => {
    pintar(Dona, donaB, listo(resultadoDePrueba("frecuencia", null, [], [{ variable: "M3_edu", codigo: "1" }])));
    expect(texto()).toContain("Sin cifra con este filtro");
    expect(texto()).toContain("Este filtro tiene menos de 5 casos.");
  });
});

describe("Tabla", () => {
  it("una pregunta: opción, casos y porcentaje, con la base al pie", () => {
    pintar(Tabla, bloqueDePrueba("tabla", { variables: ["E2_sex"] }), listo(sexo));
    const filas = [...host.querySelectorAll("tbody tr")].map((tr) => [...tr.children].map((c) => c.textContent));
    expect(filas).toEqual([
      ["Hombre", "642", `50.0${E}%`],
      ["Mujer", "641", `50.0${E}%`],
      ["Otro", "", "Menos de 5 casos"],
    ]);
    expect(host.querySelector("tfoot")?.textContent).toContain("1,283");
    expect(host.querySelectorAll("th[scope='col']")).toHaveLength(3);
  });

  it("una pregunta lleva al pie la misma base que Barras y Dona", () => {
    const tabla = bloqueDePrueba("tabla", { variables: ["E2_sex"] });
    pintar(Tabla, tabla, listo(sexo));
    const pieTabla = host.querySelector(".tb-bloque-base")?.textContent;
    pintar(Dona, { ...tabla, tipo: "dona" }, listo(sexo));
    const pieDona = host.querySelector(".tb-bloque-base")?.textContent;
    expect(pieTabla).toBe("Base: 1,283 casos.");
    expect(pieTabla).toBe(pieDona);
  });

  it("la tabla de opción múltiple dice al pie que la base es de quienes marcaron alguna opción", () => {
    const multiple = resultadoDePrueba("multiple", 300, [["1", "Radio", 0.4, 120, "publicable"]]);
    pintar(Tabla, bloqueDePrueba("tabla", { medida: "multiple", variables: ["M1"] }), listo(multiple));
    expect(host.querySelector(".tb-bloque-base")?.textContent).toBe("Base: 300 casos que marcaron alguna opción.");
  });

  it("varias preguntas: una fila por parte, cada una con su base y su situación", () => {
    pintar(Tabla, escala, listo(contenedor([huyen, pocos, sinBase])), { A1_leg: "Huyen por violencia" });
    const filas = [...host.querySelectorAll("tbody tr")];
    expect(filas[0].querySelector("th")?.textContent).toBe("Huyen por violencia");
    expect(filas[0].children[1].textContent).toBe("1,283");
    expect(filas[0].children[5].textContent).toBe(`51.4${E}%`);
    expect(filas[1].children[2].textContent).toBe("Sin porcentaje");
    expect(filas[2].querySelector(".is-causa")?.textContent).toBe("Este filtro tiene menos de 5 casos.");
  });
});

describe("bloques sin pregunta (QA E2, m2 y m3)", () => {
  it("una fila de cifras vacía dice qué hacer en su propio bloque y no se queda en la espera", () => {
    const vacia = { ...bloqueDePrueba("fila_cifras", { medida: "conteo", variables: [], items: [] }), consulta: null };
    pintar(FilaCifras, vacia, { estado: "cargando" }, {}, [], "editor");
    expect(texto()).toContain("Añade de dos a seis cifras desde el panel.");
    expect(host.querySelector("[aria-busy='true']")).toBeNull();
  });

  it("una fila sin título se llama Cifras clave aunque su primera cifra sea Casos", () => {
    const fila = bloqueDePrueba("fila_cifras", { medida: "conteo", variables: [], items: [{ id: "i1", medida: "conteo", variables: [], codigo: null }] });
    pintar(FilaCifras, fila, { estado: "cargando" });
    expect(host.querySelector("h3")?.textContent).toBe("Cifras clave");
  });

  it("una dona sin pregunta dice dónde se elige, en el editor", () => {
    pintar(Dona, { ...donaB, consulta: null }, { estado: "cargando" }, {}, [], "editor");
    expect(texto()).toContain("Elige la pregunta en el panel.");
  });
});

describe("registro", () => {
  it("los cuatro tipos de E2 tienen vista propia", () => {
    for (const t of ["escala", "fila_cifras", "dona", "tabla"] as const) {
      expect(tieneVista(t)).toBe(true);
      expect(componenteDe(t).name).not.toBe("BloqueSinVista");
    }
  });
});

describe("rótulo de una cifra de la fila", async () => {
  const { rotuloDeItem } = await import("./FilaCifras");
  const r = resultadoDePrueba("frecuencia", 1283, [["2", "Mujer", 0.5, 641, "publicable"]]);
  const item = { id: "i", medida: "frecuencia" as const, variables: ["P1"], codigo: "2" };
  it("sin dos signos seguidos entre la pregunta y la opción", () => {
    const con = (enunciado: string) => bloqueDePrueba("fila_cifras", { medida: "conteo", variables: [], items: [item] }, { enunciados: { P1: enunciado } });
    expect(rotuloDeItem(con("¿Cuál es su sexo?"), item, r, {})).toBe("¿Cuál es su sexo? Mujer");
    expect(rotuloDeItem(con("Huyen por violencia o persecución."), item, r, {})).toBe("Huyen por violencia o persecución: Mujer");
  });
});
