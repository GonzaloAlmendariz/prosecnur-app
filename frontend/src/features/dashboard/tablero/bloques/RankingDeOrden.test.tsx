// @vitest-environment happy-dom
/**
 * Ranking de una pregunta de ordenamiento: la forma de la lámina de Gráficos (`lamina_ranking.R`). Fija el orden del
 * ranking, la columna de la derecha (posición en un ordenamiento completo, "Entre los N primeros" en uno parcial o
 * elegida), que la cifra oculta no se despeja y que la cifra que no cabe sale con su guía.
 */
import { act } from "react";
import { createRoot, type Root } from "react-dom/client";
import { afterEach, beforeEach, describe, expect, it } from "vitest";
import { normalizarResultado } from "../modelo/normalizar";
import type { Resultado } from "../modelo/tipos";
import { bloqueDePrueba, contextoDePrueba } from "./pruebaDeBloques";
import { componenteDe } from "./registro";
import { columnaDeOrden, lugarOrdinal, rotuloDeColumna, sumaDePrimeros, celdasDeOpcion } from "./RankingDeOrden";
import { ladosFuera } from "./TramosApilados";

type Fila = [codigo: string, etiqueta: string, lugares: (number | null)[]];

function resultadoDeOrden(filas: Fila[], completo: boolean, promedios: (number | null)[], extra: Record<string, unknown> = {}): Resultado {
  const lugares = completo ? filas.length : filas[0][2].length - 1;
  const seg = (k: number) => (k < lugares ? String(k + 1) : "sin");
  const etq = (k: number) => (k < lugares ? `${lugarOrdinal(k + 1)} lugar` : "No la ubicó");
  const r = normalizarResultado({
    medida: "orden", variables: ["prio"], cruce: null, corte: [], ponderado: false, escala: "proporcion",
    orden_filas: "cuestionario", proporciones_suman_uno: true, base: 200, avisos: [], partes: [], grupos: [], codigos: [],
    celdas: filas.flatMap(([codigo, etiqueta, vs]) =>
      vs.map((v, k) => ({ codigo, etiqueta, segmento_codigo: seg(k), segmento_etiqueta: etq(k), valor: v, n: v === null ? null : Math.round(v * 200), denominador: 200, estado: v === null ? "suprimida" : "publicable" })),
    ),
    orden: { lugares, completo, opciones: filas.map(([codigo, etiqueta], i) => ({ codigo, etiqueta, puesto: i + 1, promedio: promedios[i], mediana: promedios[i] === null ? null : Math.round(promedios[i] ?? 0), ...((extra.opciones as Record<string, unknown>[] | undefined)?.[i] ?? {}) })), pares: extra.pares ?? [] },
  });
  if (!r) throw new Error("sin resultado");
  return r;
}

const COMPLETO = resultadoDeOrden(
  [
    ["a", "Salud", [0.5, 0.3, 0.2]],
    ["b", "Empleo", [0.3, 0.45, 0.25]],
    ["c", "Seguridad", [0.2, 0.25, 0.55]],
  ],
  true,
  [1.7, 1.95, 2.35],
);
const PARCIAL = resultadoDeOrden(
  [
    ["a", "Salud", [0.4, 0.3, 0.3]],
    ["b", "Empleo", [0.35, 0.3, 0.35]],
    ["c", "Seguridad", [0.03, null, null]],
  ],
  false,
  [1.4, 1.5, null],
);

let host: HTMLDivElement;
let raiz: Root;
beforeEach(() => {
  (globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true;
  host = document.createElement("div");
  document.body.append(host);
  raiz = createRoot(host);
});
afterEach(() => {
  act(() => raiz.unmount());
  host.remove();
});

function dibujar(r: Resultado, aspecto = {}) {
  const Ranking = componenteDe("ranking");
  act(() => raiz.render(<Ranking bloque={bloqueDePrueba("ranking", { medida: "orden", variables: ["prio"] }, aspecto)} carga={{ estado: "listo", resultado: r }} contexto={contextoDePrueba()} resaltado={null} />));
}
const columna = () => [...host.querySelectorAll(".tb-orden-col")].map((e) => (e.textContent ?? "").replace(/\s/gu, " "));

describe("ranking de una pregunta de ordenamiento", () => {
  it("el normalizador lee las opciones en el orden del ranking", () => {
    expect(COMPLETO.orden?.opciones.map((o) => o.codigo)).toEqual(["a", "b", "c"]);
    expect(PARCIAL.orden).toMatchObject({ lugares: 2, completo: false });
  });

  it("un ordenamiento completo lleva la posición promedio, y la mediana si se elige", () => {
    dibujar(COMPLETO);
    expect(host.querySelector(".tb-orden")).not.toBeNull();
    expect([...host.querySelectorAll(".tb-orden-rot")].map((e) => e.textContent)).toEqual(["Salud", "Empleo", "Seguridad"]);
    expect(host.querySelector(".tb-orden-cabcol")?.textContent).toBe("Posición promedio");
    expect(columna()).toEqual(["1.7", "2.0", "2.4"]);
    dibujar(COMPLETO, { centro: "mediana" });
    expect(host.querySelector(".tb-orden-cabcol")?.textContent).toBe("Posición mediana");
    expect(columna()).toEqual(["2.º", "2.º", "2.º"]);
  });

  it("un ordenamiento parcial suma \"No la ubicó\" y la columna es la de los primeros; la cifra oculta no se despeja", () => {
    dibujar(PARCIAL);
    expect(host.querySelector(".tb-orden-cabcol")?.textContent).toBe("Entre los dos primeros");
    expect(columna()).toEqual(["70 %", "65 %", "Sin cifra"]);
    expect([...host.querySelectorAll(".tb-orden-ley li")].map((e) => e.textContent)).toEqual(["1.er lugar", "2.º lugar", "No la ubicó"]);
    dibujar(PARCIAL, { columna_orden: "primeros", primeros_orden: 1 });
    expect(host.querySelector(".tb-orden-cabcol")?.textContent).toBe("En primer lugar");
    expect(columna()).toEqual(["40 %", "35 %", "3 %"]);
  });

  it("la cifra que no cabe sale con su guía, alternando abajo y arriba", () => {
    expect(ladosFuera([false, true, true, false, true])).toEqual([null, "abajo", "arriba", null, "abajo"]);
    expect(ladosFuera([true, false, true])).toEqual(["abajo", null, "abajo"]);
    expect(ladosFuera([true, true, true])).toEqual(["abajo", "arriba", "abajo"]);
    // Con la pista medida: cuatro tramos angostos seguidos al final (centros a 8 px, cifras de 24 px). La tercera ya no
    // va abajo sobre la primera: la que no entra en ningún lado queda en el título de su tramo.
    const cajas = [{ izq: 0, der: 0 }, { izq: 488, der: 512 }, { izq: 496, der: 520 }, { izq: 504, der: 528 }, { izq: 512, der: 536 }];
    expect(ladosFuera([false, true, true, true, true], cajas)).toEqual([null, "abajo", "arriba", null, null]);
    // Separadas lo suficiente, todas abajo.
    expect(ladosFuera([true, true], [{ izq: 0, der: 24 }, { izq: 40, der: 64 }])).toEqual(["abajo", "abajo"]);
    dibujar(PARCIAL, { columna_orden: "primeros", primeros_orden: 1 });
    const fila = host.querySelectorAll(".tb-orden-fila")[2];
    expect(fila.querySelector('.tb-tramo-cifra[data-guia="abajo"]')?.getAttribute("data-visible")).toBe("si");
  });

  it("la columna se acota a los lugares y la suma respeta lo publicado", () => {
    expect(columnaDeOrden({ columna_orden: "primeros", primeros_orden: 9 }, 3, true)).toEqual({ tipo: "primeros", n: 3 });
    expect(rotuloDeColumna({ tipo: "primeros", n: 3 })).toBe("Entre los tres primeros");
    expect(sumaDePrimeros(celdasDeOpcion(PARCIAL, "c"), 2)).toBeNull();
    expect(sumaDePrimeros(celdasDeOpcion(PARCIAL, "a"), 2)).toBeCloseTo(0.7);
  });

  it("con otra medida el ranking sigue siendo de barras", () => {
    const Ranking = componenteDe("ranking");
    act(() => raiz.render(<Ranking bloque={bloqueDePrueba("ranking", { medida: "frecuencia", variables: ["P1"] })} carga={{ estado: "listo", resultado: null }} contexto={contextoDePrueba()} resaltado={null} />));
    expect(host.querySelector(".tb-orden")).toBeNull();
  });
});

describe("otras lecturas del ranking (eje, mapa y pares)", () => {
  const P: [string, string, number | null][] = [
    ["a", "b", 0.6], ["b", "a", 0.4], ["a", "c", 0.7], ["c", "a", 0.3], ["b", "c", null], ["c", "b", null],
  ];
  const CON_PARES = resultadoDeOrden(
    [
      ["a", "Salud", [0.5, 0.3, 0.2]],
      ["b", "Empleo", [0.3, 0.45, 0.25]],
      ["c", "Seguridad", [0.2, 0.25, 0.55]],
    ],
    true,
    [1.7, 1.95, 2.35],
    {
      opciones: [{ q1: 1, q3: 2, gana: 2 }, { q1: 1, q3: 3, gana: null }, { q1: 2, q3: 3, gana: null }],
      pares: P.map(([fila, col, v]) => ({ fila, columna: col, valor: v, estado: v === null ? "suprimida" : "publicable" })),
    },
  );

  it("el eje pone el punto en su lugar y dice el primer lugar al lado", () => {
    dibujar(CON_PARES, { lectura_orden: "eje" });
    expect(host.querySelector(".tb-orden-cabcol")?.textContent).toBe("En primer lugar");
    expect(columna().slice(1)).toEqual(["50 %", "30 %", "20 %"]);
    expect([...host.querySelectorAll(".tb-orden-cifra")].map((e) => e.textContent)).toEqual(["1.7", "2.0", "2.4"]);
    expect(host.querySelector(".tb-orden-banda")).toBeNull();
    dibujar(CON_PARES, { lectura_orden: "eje", centro: "mediana" });
    expect(host.querySelectorAll(".tb-orden-banda")).toHaveLength(3);
    expect(host.querySelector(".tb-orden-cifra")?.textContent).toBe("2.º");
  });

  it("el mapa tiñe una celda por lugar y conserva la columna de la derecha", () => {
    dibujar(CON_PARES, { lectura_orden: "mapa" });
    const primera = host.querySelector(".tb-orden-fila .tb-orden-celdas");
    expect([...(primera?.querySelectorAll(".tb-orden-celda") ?? [])].map((e) => e.textContent)).toEqual(["50", "30", "20"]);
    expect(host.querySelector(".tb-orden-cabcol")?.textContent).toBe("Posición promedio");
  });

  it("los pares dejan vacía la diagonal y la celda que no se publica, y dicen a cuántas les gana", () => {
    dibujar(CON_PARES, { lectura_orden: "pares" });
    const filas = [...host.querySelectorAll(".tb-orden-fila")];
    const celdas = (i: number) => [...filas[i].querySelectorAll(".tb-orden-celda")].map((e) => e.textContent);
    expect(celdas(0)).toEqual(["", "60", "70"]);
    expect(celdas(1)).toEqual(["40", "", ""]);
    expect(filas[1].querySelectorAll(".tb-orden-celda.is-vacia")).toHaveLength(1);
    expect(columna().slice(1)).toEqual(["2 de 2", "Sin cifra", "Sin cifra"]);
    expect(host.textContent).toContain("Cada celda: % que puso la opción de la fila antes que la de la columna");
  });
});
