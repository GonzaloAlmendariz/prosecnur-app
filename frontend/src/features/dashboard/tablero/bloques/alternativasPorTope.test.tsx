// @vitest-environment happy-dom
/**
 * Cada alternativa que declara la tabla de capacidad (`modelo/capacidadDeTipos.ts`, `siExcede`) se dibuja de verdad con
 * el mismo resultado: un bloque que excede su tope no queda en espera, en error ni vacío, y conserva cada cifra
 * publicada. Aquí van las que la matriz de robustez no recorre: escala, cruce apilado y mapa de calor a tabla, y líneas
 * a mapa de calor.
 */
import { act } from "react";
import { createRoot } from "react-dom/client";
import { afterEach, describe, expect, it } from "vitest";
import { CAPACIDAD } from "../modelo/capacidadDeTipos";
import { formatoPorcentaje } from "../modelo/formato";
import type { Bloque, Resultado } from "../modelo/tipos";
import { dibujoPorCapacidad } from "./capacidadDelBloque";
import { bloqueDePrueba, contextoDePrueba, resultadoDePrueba } from "./pruebaDeBloques";
import { componenteDe } from "./registro";

(globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true;
afterEach(() => {
  document.body.innerHTML = "";
});

function dibujar(bloque: Bloque, resultado: Resultado): HTMLElement {
  const host = document.createElement("div");
  document.body.append(host);
  const C = componenteDe(bloque.tipo);
  act(() => createRoot(host).render(<C bloque={bloque} carga={{ estado: "listo", resultado }} contexto={contextoDePrueba()} resaltado={null} />));
  return host;
}

/** Proporciones distintas que suman uno, para `n` respuestas. */
const reparto = (n: number): number[] => {
  const pesos = Array.from({ length: n }, (_, i) => n - i + 1);
  const suma = pesos.reduce((a, b) => a + b, 0);
  return pesos.map((p) => Math.round((p / suma) * 1000) / 1000);
};
const frecuencia = (n: number): Resultado =>
  resultadoDePrueba(
    "frecuencia",
    1000,
    reparto(n).map((v, i) => [String(i + 1), `Respuesta ${i + 1}`, v, Math.round(v * 1000), "publicable"] as [string, string, number, number, "publicable"]),
  );
/** Una pregunta de `opciones` respuestas partida por `grupos` grupos, como la escribe el motor en un cruce. */
function cruce(opciones: number, grupos: number): Resultado {
  const base = resultadoDePrueba("cruce", 900, []);
  const molde = frecuencia(opciones).celdas;
  return {
    ...base,
    cruce: "SEG",
    celdas: Array.from({ length: grupos }, (_, j) => molde.map((c) => ({ ...c, segmento_codigo: String(j + 1), segmento_etiqueta: `Grupo ${j + 1}`, n: null, denominador: 300 }))).flat(),
  };
}
/** `preguntas` preguntas con una cifra por grupo, como las pide un mapa de calor o unas líneas. */
function bateriaPorGrupos(preguntas: number, grupos: number): Resultado {
  const parte = (k: number): Resultado => ({
    ...resultadoDePrueba("cruce", 900, []),
    cruce: "SEG",
    celdas: Array.from({ length: grupos }, (_, j) => ({ ...frecuencia(2).celdas[0], codigo: "1", etiqueta: "De acuerdo", segmento_codigo: String(j + 1), segmento_etiqueta: `Grupo ${j + 1}`, valor: 0.2 + ((j + k) % 6) / 10, n: null, denominador: 300 })),
  });
  return { ...resultadoDePrueba("cruce", 900, []), cruce: "SEG", partes: Array.from({ length: preguntas }, (_, k) => ({ clave: `A${k + 1}`, etiqueta: `Pregunta ${k + 1}`, resultado: parte(k) })) };
}

const sinEstado = (host: HTMLElement) => {
  expect(host.querySelector(".tb-estado-espera, .tb-estado-error")).toBeNull();
  expect(host.querySelectorAll(".tb-bloque-cuerpo > .tb-estado:not(.tb-bloque-chico)")).toHaveLength(0);
};

describe("cada alternativa de la tabla se dibuja con el mismo resultado", () => {
  it("una escala de 8 respuestas se dibuja en tabla, con sus 8 cifras", () => {
    const bloque = bloqueDePrueba("escala", { variables: ["P1"] }, { titulo: "Frecuencia de uso" });
    const r = frecuencia(8);
    expect(dibujoPorCapacidad({ bloque, carga: { estado: "listo", resultado: r } })).toEqual({ tipo: "tabla", causa: "Hasta 7 respuestas en una escala apilada." });
    const host = dibujar(bloque, r);
    expect(host.querySelector(".tb-bloque")?.getAttribute("data-tipo")).toBe("tabla");
    sinEstado(host);
    for (const v of reparto(8)) expect(host.textContent).toContain(formatoPorcentaje(v));
  });
  it("con 7 respuestas la escala sigue siendo una escala", () => {
    const bloque = bloqueDePrueba("escala", { variables: ["P1"] }, { titulo: "Frecuencia de uso" });
    expect(dibujoPorCapacidad({ bloque, carga: { estado: "listo", resultado: frecuencia(7) } })).toBeNull();
    expect(dibujar(bloque, frecuencia(7)).querySelector(".tb-bloque")?.getAttribute("data-tipo")).toBe("escala");
  });
  it("7 respuestas y un \"SIN INF\" siguen siendo una escala: lo que no es un punto no cuenta para el tope", () => {
    const bloque = bloqueDePrueba("escala", { variables: ["P1"] }, { titulo: "Frecuencia de uso" });
    const r = frecuencia(8);
    const celdas = r.celdas.map((c, i) => (i === 7 ? { ...c, etiqueta: "SIN INF" } : c));
    expect(dibujoPorCapacidad({ bloque, carga: { estado: "listo", resultado: { ...r, celdas } } })).toBeNull();
  });
  it("un cruce apilado de 8 respuestas se dibuja en tabla; agrupado o en mapa de calor no tiene ese tope", () => {
    const bloque = bloqueDePrueba("cruce", { medida: "cruce", variables: ["P1"], cruce: "SEG" }, { titulo: "Uso por zona" });
    const r = cruce(8, 2);
    expect(dibujoPorCapacidad({ bloque, carga: { estado: "listo", resultado: r } })).toEqual({ tipo: "tabla", causa: "Hasta 7 respuestas en un cruce apilado." });
    const host = dibujar(bloque, r);
    expect(host.querySelector(".tb-bloque")?.getAttribute("data-tipo")).toBe("tabla");
    sinEstado(host);
    expect(dibujoPorCapacidad({ bloque: { ...bloque, aspecto: { ...bloque.aspecto, modo_cruce: "agrupadas" } }, carga: { estado: "listo", resultado: r } })).toBeNull();
    expect(dibujoPorCapacidad({ bloque, carga: { estado: "listo", resultado: cruce(7, 2) } })).toBeNull();
  });
  it("un mapa de calor de 13 grupos se dibuja en tabla", () => {
    const bloque = bloqueDePrueba("mapa_calor", { medida: "cruce", variables: ["A1", "A2", "A3"], cruce: "SEG" }, { titulo: "Confianza por distrito", codigo: "1" });
    const r = bateriaPorGrupos(3, 13);
    expect(dibujoPorCapacidad({ bloque, carga: { estado: "listo", resultado: r } })).toEqual({ tipo: "tabla", causa: "Hasta 12 grupos en un mapa de calor." });
    const host = dibujar(bloque, r);
    expect(host.querySelector(".tb-bloque")?.getAttribute("data-tipo")).toBe("tabla");
    sinEstado(host);
    expect(dibujoPorCapacidad({ bloque, carga: { estado: "listo", resultado: bateriaPorGrupos(3, 12) } })).toBeNull();
  });
  it("unas líneas de 7 series y 5 puntos se dibujan en mapa de calor", () => {
    const variables = Array.from({ length: 7 }, (_, k) => `A${k + 1}`);
    const bloque = bloqueDePrueba("lineas", { medida: "cruce", variables, cruce: "SEG" }, { titulo: "Confianza por zona", codigo: "1" });
    const r = bateriaPorGrupos(7, 5);
    expect(dibujoPorCapacidad({ bloque, carga: { estado: "listo", resultado: r } })).toEqual({ tipo: "mapa_calor", causa: "Hasta 6 series en un gráfico de líneas." });
    const host = dibujar(bloque, r);
    expect(host.querySelector(".tb-bloque")?.getAttribute("data-tipo")).toBe("mapa_calor");
    sinEstado(host);
  });
  it("toda alternativa declarada tiene un caso aquí o en la matriz de robustez", () => {
    const declaradas = Object.entries(CAPACIDAD).flatMap(([tipo, c]) => (c.siExcede ? [`${tipo} a ${c.siExcede}`] : []));
    expect(declaradas.sort()).toEqual(["cruce a tabla", "dona a barras", "escala a tabla", "lineas a mapa_calor", "mapa_calor a tabla", "radar a escala"]);
  });
});
