// @vitest-environment happy-dom
/**
 * La opción de un hallazgo y de una cifra es fija (revisión metodológica del 2026-11-24, M8): la frase escrita no
 * cambia con el filtro, así que la cifra tampoco salta de una respuesta a otra.
 *
 * Caso: sin filtro "De acuerdo" tiene 40 % y "En desacuerdo" 35 %; con el filtro, 30 % y 45 %. Hoy el hallazgo sin
 * opción elegida muestra "En desacuerdo, 45 %" con el filtro, bajo una frase escrita para "De acuerdo".
 */
import { act } from "react";
import { createRoot, type Root } from "react-dom/client";
import { afterEach, beforeEach, describe, expect, it } from "vitest";
import type { CargaDeBloque, ContextoDeBloque } from "../modelo/contratoVista";
import { ESPACIO_PORCENTAJE as E } from "../modelo/formato";
import type { Resultado } from "../modelo/tipos";
import { Cifra } from "./Cifra";
import { Hallazgo } from "./Hallazgo";
import { indicadorDeLaCifra } from "./comparado/cifras";
import { masFrecuenteDelTotal, opcionDeLaCifra, opcionParaFijar } from "./opcionDeLaCifra";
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

const mujer = [{ variable: "E2_sex", codigo: "2" }];
const sinFiltro = resultadoDePrueba("frecuencia", 1283, [
  ["1", "De acuerdo", 0.4, 513, "publicable"],
  ["2", "En desacuerdo", 0.35, 449, "publicable"],
  ["3", "Ni de acuerdo ni en desacuerdo", 0.25, 321, "publicable"],
]);
const conFiltro = (total: Resultado | null): Resultado => ({
  ...resultadoDePrueba(
    "frecuencia",
    640,
    [
      ["1", "De acuerdo", 0.3, 192, "publicable"],
      ["2", "En desacuerdo", 0.45, 288, "publicable"],
      ["3", "Ni de acuerdo ni en desacuerdo", 0.25, 160, "publicable"],
    ],
    mujer,
  ),
  total,
});
const hallazgo = bloqueDePrueba("hallazgo", { variables: ["P1"] }, { titulo: "Acuerdo", texto: "Cuatro de cada diez están de acuerdo." });
const contexto = (c: Partial<ContextoDeBloque> = {}): ContextoDeBloque => ({ ...contextoDePrueba(mujer), ...c });
const pintar = (Componente: typeof Hallazgo, carga: CargaDeBloque, ctx = contexto(), bloque = hallazgo) => act(() => root.render(<Componente bloque={bloque} carga={carga} contexto={ctx} resaltado={null} />));

describe("M8: sin opción guardada, la más frecuente del total sin el filtro", () => {
  it("la opción no cambia con el filtro: De acuerdo, 30 %, nombrada", () => {
    pintar(Hallazgo, { estado: "listo", resultado: conFiltro(sinFiltro) });
    expect(host.querySelector(".tb-hallazgo-cifra")?.textContent).toBe(`30.0${E}%`);
    expect(host.querySelector(".tb-hallazgo-opcion")?.textContent).toBe("Respuesta más frecuente en el total: De acuerdo");
  });

  it("sin el total sin filtro, no publica cifra y dice por qué", () => {
    pintar(Hallazgo, { estado: "listo", resultado: conFiltro(null) });
    expect(host.querySelector(".tb-hallazgo-cifra")).toBeNull();
    expect(host.textContent).toContain("Sin opción fijada: con este filtro no se sabe cuál es la más frecuente.");
  });

  it("la cifra destacada sigue la misma regla", () => {
    pintar(Cifra, { estado: "listo", resultado: conFiltro(sinFiltro) }, contexto(), { ...hallazgo, tipo: "cifra" });
    expect(host.querySelector(".tb-cifra-num")?.textContent).toBe(`30.0${E}%`);
    expect(host.querySelector(".tb-cifra-rot")?.textContent).toBe("Respuesta más frecuente en el total: De acuerdo");
  });

  it("en el editor, el bloque dice que le falta fijar la opción", () => {
    pintar(Hallazgo, { estado: "listo", resultado: sinFiltro }, contexto({ filtro: [], modo: "editor" }));
    expect(host.textContent).toContain("Falta fijar la opción en el panel.");
  });
});

describe("M8: con opción guardada", () => {
  const fijo = { ...hallazgo, aspecto: { ...hallazgo.aspecto, codigo: "1" } };
  it("la opción guardada, con el filtro", () => {
    pintar(Hallazgo, { estado: "listo", resultado: conFiltro(null) }, contexto(), fijo);
    expect(host.querySelector(".tb-hallazgo-cifra")?.textContent).toBe(`30.0${E}%`);
    expect(host.querySelector(".tb-hallazgo-opcion")?.textContent).toBe("De acuerdo");
  });

  it("un código que ya no existe: aviso con su causa, nunca la más frecuente", () => {
    const viejo = { ...hallazgo, aspecto: { ...hallazgo.aspecto, codigo: "9" } };
    pintar(Hallazgo, { estado: "listo", resultado: conFiltro(sinFiltro) }, contexto(), viejo);
    expect(host.querySelector(".tb-hallazgo-cifra")).toBeNull();
    expect(host.textContent).toContain("La opción elegida ya no está entre las respuestas de la pregunta");
  });

  it("una opción suprimida con el filtro: sin cifra, sin saltar a otra", () => {
    const r = { ...conFiltro(null), celdas: conFiltro(null).celdas.map((c) => (c.codigo === "1" ? { ...c, estado: "suprimida" as const, valor: null, n: null } : c)) };
    pintar(Hallazgo, { estado: "listo", resultado: r }, contexto(), fijo);
    expect(host.querySelector(".tb-hallazgo-cifra")).toBeNull();
    expect(host.textContent).not.toContain("45.0");
  });
});

describe("M8: cómo se resuelve la más frecuente", () => {
  const ctx = contextoDePrueba();
  it("empate: la primera en el orden del cuestionario", () => {
    const t = resultadoDePrueba("frecuencia", 100, [
      ["2", "B", 0.4, 40, "publicable"],
      ["1", "A", 0.4, 40, "publicable"],
      ["3", "C", 0.2, 20, "publicable"],
    ]);
    expect(masFrecuenteDelTotal(t, "P1", { ...ctx, listas: { P1: { lista: "l", escala: false, opciones: ["1", "2", "3"] } } })).toEqual({ codigo: "1" });
    expect(masFrecuenteDelTotal(t, "P1", ctx)).toEqual({ codigo: "2" });
  });

  it("No sabe nunca es la más frecuente", () => {
    const t = resultadoDePrueba("frecuencia", 100, [
      ["1", "Sí", 0.2, 20, "publicable"],
      ["2", "No", 0.3, 30, "publicable"],
      ["98", "No sabe", 0.5, 50, "publicable"],
    ]);
    expect(masFrecuenteDelTotal(t, "P1", { ...ctx, listas: { P1: { lista: "l", escala: false, opciones: ["1", "2", "98"], noSustantivas: ["98"] } } })).toEqual({ codigo: "2" });
  });

  it("una respuesta múltiple dice % que mencionó", () => {
    const m = { ...resultadoDePrueba("multiple", 100, [["1", "Radio", 0.6, 60, "publicable"], ["2", "TV", 0.7, 70, "publicable"]]) };
    pintar(Cifra, { estado: "listo", resultado: m }, contextoDePrueba(), bloqueDePrueba("cifra", { medida: "multiple", variables: ["P1"] }, { titulo: "Medios", codigo: "1" }));
    expect(host.querySelector(".tb-cifra-rot")?.textContent).toBe("% que mencionó Radio");
  });

  it("el editor guarda la opción concreta, resuelta contra el total sin filtro", () => {
    expect(opcionParaFijar(hallazgo, conFiltro(sinFiltro), contexto())).toBe("1");
    expect(opcionParaFijar(hallazgo, conFiltro(null), contexto())).toBeNull();
    expect(opcionParaFijar({ ...hallazgo, aspecto: { codigo: "2" } }, sinFiltro, contexto())).toBeNull();
    expect(opcionDeLaCifra(hallazgo, sinFiltro, contextoDePrueba())).toEqual({ tipo: "mas_frecuente", codigo: "1" });
  });

  it("comparado: la misma opción para el Total y todos los grupos, la del total sin filtro", () => {
    expect(indicadorDeLaCifra(hallazgo, conFiltro(sinFiltro), contexto())).toEqual({ tipo: "codigo", codigo: "1" });
    expect(indicadorDeLaCifra(hallazgo, conFiltro(null), contexto())).toBeNull();
  });
});

describe("cifra destacada sobre un cruce", () => {
  const celda = (codigo: string, etiqueta: string, segmento_codigo: string, segmento_etiqueta: string, valor: number, denominador: number) => ({
    ...resultadoDePrueba("frecuencia", 487, [[codigo, etiqueta, valor, Math.round(valor * denominador), "publicable"]]).celdas[0],
    segmento_codigo, segmento_etiqueta, denominador,
  });
  const cruce: Resultado = {
    ...resultadoDePrueba("frecuencia", 487, []),
    medida: "cruce",
    cruce: "turno",
    celdas: [
      celda("1", "En desacuerdo", "m", "Mañana", 0.214, 285), celda("2", "De acuerdo", "m", "Mañana", 0.33, 285),
      celda("1", "En desacuerdo", "t", "Tarde", 0.356, 202), celda("2", "De acuerdo", "t", "Tarde", 0.26, 202),
    ],
  };
  const dibujar = (codigo: string | null) => {
    const bloque = bloqueDePrueba("cifra", { medida: "cruce", cruce: "turno" }, codigo === null ? {} : { codigo });
    act(() => root.render(<Cifra bloque={bloque} carga={{ estado: "listo", resultado: cruce } as CargaDeBloque} contexto={contextoDePrueba()} resaltado={null} />));
    return host.textContent ?? "";
  };

  it("nombra la opción, el grupo y sus casos: nunca el primer grupo sin decirlo", () => {
    const texto = dibujar(null);
    expect(texto).toContain("35.6");
    expect(texto).toContain("En desacuerdo, Tarde (202 casos)");
  });

  it("respeta la opción elegida, en el grupo donde es mayor", () => {
    const texto = dibujar("2");
    expect(texto).toContain("33.0");
    expect(texto).toContain("De acuerdo, Mañana (285 casos)");
  });

  it("una opción elegida que nadie marcó se publica con su cero", () => {
    const nadie: Resultado = { ...cruce, celdas: [celda("3", "Neutral", "m", "Mañana", 0, 285), celda("3", "Neutral", "t", "Tarde", 0, 202)] };
    const opcion = opcionDeLaCifra(bloqueDePrueba("cifra", { medida: "cruce", cruce: "turno" }, { codigo: "3" }), nadie, contextoDePrueba());
    expect(opcion).toEqual({ tipo: "de_grupo", codigo: "3", segmento: "m" });
  });
});
