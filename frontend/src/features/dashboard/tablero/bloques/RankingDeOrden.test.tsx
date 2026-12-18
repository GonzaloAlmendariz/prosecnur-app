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

function resultadoDeOrden(filas: Fila[], completo: boolean, promedios: (number | null)[]): Resultado {
  const lugares = completo ? filas.length : filas[0][2].length - 1;
  const seg = (k: number) => (k < lugares ? String(k + 1) : "sin");
  const etq = (k: number) => (k < lugares ? `${lugarOrdinal(k + 1)} lugar` : "No la ubicó");
  const r = normalizarResultado({
    medida: "orden", variables: ["prio"], cruce: null, corte: [], ponderado: false, escala: "proporcion",
    orden_filas: "cuestionario", proporciones_suman_uno: true, base: 200, avisos: [], partes: [], grupos: [], codigos: [],
    celdas: filas.flatMap(([codigo, etiqueta, vs]) =>
      vs.map((v, k) => ({ codigo, etiqueta, segmento_codigo: seg(k), segmento_etiqueta: etq(k), valor: v, n: v === null ? null : Math.round(v * 200), denominador: 200, estado: v === null ? "suprimida" : "publicable" })),
    ),
    orden: { lugares, completo, opciones: filas.map(([codigo, etiqueta], i) => ({ codigo, etiqueta, puesto: i + 1, promedio: promedios[i], mediana: promedios[i] === null ? null : Math.round(promedios[i] ?? 0) })) },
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
    expect(host.querySelector(".tb-orden-cab")?.textContent).toBe("Posición promedio");
    expect(columna()).toEqual(["1.7", "2.0", "2.4"]);
    dibujar(COMPLETO, { centro: "mediana" });
    expect(host.querySelector(".tb-orden-cab")?.textContent).toBe("Posición mediana");
    expect(columna()).toEqual(["2.º", "2.º", "2.º"]);
  });

  it("un ordenamiento parcial suma \"No la ubicó\" y la columna es la de los primeros; la cifra oculta no se despeja", () => {
    dibujar(PARCIAL);
    expect(host.querySelector(".tb-orden-cab")?.textContent).toBe("Entre los 2 primeros");
    expect(columna()).toEqual(["70 %", "65 %", ""]);
    expect([...host.querySelectorAll(".tb-orden-ley li")].map((e) => e.textContent)).toEqual(["1.er lugar", "2.º lugar", "No la ubicó"]);
    dibujar(PARCIAL, { columna_orden: "primeros", primeros_orden: 1 });
    expect(host.querySelector(".tb-orden-cab")?.textContent).toBe("En primer lugar");
    expect(columna()).toEqual(["40 %", "35 %", "3 %"]);
  });

  it("la cifra que no cabe sale con su guía, alternando abajo y arriba", () => {
    expect(ladosFuera([false, true, true, false, true])).toEqual([null, "abajo", "arriba", null, "abajo"]);
    dibujar(PARCIAL, { columna_orden: "primeros", primeros_orden: 1 });
    const fila = host.querySelectorAll(".tb-orden-fila")[2];
    expect(fila.querySelector('.tb-tramo-cifra[data-guia="abajo"]')?.getAttribute("data-visible")).toBe("si");
  });

  it("la columna se acota a los lugares y la suma respeta lo publicado", () => {
    expect(columnaDeOrden({ columna_orden: "primeros", primeros_orden: 9 }, 3, true)).toEqual({ tipo: "primeros", n: 3 });
    expect(rotuloDeColumna({ tipo: "primeros", n: 3 })).toBe("Entre los 3 primeros");
    expect(sumaDePrimeros(celdasDeOpcion(PARCIAL, "c"), 2)).toBeNull();
    expect(sumaDePrimeros(celdasDeOpcion(PARCIAL, "a"), 2)).toBeCloseTo(0.7);
  });

  it("con otra medida el ranking sigue siendo de barras", () => {
    const Ranking = componenteDe("ranking");
    act(() => raiz.render(<Ranking bloque={bloqueDePrueba("ranking", { medida: "frecuencia", variables: ["P1"] })} carga={{ estado: "listo", resultado: null }} contexto={contextoDePrueba()} resaltado={null} />));
    expect(host.querySelector(".tb-orden")).toBeNull();
  });
});
