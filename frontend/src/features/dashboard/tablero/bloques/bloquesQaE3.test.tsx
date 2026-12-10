// @vitest-environment happy-dom
/**
 * Correcciones de la revisión visual independiente de E3 (scratchpad/qa-e3):
 * cifras que se presentaban mal en la vista previa. Cada test reproduce lo que
 * el QA vio y falla con el código anterior.
 */
import { act, type JSX } from "react";
import { createRoot, type Root } from "react-dom/client";
import { afterEach, beforeEach, describe, expect, it } from "vitest";
import type { BloqueProps, CargaDeBloque, ContextoDeBloque } from "../modelo/contratoVista";
import { ESPACIO_PORCENTAJE as E } from "../modelo/formato";
import { normalizarResultado } from "../modelo/normalizar";
import type { Bloque, Resultado } from "../modelo/tipos";
import { BarraFiltros } from "../vista/BarraFiltros";
import { Barras } from "./Barras";
import { unirNotas } from "./BloqueMarco";
import { Cifra } from "./Cifra";
import { Dona } from "./Dona";
import { Escala } from "./Escala";
import { FilaCifras } from "./FilaCifras";
import { bloqueDePrueba, contextoDePrueba } from "./pruebaDeBloques";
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

const categorias = { E2_sex: { "1": "Hombre", "2": "Mujer" }, M5_district: { smp: "San Martín de Porres" }, M3_edu: { "1": "Primaria o menos" } };
const ctx = (extra: Partial<ContextoDeBloque> = {}): ContextoDeBloque => ({ ...contextoDePrueba([], { M5_district: "Distrito" }), categorias, ...extra });
const pintar = (C: (p: BloqueProps) => JSX.Element, b: Bloque, r: Resultado | null, contexto = ctx()) =>
  act(() => root.render(<C bloque={b} carga={{ estado: "listo", resultado: r } as CargaDeBloque} contexto={contexto} resaltado={null} />));
const texto = () => host.textContent ?? "";
const pie = () => host.querySelector(".tb-bloque-pie")?.textContent ?? "";
const celda = (codigo: string, etiqueta: string, valor: number | null, n: number | null, estado: string, base: number | null, extra: Record<string, unknown> = {}) => ({
  codigo, etiqueta, segmento_codigo: null, segmento_etiqueta: null, valor, n, denominador: n === null ? null : base, estado, ...extra,
});
const res = (o: Record<string, unknown>): Resultado => {
  const r = normalizarResultado({ medida: "frecuencia", variables: ["E2_sex"], cruce: null, corte: [], ponderado: false, escala: "proporcion", orden_filas: "cuestionario", proporciones_suman_uno: true, base: 1283, avisos: [], celdas: [], ...o });
  if (!r) throw new Error("vacío");
  return r;
};

describe("G1: la cifra sin su propio filtro dice qué filtro sigue aplicado", () => {
  const items = [{ id: "i_s", medida: "frecuencia" as const, variables: ["E2_sex"], codigo: "2" }];
  const fila = bloqueDePrueba("fila_cifras", { medida: "conteo", variables: [], items }, { enunciados: { E2_sex: "¿Cuál es su sexo?" } });
  const conParte = (corteParte: unknown[], base: number) =>
    res({
      medida: "conteo", variables: [], escala: "conteo", base: null, corte: [{ variable: "M5_district", codigo: "smp" }, { variable: "E2_sex", codigo: "1" }],
      partes: [{ clave: "i_s", resultado: { medida: "frecuencia", variables: ["E2_sex"], cruce: null, corte: corteParte, ponderado: false, escala: "proporcion", orden_filas: "cuestionario", proporciones_suman_uno: true, base, avisos: [{ codigo: "sin_su_propio_filtro", mensaje: "x", filtro: { variable: "E2_sex", codigo: "1" }, base }], celdas: [celda("2", "Mujer", 0.5, 111, "publicable", base)] } }],
    });

  it("con otro filtro todavía aplicado, la base es de ese filtro y la nota lo dice con su categoría", () => {
    pintar(FilaCifras, fila, conParte([{ variable: "M5_district", codigo: "smp" }], 222));
    expect(texto()).toContain("Sin el filtro de Sexo; con el filtro de Distrito: San Martín de Porres (222 casos)");
    expect(texto()).not.toContain("total del estudio (222 casos)");
  });

  it("si el otro filtro no tiene nombre visible, dice que sigue activo sin nombrarlo", () => {
    pintar(FilaCifras, fila, conParte([{ variable: "M5_district", codigo: "smp" }], 222), ctx({ rotulos: {} }));
    expect(texto()).toContain("Sin el filtro de Sexo; con el otro filtro activo (222 casos)");
    expect(texto()).not.toContain("M5_district");
  });

  it("sin otro filtro en la parte, total del estudio con su base", () => {
    pintar(FilaCifras, fila, conParte([], 1283));
    expect(texto()).toContain("Sin el filtro de Sexo: total del estudio (1,283 casos)");
    expect(texto()).not.toMatch(/[?¿]:/);
  });
});

describe("G1b: la opción con más casos no se elige si alguna está sin cifra", () => {
  it("con opciones ocultas o en conteos, Sin cifra y su causa; nunca un 0 como cifra principal", () => {
    const r = res({
      base: 6,
      celdas: [celda("1", "Hombre", null, null, "suprimida", 6), celda("2", "Mujer", null, null, "suprimida", 6), celda("3", "Otros", null, 0, "base_insuficiente", 6)],
    });
    pintar(Cifra, bloqueDePrueba("cifra", { variables: ["E2_sex"] }, { titulo: "Sexo" }), r);
    expect(texto()).toContain("Opción mayor no disponible: hay opciones sin cifra.");
    expect(host.querySelector("b.tb-cifra-num")).toBeNull();
    expect(texto()).not.toContain("0 de 6");
  });
});

describe("G1b: sin filtro, una opción oculta tiene menos casos que cualquier visible", () => {
  it("la mayor visible con el mínimo o más sí es la mayor", () => {
    const r = res({ base: 1283, celdas: [celda("1", "Hombre", 0.499, 640, "publicable", 1283), celda("2", "Mujer", 0.4996, 641, "publicable", 1283), celda("3", "Otros", null, null, "suprimida", 1283)] });
    pintar(Cifra, bloqueDePrueba("cifra", { variables: ["E2_sex"] }, { titulo: "Sexo" }), r);
    // Sin opción fijada se nombra como la más frecuente del total (M8, 2026-11-24).
    expect(host.querySelector(".tb-cifra-rot")?.textContent).toBe("Respuesta más frecuente en el total: Mujer");
  });
});

describe("G3: notas al pie con rótulo corto y categoría, sin signos encadenados", () => {
  it("el filtro fijo del bloque se nombra 'Sexo: Hombre'", () => {
    const b = bloqueDePrueba("barras", { variables: ["A7"], filtro: { variable: "E2_sex", codigo: "1" } }, { enunciados: { E2_sex: "¿Cuál es su sexo?" } });
    pintar(Barras, b, res({ variables: ["A7"], corte: [{ variable: "E2_sex", codigo: "1" }], base: 642, celdas: [celda("1", "Sí", 0.5, 321, "publicable", 642), celda("2", "No", 0.5, 321, "publicable", 642)] }));
    expect(pie()).toContain("Sexo: Hombre.");
    expect(pie()).not.toContain("Filtro fijo");
    expect(pie()).not.toMatch(/\?[.:]/);
  });

  it("unir notas no deja '?.' ni dobles puntos", () => {
    expect(unirNotas(["Base: 5 casos.", "¿Cuál es su sexo?", null, "Otra nota:"])).toBe("Base: 5 casos. ¿Cuál es su sexo? Otra nota.");
  });
});

describe("G3b: toda celda Sin cifra tiene su causa al pie", () => {
  const conFiltro = res({ corte: [{ variable: "M3_edu", codigo: "1" }], base: 58, celdas: [celda("1", "Hombre", null, null, "suprimida", 58), celda("2", "Mujer", 0.56, 33, "publicable", 58), celda("3", "Otros", null, null, "suprimida", 58)] });
  it("en la Tabla", () => {
    pintar(Tabla, bloqueDePrueba("tabla", { variables: ["E2_sex"] }), conFiltro);
    expect(texto()).toContain("Sin cifra: respuestas con menos de 5 casos o que permitirían deducir una que los tiene.");
  });
  it("en la Escala, también la de un extremo de la columna de resumen", () => {
    const r = { ...conFiltro, grupos: [{ ...conFiltro.celdas[0], codigo: "fav", etiqueta: "De acuerdo", codigos: ["1", "2"] }] };
    pintar(Escala, bloqueDePrueba("escala", { variables: ["E2_sex"] }), r);
    expect(texto()).toContain("Opciones sin cifra: menos de 5 casos o permitirían deducir una que los tiene.");
  });
});

describe("G4c: una tabla ancha se recorre y lo indica", () => {
  it("el marco de la tabla es una región que se enfoca con el teclado", () => {
    pintar(Tabla, bloqueDePrueba("tabla", { variables: ["E2_sex"] }), res({ celdas: [celda("1", "Hombre", 0.5, 640, "publicable", 1283)] }));
    const marco = host.querySelector(".tb-tabla-marco");
    expect(marco?.getAttribute("role")).toBe("region");
    expect(marco?.getAttribute("tabindex")).toBe("0");
  });
});

describe("G8: el total del estudio declara su base", () => {
  const r = res({
    corte: [{ variable: "M3_edu", codigo: "1" }], base: 58,
    celdas: [celda("1", "Hombre", 0.431, 25, "publicable", 58, { valor_total: 0.499, diferencia: -0.068 }), celda("2", "Mujer", 0.569, 33, "publicable", 58, { valor_total: 0.4996, diferencia: 0.069 })],
    total: { medida: "frecuencia", variables: ["E2_sex"], cruce: null, corte: [], ponderado: false, escala: "proporcion", orden_filas: "cuestionario", proporciones_suman_uno: true, base: 1283, avisos: [], celdas: [] },
  });
  it("en la Cifra", () => {
    pintar(Cifra, bloqueDePrueba("cifra", { variables: ["E2_sex"], comparar_total: true, base_datos: null }, { titulo: "Sexo", codigo: "1" }), r);
    expect(texto()).toContain(`Total del estudio: 49.9${E}% (1,283 casos)`);
  });
  it("en la nota de la marca de las Barras", () => {
    pintar(Barras, bloqueDePrueba("barras", { variables: ["E2_sex"], comparar_total: true, base_datos: null }), r);
    expect(pie()).toContain("La marca en cada barra es el total del estudio (1,283 casos); la diferencia, en puntos.");
  });
});

describe("G9: el cero se escribe igual en todos los bloques", () => {
  it("Barras, Dona y Tabla dicen 0.0 % para la misma opción publicada en cero", async () => {
    const r = res({ celdas: [celda("1", "Hombre", 0.5, 640, "publicable", 1283), celda("2", "Mujer", 0.5, 643, "publicable", 1283), celda("3", "Otros", 0, 0, "publicable", 1283)] });
    const valores: string[] = [];
    pintar(Barras, bloqueDePrueba("barras", { variables: ["E2_sex"] }), r);
    valores.push([...host.querySelectorAll(".tb-barra-valor")][2]?.textContent ?? "");
    pintar(Dona, bloqueDePrueba("dona", { variables: ["E2_sex"] }), r);
    valores.push([...host.querySelectorAll(".tb-dona-ley b")][2]?.textContent ?? "");
    pintar(Tabla, bloqueDePrueba("tabla", { variables: ["E2_sex"] }), r);
    valores.push([...host.querySelectorAll("tbody tr")][2]?.children[2]?.textContent ?? "");
    expect(valores).toEqual([`0.0${E}%`, `0.0${E}%`, `0.0${E}%`]);
  });
});

describe("C1: los tramos de la Escala declaran su geometría", () => {
  it("la pista apilada y la lista de filas llevan contrato intrínseco", () => {
    const r = res({ celdas: [celda("1", "A", 0.3, 300, "publicable", 1000), celda("2", "B", 0.7, 700, "publicable", 1000)], base: 1000 });
    pintar(Escala, bloqueDePrueba("escala", { variables: ["E2_sex"] }), r);
    expect(host.querySelector(".tb-escala-pista.is-apilada")?.getAttribute("data-qa-geometry-contract")).toBe("intrinsic");
    expect(host.querySelector(".tb-escala")?.getAttribute("data-qa-geometry-contract")).toBe("intrinsic");
  });
});

describe("barra de filtros: una categoría con menos de 5 casos no se puede elegir", () => {
  it("se ve apagada, con su causa en title y para el lector de pantalla", () => {
    act(() =>
      root.render(
        <BarraFiltros
          filtros={[{ variable: "E2_sex", rotulo: "Sexo", forma: "segmentado", categorias: [{ codigo: "1", etiqueta: "Hombre" }, { codigo: "3", etiqueta: "Otros", elegible: false }] }]}
          activo={[]}
          cruzarDos={false}
          minimo={5}
          proteccion="estricta"
          alCambiar={() => undefined}
        />,
      ),
    );
    const otros = [...host.querySelectorAll<HTMLButtonElement>("button")].find((b) => b.textContent?.startsWith("Otros"));
    expect(otros?.disabled).toBe(true);
    expect(otros?.getAttribute("title")).toBe("Menos de 5 casos: categoría no disponible como filtro");
    expect(otros?.querySelector(".tb-solo-lector")?.textContent).toContain("Menos de 5 casos");
  });
});
