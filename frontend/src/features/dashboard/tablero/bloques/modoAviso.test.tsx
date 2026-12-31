// @vitest-environment happy-dom
/**
 * Modo de cifras por defecto (contrato del motor, sección 11; decisión del
 * dueño del 2026-11-21): nada se oculta, una base de menos de 30 casos lleva el
 * aviso de base pequeña con su base, una base 0 dice que no hay casos y los
 * casos de cada opción solo se muestran si R los manda (`mostrar_casos`). Lo
 * construido para el modo estricto sigue probado en los demás archivos.
 */
import { act } from "react";
import { createRoot, type Root } from "react-dom/client";
import { afterEach, beforeEach, describe, expect, it } from "vitest";
import type { BloqueProps, CargaDeBloque } from "../modelo/contratoVista";
import { ESPACIO_PORCENTAJE as E } from "../modelo/formato";
import { normalizarResultado } from "../modelo/normalizar";
import type { Bloque, Resultado } from "../modelo/tipos";
import { BarraFiltros, filtrosElegibles, type FiltroDeLaBarra } from "../vista/BarraFiltros";
import { etiquetasOfrecidas } from "../editor/inspector/Formato";
import { Barras } from "./Barras";
import { celdaPorCodigo } from "./Cifra";
import { Cruce } from "./Cruce";
import { Escala } from "./Escala";
import { MapaCalor } from "./MapaCalor";
import { bloqueDePrueba, contextoDePrueba, resultadoDePrueba } from "./pruebaDeBloques";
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

const pintar = (C: (p: BloqueProps) => JSX.Element, b: Bloque, r: Resultado | null) =>
  act(() => root.render(<C bloque={b} carga={{ estado: "listo", resultado: r } as CargaDeBloque} contexto={contextoDePrueba()} resaltado={null} />));
const texto = () => host.textContent ?? "";
const pie = () => host.querySelector(".tb-bloque-pie")?.textContent ?? "";

/** Frecuencia de modo aviso: todo publicable, sin casos por opción, con su aviso de base pequeña. */
const conAviso = (base: number, celdas: [string, string, number][], avisos: unknown[] = []) => {
  const r = normalizarResultado({
    medida: "frecuencia", variables: ["P1"], cruce: null, corte: [{ variable: "M5_district", codigo: "ate" }], ponderado: false, escala: "proporcion",
    orden_filas: "cuestionario", proporciones_suman_uno: true, base, avisos,
    celdas: celdas.map(([codigo, etiqueta, valor]) => ({ codigo, etiqueta, segmento_codigo: null, segmento_etiqueta: null, valor, n: null, denominador: null, estado: "publicable" })),
  });
  if (!r) throw new Error("vacío");
  return r;
};
const pequena = conAviso(22, [["1", "Sí", 0.6364], ["2", "No", 0.3636]], [{ codigo: "base_pequena", mensaje: "...", base: 22, umbral: 30 }]);

describe("avisos de la sección 11", () => {
  it("base pequeña: porcentajes dibujados y el aviso al pie con su umbral, sin repetir la base", () => {
    pintar(Barras, bloqueDePrueba("barras", {}, { titulo: "Confía" }), pequena);
    expect(host.querySelectorAll(".tb-barra")).toHaveLength(2);
    expect(texto()).toContain(`63.6${E}%`);
    // La base se dice una sola vez; el aviso da el umbral (contrato E3, 14.5).
    expect(pie()).toContain("Base reducida: 22 casos.");
    expect(pie()).not.toContain("Base: 22 casos");
    expect(pie()).not.toContain("leer con cuidado");
    expect(texto()).not.toContain("se muestran conteos");
  });

  it("base pequeña por parte en un bloque de varias preguntas", () => {
    const parte = (clave: string, base: number) => ({ clave, resultado: { ...JSON.parse(JSON.stringify({ medida: "frecuencia", variables: [clave], cruce: null, corte: [], ponderado: false, escala: "proporcion", orden_filas: "cuestionario", proporciones_suman_uno: true, base, celdas: [{ codigo: "1", etiqueta: "Sí", segmento_codigo: null, segmento_etiqueta: null, valor: 0.5, n: null, denominador: null, estado: "publicable" }] })), avisos: base < 30 ? [{ codigo: "base_pequena", mensaje: "...", base, umbral: 30 }] : [] } });
    const r = normalizarResultado({ medida: "frecuencia", variables: ["A1", "A2"], cruce: null, corte: [], ponderado: false, escala: "proporcion", orden_filas: "consulta", proporciones_suman_uno: null, base: null, avisos: [], celdas: [], partes: [parte("A1", 14), parte("A2", 300)] });
    pintar(Escala, bloqueDePrueba("escala", { variables: ["A1", "A2"] }, { titulo: "Acuerdo" }), r);
    expect(pie()).toContain("Base reducida (menos de 30 casos): leer con cautela.");
  });

  it("sin casos: el cuerpo dice la causa y el pie el aviso, sin una base en cero", () => {
    const r = conAviso(0, [], [{ codigo: "sin_casos", mensaje: "..." }]);
    pintar(Barras, bloqueDePrueba("barras", {}, { titulo: "Confía" }), r);
    expect(texto()).toContain("Ningún caso cumple el filtro elegido.");
    expect(pie()).toContain("Sin casos con este filtro.");
    expect(pie()).not.toContain("Base: 0");
  });
});

describe("casos por opción solo si R los manda", () => {
  it("etiquetas de casos sin n caen al porcentaje; el ranking no descarta filas sin n", () => {
    pintar(Barras, bloqueDePrueba("barras", {}, { titulo: "Confía", formato: { etiquetas: "ambos" } }), pequena);
    expect(texto()).toContain(`63.6${E}%`);
    expect(texto()).not.toContain("casos (");
    pintar(Barras, bloqueDePrueba("ranking", {}, { titulo: "Confía" }), pequena);
    expect(host.querySelectorAll(".tb-barra")).toHaveLength(2);
  });

  it("la tabla no tiene columna de casos si ninguna celda los trae", () => {
    pintar(Tabla, bloqueDePrueba("tabla", {}, { titulo: "Confía" }), pequena);
    expect([...host.querySelectorAll(".tb-tabla thead th")].map((t) => t.textContent)).toEqual(["Opción", "Porcentaje"]);
    // Sin esa columna la base va solo en el pie, sin una fila que la repita.
    expect(host.querySelector(".tb-tabla tfoot")).toBeNull();
    expect(host.querySelector(".tb-bloque-base")?.textContent).toContain("22 casos");
    // Con casos (mostrar_casos o modo estricto), la columna vuelve.
    pintar(Tabla, bloqueDePrueba("tabla", {}, { titulo: "Confía" }), resultadoDePrueba("frecuencia", 100, [["1", "Sí", 0.6, 60, "publicable"], ["2", "No", 0.4, 40, "publicable"]]));
    expect([...host.querySelectorAll(".tb-tabla thead th")].map((t) => t.textContent)).toEqual(["Opción", "Casos", "Porcentaje"]);
  });

  it("la opción con más casos se elige por su porcentaje cuando no viajan los casos", () => {
    expect(celdaPorCodigo(conAviso(200, [["1", "Sí", 0.3], ["2", "No", 0.7]]), null)?.codigo).toBe("2");
  });

  it("el inspector ofrece Casos y Casos y porcentaje solo con mostrar_casos", () => {
    expect(etiquetasOfrecidas(false, "ambos")).toEqual({ opciones: [["porcentaje", "Porcentaje"], ["ninguna", "Sin etiqueta"]], valor: "porcentaje" });
    expect(etiquetasOfrecidas(true, "ambos").opciones.map(([v]) => v)).toEqual(["porcentaje", "ambos", "casos", "ninguna"]);
  });
});

describe("barra de filtros en modo aviso", () => {
  const sexo: FiltroDeLaBarra = { variable: "E2_sex", rotulo: "Sexo", forma: "segmentado", categorias: [{ codigo: "1", etiqueta: "Hombre" }, { codigo: "3", etiqueta: "Otros", elegible: false }] };

  it("una categoría con pocos casos se puede elegir; en modo estricto, no", () => {
    expect(filtrosElegibles([sexo], "aviso")[0].categorias.every((c) => c.elegible !== false)).toBe(true);
    expect(filtrosElegibles([sexo], "estricta")[0]).toBe(sexo);
    let elegido: unknown = null;
    act(() => root.render(<BarraFiltros filtros={[sexo]} activo={[]} cruzarDos={false} alCambiar={(f) => (elegido = f)} />));
    const otros = [...host.querySelectorAll<HTMLButtonElement>("button")].find((b) => b.textContent?.startsWith("Otros"));
    expect(otros?.disabled).toBe(false);
    expect(otros?.className ?? "").not.toContain("no-elegible");
    act(() => otros?.click());
    expect(elegido).toEqual([{ variable: "E2_sex", codigo: "3" }]);
  });
});

describe("categorías sin casos con el filtro (Sexo = Otro, 2 casos)", () => {
  // Salida real del motor en modo aviso: el segmento sin ningún caso llega publicable y sin valor.
  // Cada celda trae la base de su grupo en `denominador` (casos sin ponderar) y `n` nulo.
  const celda = (codigo: string, etiqueta: string, seg: string, segEt: string, valor: number | null) => ({
    codigo, etiqueta, segmento_codigo: seg, segmento_etiqueta: segEt, valor, n: null, denominador: seg === "ate" ? 2 : 0, estado: "publicable",
  });
  const aviso = [{ codigo: "base_pequena", mensaje: "...", base: 2, umbral: 30 }];
  const cruce = normalizarResultado({
    medida: "cruce", variables: ["D1"], cruce: "M5_district", corte: [{ variable: "E2_sex", codigo: "3" }], ponderado: false, escala: "proporcion",
    orden_filas: "cruces_cuestionario", proporciones_suman_uno: null, base: 2, avisos: aviso,
    celdas: [celda("1", "Sí", "ate", "Ate", 1), celda("2", "No", "ate", "Ate", 0), celda("1", "Sí", "smp", "San Martín de Porres", null), celda("2", "No", "smp", "San Martín de Porres", null)],
  });

  it("el cruce dice Sin casos en el segmento vacío, nunca Sin cifra", () => {
    if (!cruce) throw new Error("vacío");
    pintar(Cruce, bloqueDePrueba("cruce", { medida: "cruce", variables: ["D1"], cruce: "M5_district" }, { titulo: "Cruce" }), cruce);
    const filas = [...host.querySelectorAll(".tb-cruce-fila")];
    expect(filas[1].querySelector(".tb-escala-pista.is-vacia")?.textContent).toBe("Sin casos");
    expect(texto()).not.toContain("Sin cifra");
    expect(pie()).toContain("Base reducida: 2 casos.");
  });

  it("el mapa de calor deja la celda en blanco y lo explica sin hablar de cifras ocultas", () => {
    const parte = (v: string, valor: number | null) => ({
      clave: v,
      resultado: {
        medida: "cruce", variables: [v], cruce: "M5_district", corte: [{ variable: "E2_sex", codigo: "3" }], ponderado: false, escala: "proporcion",
        orden_filas: "cruces_cuestionario", proporciones_suman_uno: null, base: 2, avisos: aviso,
        celdas: [celda("1", "Sí", "ate", "Ate", 0.5), celda("1", "Sí", "smp", "San Martín de Porres", valor)],
      },
    });
    const r = normalizarResultado({ medida: "cruce", variables: ["A1", "A7"], cruce: "M5_district", corte: [{ variable: "E2_sex", codigo: "3" }], ponderado: false, escala: "proporcion", orden_filas: "consulta", proporciones_suman_uno: null, base: null, avisos: [], celdas: [], partes: [parte("A1", null), parte("A7", null)] });
    if (!r) throw new Error("vacío");
    pintar(MapaCalor, bloqueDePrueba("mapa_calor", { medida: "cruce", variables: ["A1", "A7"], cruce: "M5_district" }, { titulo: "Calor", codigo: "1" }), r);
    expect(texto()).toContain("Celdas en blanco: sin casos con este filtro.");
    expect(texto()).not.toContain("permitiría deducir");
    expect(texto()).not.toContain("Sin cifra");
  });

  it("sin ningún caso, el bloque se titula Sin casos", () => {
    pintar(Barras, bloqueDePrueba("barras", {}, { titulo: "Confía" }), conAviso(0, [], [{ codigo: "sin_casos", mensaje: "..." }]));
    expect(host.querySelector(".tb-estado-titulo")?.textContent).toBe("Sin casos");
    expect(texto()).not.toContain("Sin cifra");
  });
});
