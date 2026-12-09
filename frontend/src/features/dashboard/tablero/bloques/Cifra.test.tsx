// @vitest-environment happy-dom
/**
 * Cifra destacada en los tres estados de una celda (ADR 0151 §7), con cifras de
 * los paquetes reales de acnur_acg y acrconta.
 */
import { act } from "react";
import { createRoot, type Root } from "react-dom/client";
import { afterEach, beforeEach, describe, expect, it } from "vitest";
import type { CargaDeBloque } from "../modelo/contratoVista";
import { ESPACIO_PORCENTAJE as E } from "../modelo/formato";
import { Cifra } from "./Cifra";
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

const sexoHombre = [{ variable: "E2_sex", codigo: "1" }];
const solidaridad = bloqueDePrueba("cifra", { variables: ["D1_messages"] }, { titulo: "Recuerda mensajes de solidaridad", codigo: "1" });

function pintar(bloque = solidaridad, carga: CargaDeBloque, filtro = contextoDePrueba().filtro) {
  act(() => root.render(<Cifra bloque={bloque} carga={carga} contexto={contextoDePrueba(filtro)} resaltado={null} />));
  return host;
}
const texto = () => host.textContent ?? "";

describe("Cifra en su celda mínima", () => {
  // Revisión de la guía del Dashboard (2026-12-08): en 3 filas, el rótulo, la cifra, la barrita y la base no entraban
  // juntos y la base quedaba cortada. En 3 filas va sin barrita; desde 4, con ella. En una lámina, siempre con ella.
  const r = () =>
    resultadoDePrueba("frecuencia", 1283, [
      ["1", "Sí", 0.436477007014809, 560, "publicable"],
      ["2", "No", 0.55962587685113, 718, "publicable"],
    ]);
  const enCelda = (alto: number) => ({ ...solidaridad, posicion: { col: 0, fila: 0, ancho: 3, alto } });
  it("en 3 filas va sin la barrita, con la cifra y la base", () => {
    pintar(enCelda(3), { estado: "listo", resultado: r() });
    expect(host.querySelector(".tb-cifra-mini")).toBeNull();
    expect(host.querySelector(".tb-cifra-num")?.textContent).toBe(`43.6${E}%`);
    expect(texto()).toContain("Base: 1,283 casos");
  });
  it("desde 4 filas lleva la barrita", () => {
    pintar(enCelda(4), { estado: "listo", resultado: r() });
    expect(host.querySelector(".tb-cifra-mini")).not.toBeNull();
  });
  it("en una lámina lleva la barrita aunque su bloque mida 3 filas", () => {
    act(() => root.render(<Cifra bloque={enCelda(3)} carga={{ estado: "listo", resultado: r() }} contexto={{ ...contextoDePrueba(), modo: "lamina" }} resaltado={null} />));
    expect(host.querySelector(".tb-cifra-mini")).not.toBeNull();
  });
});

describe("Cifra", () => {
  it("publicable: la cifra de R, su barra fina y la base", () => {
    const r = resultadoDePrueba("frecuencia", 1283, [
      ["1", "Sí", 0.436477007014809, 560, "publicable"],
      ["2", "No", 0.55962587685113, 718, "publicable"],
      ["99", "No responde", 0.00389711613406079, 5, "publicable"],
    ]);
    // En 4 filas: en la de partida (3) va sin la barrita (`ALTO_SIN_MINI`, "Cifra en su celda mínima").
    pintar({ ...solidaridad, posicion: { ...solidaridad.posicion, alto: 4 } }, { estado: "listo", resultado: r });
    expect(host.querySelector(".tb-cifra-num")?.textContent).toBe(`43.6${E}%`);
    expect(host.querySelector(".tb-cifra-rot")?.textContent).toBe("Sí");
    expect(texto()).toContain("Base: 1,283 casos");
    expect(Number(host.querySelector<HTMLElement>(".tb-cifra-mini .tb-barra-relleno")?.style.getPropertyValue("--tb-relleno"))).toBeCloseTo(0.436477, 6);
    // El texto accesible es el valor final, también mientras la cifra cuenta.
    expect(host.querySelector(".tb-cifra-num .tb-cifra-cuenta")?.getAttribute("aria-label")).toBe(`43.6${E}%`);
    expect(host.querySelector("h3")?.textContent).toBe("Recuerda mensajes de solidaridad");
    expect(host.querySelector("article")?.getAttribute("aria-labelledby")).toBe(host.querySelector("h3")?.id);
  });

  it("base insuficiente: el conteo de la opción, nunca su porcentaje", () => {
    const mision = bloqueDePrueba("cifra", { variables: ["p7"] }, { titulo: "Conoce la misión y los propósitos", codigo: "1" });
    const r = resultadoDePrueba(
      "frecuencia",
      22,
      [
        ["1", "Sí", null, 15, "base_insuficiente"],
        ["2", "No", null, 7, "base_insuficiente"],
      ],
      [{ variable: "p6", codigo: "1" }],
    );
    pintar(mision, { estado: "listo", resultado: r }, [{ variable: "p6", codigo: "1" }]);
    expect(host.querySelector(".tb-cifra-num")?.textContent).toBe("15 de 22 casos");
    expect(texto()).toContain("Conteo, sin porcentaje: menos de 30 casos");
    expect(texto()).not.toContain("%");
    expect(host.querySelector(".tb-cifra-mini")).toBeNull();
  });

  it("sin cifra con filtro: guion, el estado y la causa en llano", () => {
    const r = resultadoDePrueba(
      "frecuencia",
      640,
      [
        ["1", "Sí", null, null, "suprimida"],
        ["2", "No", 0.595, 381, "publicable"],
        ["99", "No responde", null, null, "suprimida"],
      ],
      sexoHombre,
    );
    pintar(solidaridad, { estado: "listo", resultado: r }, sexoHombre);
    expect(host.querySelector(".tb-guion")).not.toBeNull();
    expect(host.querySelector(".tb-cifra-num")?.textContent).toBe("");
    expect(texto()).toContain("Sin cifra con este filtro");
    expect(texto()).toContain("Una respuesta tiene menos de 5 casos y no se publican cifras que permitan deducirla.");
    expect(texto()).not.toMatch(/oculta|suprimid|proteg/i);
  });

  it("sin cifra porque el filtro entero tiene menos de 5 casos", () => {
    // Base menor que el mínimo: el motor no manda filas (aviso base_suprimida), así no se ve qué opciones tienen casos.
    const r = resultadoDePrueba("frecuencia", null, [], [{ variable: "E2_sex", codigo: "3" }]);
    pintar(solidaridad, { estado: "listo", resultado: r }, [{ variable: "E2_sex", codigo: "3" }]);
    expect(texto()).toContain("Sin cifra con este filtro");
    expect(texto()).toContain("Este filtro tiene menos de 5 casos.");
    expect(host.querySelector(".tb-cifra-rot")).toBeNull();
  });

  it("sin filtro, una opción sin cifra tiene menos de 5 casos (no hay supresión complementaria)", () => {
    const r = resultadoDePrueba("frecuencia", 1283, [
      ["1", "Sí", null, null, "suprimida"],
      ["2", "No", 0.99, 1279, "publicable"],
    ]);
    pintar(solidaridad, { estado: "listo", resultado: r });
    expect(texto()).toContain("Sin cifra");
    expect(texto()).not.toContain("con este filtro");
    expect(texto()).toContain("Esta respuesta tiene menos de 5 casos.");
  });

  it("conteo de casos: bajo el número va a quiénes cuenta, en el estudio o con el filtro, y el título no se repite", () => {
    const casos = bloqueDePrueba("cifra", { medida: "conteo", variables: [] }, { titulo: "Casos" });
    const r = resultadoDePrueba("conteo", 1283, [["casos", "Casos", 1283, 1283, "publicable", null]]);
    pintar(casos, { estado: "listo", resultado: r });
    expect(host.querySelector(".tb-cifra-num")?.textContent).toBe("1,283");
    expect(host.querySelector("h3")?.textContent).toBe("Casos");
    expect(host.querySelector(".tb-cifra-rot")?.textContent).toBe("casos en el estudio");
    expect(texto().match(/Casos/g)?.length).toBe(1);
    expect(texto()).not.toContain("Base");
    // Con un filtro, el conteo es de los casos del filtro y lo dice.
    pintar(casos, { estado: "listo", resultado: { ...r, corte: [{ variable: "M3_edu", codigo: "1" }] } });
    expect(host.querySelector(".tb-cifra-rot")?.textContent).toBe("casos con el filtro");
    // Un solo caso concuerda en número.
    pintar(casos, { estado: "listo", resultado: resultadoDePrueba("conteo", 1, [["casos", "Casos", 1, 1, "publicable", null]]) });
    expect(host.querySelector(".tb-cifra-rot")?.textContent).toBe("caso en el estudio");
  });

  it("con varias bases, el conteo nombra la base del bloque como la cabecera, no el estudio", () => {
    const casos = bloqueDePrueba("cifra", { medida: "conteo", variables: [] }, { titulo: "Casos" });
    const r = resultadoDePrueba("conteo", 52, [["casos", "Casos", 52, 52, "publicable", null]]);
    const conBase = { ...contextoDePrueba(), base: { base_datos: "docentes", rotulo: "Docentes" } };
    act(() => root.render(<Cifra bloque={casos} carga={{ estado: "listo", resultado: r }} contexto={conBase} resaltado={null} />));
    expect(host.querySelector(".tb-cifra-rot")?.textContent).toBe("casos en la base Docentes");
    expect(texto()).not.toContain("en el estudio");
    // Con un filtro sigue diciendo que cuenta los del filtro.
    act(() =>
      root.render(<Cifra bloque={casos} carga={{ estado: "listo", resultado: { ...r, corte: [{ variable: "M3_edu", codigo: "1" }] } }} contexto={conBase} resaltado={null} />),
    );
    expect(host.querySelector(".tb-cifra-rot")?.textContent).toBe("casos con el filtro");
  });

  it("el título es el rótulo del documento o el enunciado completo, nunca un recorte ni el nombre interno (QA E1, hallazgo 4)", () => {
    const r = resultadoDePrueba("frecuencia", 1283, [["1", "Sí", 0.0288, 37, "publicable"]]);
    pintar(bloqueDePrueba("cifra", { variables: ["E5_unhcr"] }, { titulo: "¿Sabe qué es ACNUR?", codigo: "1", enunciados: { E5_unhcr: "¿Sabe qué es ACNUR?" } }), { estado: "listo", resultado: r });
    const h3 = host.querySelector("h3");
    expect(h3?.textContent).toBe("¿Sabe qué es ACNUR?");
    expect(h3?.getAttribute("title")).toBe("¿Sabe qué es ACNUR?");
    act(() =>
      root.render(
        <Cifra
          bloque={bloqueDePrueba("cifra", { variables: ["E5_unhcr"] }, { titulo: "¿Sabe qué es ACNUR?", codigo: "1", enunciados: { E5_unhcr: "¿Sabe qué es ACNUR?" } })}
          carga={{ estado: "listo", resultado: r }}
          contexto={contextoDePrueba([], { E5_unhcr: "Conoce ACNUR" })}
          resaltado={null}
        />,
      ),
    );
    expect(host.querySelector("h3")?.textContent).toBe("Conoce ACNUR");
    expect(host.querySelector("h3")?.getAttribute("title")).toBe("¿Sabe qué es ACNUR?");
    pintar(bloqueDePrueba("cifra", { variables: ["E5_unhcr"] }, { codigo: "1" }), { estado: "listo", resultado: r });
    // Sin rótulo ni enunciado guardado, el nombre del tipo (nunca el nombre interno de la pregunta).
    expect(host.querySelector("h3")?.textContent).toBe("Cifra destacada");
    expect(host.querySelector("h3")?.textContent).not.toContain("E5_unhcr");
    pintar(bloqueDePrueba("cifra", { medida: "conteo", variables: [] }), { estado: "listo", resultado: r });
    expect(host.querySelector("h3")?.textContent).toBe("Casos");
  });

  it("espera y error dentro del marco", () => {
    pintar(solidaridad, { estado: "cargando" });
    expect(host.querySelector("[aria-busy='true']")).not.toBeNull();
    expect(host.querySelector("h3")?.textContent).toBe("Recuerda mensajes de solidaridad");
    pintar(solidaridad, { estado: "error", mensaje: "El paquete no trae el archivo datos/p1/todos.json." });
    expect(host.querySelector("[role='alert']")?.textContent).toContain("El paquete no trae el archivo");
  });
});

describe("decimales de una cifra (R4)", () => {
  it("la media de una numérica lleva uno, como el formato de partida; el promedio de una escala, dos; el formato propio manda", async () => {
    const { decimalesDeLaCifra } = await import("./Cifra");
    const edad = bloqueDePrueba("cifra", { medida: "media", variables: ["A4"] }, {});
    expect(decimalesDeLaCifra(edad, null, "media")).toBe(1);
    expect(decimalesDeLaCifra(edad, resultadoDePrueba("media", 1283, [["", "", 19.37, 1283, "publicable"]]))).toBe(1);
    expect(decimalesDeLaCifra(edad, null, "promedio")).toBe(2);
    expect(decimalesDeLaCifra({ ...edad, aspecto: { formato: { decimales: 2 } } }, null, "media")).toBe(2);
  });
});

describe("conteo con varias bases (R16)", () => {
  it("nombra la base principal sin repetir la palabra: casos en la base principal, nunca la base Base", async () => {
    const { rotuloDeConteo } = await import("./Cifra");
    const r = resultadoDePrueba("conteo", 1283, [["casos", "Casos", 1283, 1283, "publicable"]]);
    const celda = r.celdas[0];
    expect(rotuloDeConteo(celda, r, { base_datos: "principal", rotulo: "Base principal" })).toBe("casos en la base principal");
    expect(rotuloDeConteo(celda, r, { base_datos: "principal", rotulo: "Base" })).toBe("casos en la base");
    expect(rotuloDeConteo(celda, r, { base_datos: "docentes", rotulo: "Docentes" })).toBe("casos en la base Docentes");
  });
});
