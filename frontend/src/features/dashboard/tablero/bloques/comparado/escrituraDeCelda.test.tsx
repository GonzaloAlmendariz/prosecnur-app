// @vitest-environment happy-dom
/**
 * F8 (revisión del tablero publicado): una celda que no se publica se escribe igual en todas las formas del comparado.
 * Con base insuficiente, sus casos ("12 casos") a la vista en barras pegadas, apiladas, mapa de calor, tabla y puntos;
 * suprimida, el guion a la vista y su causa para el lector de pantalla. Ninguna forma deja una celda muda: tampoco la
 * del Total suprimido en la tabla equivalente ni en la tabla comparada.
 */
import { act } from "react";
import { createRoot, type Root } from "react-dom/client";
import { afterEach, beforeEach, describe, expect, it } from "vitest";
import { normalizarResultado } from "../../modelo/normalizar";
import type { Resultado } from "../../modelo/tipos";
import { bloqueDePrueba, contextoDePrueba } from "../pruebaDeBloques";
import { armarComparado } from "./comparado";
import { CruceComparado, type FormaDibujada } from "./CruceComparado";
import { escrituraDeCelda } from "./escrituraDeCelda";
import { PuntosPorGrupo } from "./PuntosPorGrupo";
import { TablaComparada } from "./TablaComparada";

const GRUPOS = [
  ["n", "Norte", 400],
  ["s", "Sur", 380],
  ["i", "Islas", 20],
] as const;
const OPCIONES = [
  ["1", "Sí"],
  ["2", "No"],
  ["3", "No sabe"],
] as const;

/** Islas tiene 20 casos: sus celdas llegan con base insuficiente (12, 6 y 2 casos). Sur trae "No sabe" suprimida. */
function cruce(): Resultado {
  const n = [12, 6, 2];
  const r = normalizarResultado({
    medida: "cruce", variables: ["P1"], cruce: "zona", corte: [{ variable: "sexo", codigo: "2" }], ponderado: false, escala: "proporcion",
    orden_filas: "cuestionario", proporciones_suman_uno: null, base: 800, avisos: [], grupos: [],
    celdas: GRUPOS.flatMap(([sc, se, base]) =>
      OPCIONES.map(([c, e], i) =>
        sc === "i"
          ? { codigo: c, etiqueta: e, segmento_codigo: sc, segmento_etiqueta: se, valor: null, n: n[i], denominador: base, estado: "base_insuficiente" }
          : sc === "s" && c === "3"
            ? { codigo: c, etiqueta: e, segmento_codigo: sc, segmento_etiqueta: se, valor: null, n: null, denominador: null, estado: "suprimida" }
            : { codigo: c, etiqueta: e, segmento_codigo: sc, segmento_etiqueta: se, valor: [0.571, 0.4, 0.029][i], n: null, denominador: base, estado: "publicable" },
      ),
    ),
  }); // prettier-ignore
  if (!r) throw new Error("vacío");
  return r;
}

/** El Total con el filtro: "No sabe" suprimida. */
function total(): Resultado {
  const r = normalizarResultado({
    medida: "frecuencia", variables: ["P1"], cruce: null, corte: [{ variable: "sexo", codigo: "2" }], ponderado: false, escala: "proporcion",
    orden_filas: "cuestionario", proporciones_suman_uno: true, base: 800, avisos: [], grupos: [],
    celdas: [
      { codigo: "1", etiqueta: "Sí", segmento_codigo: null, segmento_etiqueta: null, valor: 0.56, n: null, denominador: 800, estado: "publicable" },
      { codigo: "2", etiqueta: "No", segmento_codigo: null, segmento_etiqueta: null, valor: 0.42, n: null, denominador: 800, estado: "publicable" },
      { codigo: "3", etiqueta: "No sabe", segmento_codigo: null, segmento_etiqueta: null, valor: null, n: null, denominador: null, estado: "suprimida" },
    ],
  }); // prettier-ignore
  if (!r) throw new Error("vacío");
  return r;
}

const BLOQUE = bloqueDePrueba("barras", { cruce: "zona" });
const contexto = contextoDePrueba();

let host: HTMLDivElement;
let raiz: Root;
beforeEach(() => {
  host = document.createElement("div");
  document.body.append(host);
  raiz = createRoot(host);
});
afterEach(() => {
  act(() => raiz.unmount());
  host.remove();
});

function pintar(forma: FormaDibujada | "tabla" | "puntos") {
  const r = cruce();
  const datos = armarComparado(r, total(), BLOQUE, { insuficiente: 30 });
  const props = { bloque: BLOQUE, carga: { estado: "listo" as const, resultado: r }, contexto, resaltado: null, datos };
  act(() => {
    if (forma === "tabla") raiz.render(<TablaComparada {...props} />);
    else if (forma === "puntos") raiz.render(<PuntosPorGrupo {...props} reparto="ambos" />);
    else raiz.render(<CruceComparado {...props} forma={forma} />);
  });
}

/** Texto a la vista: sin la tabla para el lector de pantalla ni lo que solo lee él. */
function aLaVista(): string {
  const copia = host.cloneNode(true) as HTMLElement;
  copia.querySelectorAll(".tb-solo-lector").forEach((n) => n.remove());
  return copia.textContent ?? "";
}

/** Celdas de la tabla equivalente (o de la tabla comparada) vacías para el lector de pantalla. */
function celdasMudas(): number {
  return [...host.querySelectorAll("td")].filter((td) => !(td.textContent ?? "").trim()).length;
}

describe("una celda que no se publica se escribe igual en todas las formas", () => {
  it("la función: casos con base insuficiente, guion y causa si se suprime, nunca vacío para el lector", () => {
    const r = cruce();
    const islas = r.celdas.find((c) => c.segmento_codigo === "i" && c.codigo === "1");
    const sur = r.celdas.find((c) => c.segmento_codigo === "s" && c.codigo === "3");
    expect(escrituraDeCelda(islas, r, contexto.minimo, String)).toMatchObject({ visible: "12 casos", lector: "12 casos" });
    expect(escrituraDeCelda(sur, r, contexto.minimo, String)).toMatchObject({ visible: null, lector: "Sin cifra" });
    expect(escrituraDeCelda(undefined, r, contexto.minimo, String)).toMatchObject({ visible: null, lector: "Sin cifra" });
  });

  for (const forma of ["pegadas", "apiladas", "calor", "calorGirado", "tabla", "puntos"] as const) {
    it(`${forma}: "12 casos" a la vista y ninguna celda muda para el lector`, () => {
      pintar(forma);
      expect(aLaVista()).toContain("12 casos");
      expect(aLaVista()).not.toMatch(/sin cifra/);
      expect(celdasMudas()).toBe(0);
    });
  }

  it("la tabla para el lector de pantalla dice lo mismo en todas las formas", () => {
    const filas = (["pegadas", "apiladas", "calor", "calorGirado", "puntos"] as const).map((forma) => {
      pintar(forma);
      const tabla = host.querySelector(".tb-solo-lector table");
      return [...(tabla?.querySelectorAll("tbody tr") ?? [])].map((tr) => [...tr.children].map((c) => c.textContent).join("|"));
    });
    for (const f of filas) expect(f).toEqual(filas[0]);
    expect(filas[0].join("\n")).toContain("No sabe|Sin cifra|");
  });
});
