// @vitest-environment happy-dom
/**
 * R3 y R4 (prueba con un estudio real, 2026-11-24): las escalas, las tablas, el mapa de calor, el radar, las líneas, la
 * dispersión, la batería comparada y la fila de cifras se rotulaban con el nombre interno de la variable ("A1_leg",
 * "E2_sex: Mujer", "E1_age, promedio") aunque el motor ya entregaba el texto de cada parte en `etiqueta`. Ahora cada
 * bloque pasa la parte entera a `nombreDePregunta` y la fila de cifras lee la etiqueta de su parte.
 */
import { act, type ComponentType } from "react";
import { createRoot, type Root } from "react-dom/client";
import { afterEach, beforeEach, describe, expect, it } from "vitest";
import type { BloqueProps } from "../modelo/contratoVista";
import { normalizarResultado } from "../modelo/normalizar";
import type { Bloque, Resultado } from "../modelo/tipos";
import { armarBateria } from "./comparado/bateria";
import { Escala } from "./Escala";
import { FilaCifras, rotuloDeItem } from "./FilaCifras";
import { MapaCalor } from "./MapaCalor";
import { bloqueDePrueba, contextoDePrueba } from "./pruebaDeBloques";
import { Radar } from "./Radar";
import { Tabla } from "./Tabla";

const P1 = "¿Cuánta confianza tiene usted en las instituciones encargadas de la seguridad ciudadana en su distrito?";
const P2 = "¿Cuánta confianza tiene usted en la municipalidad de su distrito para resolver los problemas del barrio?";
const P3 = "¿Cuánta confianza tiene usted en la policía nacional para atender una denuncia en su comisaría?";
const PREGUNTAS: [string, string][] = [["A1_leg", P1], ["A2_leg", P2], ["A3_leg", P3]];

const celda = (codigo: string, etiqueta: string, valor: number, segmento: string | null = null) => ({
  codigo,
  etiqueta,
  segmento_codigo: segmento,
  segmento_etiqueta: segmento === null ? null : segmento === "1" ? "Hombre" : "Mujer",
  valor,
  n: Math.round(valor * 400),
  denominador: 400,
  estado: "publicable",
});

const parte = (variable: string, conSegmento = false) => ({
  medida: "frecuencia",
  variables: [variable],
  cruce: conSegmento ? "E2_sex" : null,
  corte: [],
  ponderado: false,
  escala: "proporcion",
  orden_filas: "cuestionario",
  proporciones_suman_uno: true,
  base: 400,
  avisos: [],
  celdas: conSegmento
    ? ["1", "2"].flatMap((s) => [celda("1", "Nada", 0.2, s), celda("2", "Algo", 0.3, s), celda("3", "Mucho", 0.5, s)])
    : [celda("1", "Nada", 0.2), celda("2", "Algo", 0.3), celda("3", "Mucho", 0.5)],
});

function conPartes(etiquetas: boolean, conSegmento = false): Resultado {
  const r = normalizarResultado({
    ...parte("A1_leg", conSegmento),
    variables: PREGUNTAS.map(([v]) => v),
    base: null,
    celdas: [],
    partes: PREGUNTAS.map(([v, e]) => ({ clave: v, ...(etiquetas ? { etiqueta: e } : {}), resultado: parte(v, conSegmento) })),
  });
  if (!r) throw new Error("resultado vacío");
  return r;
}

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

function pintar(Componente: ComponentType<BloqueProps>, bloque: Bloque, r: Resultado) {
  act(() => root.render(<Componente bloque={bloque} carga={{ estado: "listo", resultado: r }} contexto={contextoDePrueba()} resaltado={null} />));
  return host.textContent ?? "";
}

describe("el texto de cada pregunta, no su código", () => {
  const varias = { variables: PREGUNTAS.map(([v]) => v) };
  it.each([
    ["escala", Escala, bloqueDePrueba("escala", varias), false],
    ["tabla", Tabla, bloqueDePrueba("tabla", varias), false],
    ["mapa de calor", MapaCalor, bloqueDePrueba("mapa_calor", { ...varias, cruce: "E2_sex" }, { codigo: "3" }), true],
    ["radar", Radar, bloqueDePrueba("radar", varias, { codigo: "3" }), false],
  ] as const)("%s: rotula con la etiqueta del motor", (_n, Componente, bloque, conSegmento) => {
    const texto = pintar(Componente, bloque, conPartes(true, conSegmento));
    expect(texto).not.toMatch(/A[123]_leg/);
    // El radar escribe en sus ejes y en su lista la parte que distingue a cada pregunta (tanda 5, B1); el enunciado
    // entero del motor queda en el title.
    if (Componente === Radar) {
      expect(texto).toContain("Municipalidad de su distrito");
      expect([...host.querySelectorAll(".tb-radar-valores > li > span")].map((e) => e.getAttribute("title")).join("|")).toContain("confianza tiene usted en la municipalidad");
    } else expect(texto).toContain("confianza tiene usted en la municipalidad");
  });

  it("sin la etiqueta del motor se sigue leyendo (el código es el último recurso)", () => {
    expect(pintar(Escala, bloqueDePrueba("escala", varias), conPartes(false))).toContain("A1_leg");
  });

  it("la batería comparada toma la etiqueta del Total o del cruce", () => {
    const b = armarBateria(conPartes(false, true), conPartes(true), bloqueDePrueba("escala", varias), { insuficiente: 30 }, {});
    expect(b?.datos.filas.map((f) => f.etiqueta)).toEqual([P1, P2, P3]);
    const soloCruce = armarBateria(conPartes(true, true), null, bloqueDePrueba("escala", varias), { insuficiente: 30 }, {});
    expect(soloCruce?.datos.filas.map((f) => f.etiqueta)).toEqual([P1, P2, P3]);
  });
});

describe("la fila de cifras con el texto del motor", () => {
  const sexo = parte("E2_sex");
  const fila = bloqueDePrueba("fila_cifras", {
    variables: ["E2_sex", "E1_age"],
    items: [
      { id: "i1", medida: "frecuencia", variables: ["E2_sex"], codigo: "2" },
      { id: "i2", medida: "media", variables: ["E1_age"], codigo: null },
    ],
  } as Partial<Bloque["consulta"] & object>);
  const r = (): Resultado => {
    const x = normalizarResultado({
      ...sexo,
      base: null,
      celdas: [],
      partes: [
        { clave: "i1", etiqueta: "¿Cuál es su sexo?", etiqueta_opcion: "Mujer", resultado: { ...sexo, celdas: [celda("2", "Mujer", 0.5)] } },
        { clave: "i2", etiqueta: "¿Cuántos años cumplidos tiene usted?", resultado: { ...sexo, medida: "media", escala: "media", proporciones_suman_uno: null, variables: ["E1_age"], celdas: [{ ...celda("", "Media", 41.9), codigo: null }] } },
      ],
    });
    if (!x) throw new Error("resultado vacío");
    return x;
  };

  it("pregunta y opción del motor, y el promedio sin coma tras el signo", () => {
    const texto = pintar(FilaCifras, fila, r());
    expect(texto).not.toMatch(/E2_sex|E1_age/);
    expect(texto).toContain("¿Cuál es su sexo? Mujer");
    expect(texto).toContain("¿Cuántos años cumplidos tiene usted? (promedio)");
  });

  it("el rótulo del documento y el del analista van antes que el del motor", () => {
    const item = { id: "i1", medida: "frecuencia" as const, variables: ["E2_sex"], codigo: "2" };
    const p = { etiqueta: "¿Cuál es su sexo?", etiqueta_opcion: "Mujer" };
    expect(rotuloDeItem(fila, item, null, { E2_sex: "Sexo" }, undefined, p)).toBe("Sexo: Mujer");
    expect(rotuloDeItem(fila, item, null, {}, undefined, p)).toBe("¿Cuál es su sexo? Mujer");
    expect(rotuloDeItem(bloqueDePrueba("fila_cifras", {}, { rotulos_items: { i1: "Mujeres" } }), item, null, {}, undefined, p)).toBe("Mujeres");
  });
});

describe("mapa de calor con cruce (motor del 2026-11-25)", () => {
  const calor = bloqueDePrueba("mapa_calor", { variables: PREGUNTAS.map(([v]) => v), cruce: "E2_sex" }, { codigo: "3" });
  it("cada parte llega cruzada: dibuja una columna por grupo", () => {
    pintar(MapaCalor, calor, conPartes(true, true));
    expect(host.textContent).toContain("Hombre");
    expect(host.textContent).toContain("Mujer");
  });
  it("si las partes llegan sin grupos, lo dice en lugar de quedar vacío", () => {
    const texto = pintar(MapaCalor, calor, conPartes(true, false));
    expect(texto).toContain("Mapa sin columnas");
    expect(texto).toContain("sin partir por grupos");
  });
});
