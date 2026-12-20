// @vitest-environment happy-dom
/**
 * La base de cada grupo (decisión del dueño, 2026-11-23: "Publica toda la base de cada grupo"). El motor la manda en
 * el `denominador` de cada celda con segmento y deja `n` nulo; los gráficos con grupos la dicen junto al nombre sin
 * que el bloque la pida. Sin base (paquete anterior, modo estricto que la oculta) no se muestra nada a la vista y solo
 * la tabla para el lector de pantalla dice "sin base".
 */
import { act } from "react";
import { createRoot, type Root } from "react-dom/client";
import { afterEach, beforeEach, describe, expect, it } from "vitest";
import type { BloqueProps, CargaDeBloque } from "../modelo/contratoVista";
import { normalizarResultado } from "../modelo/normalizar";
import type { Bloque, Resultado } from "../modelo/tipos";
import { casosDelGrupo, encabezadoDeGrupo, tituloDeGrupo } from "./baseDeGrupo";
import { Barras } from "./Barras";
import { Cruce } from "./Cruce";
import { Dispersion } from "./Dispersion";
import { Lineas } from "./Lineas";
import { MapaCalor } from "./MapaCalor";
import { bloqueDePrueba, contextoDePrueba } from "./pruebaDeBloques";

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

const pintar = (C: (p: BloqueProps) => JSX.Element, b: Bloque, r: Resultado) =>
  act(() => root.render(<C bloque={b} carga={{ estado: "listo", resultado: r } as CargaDeBloque} contexto={contextoDePrueba()} resaltado={null} />));
const visibles = (selector: string) => [...host.querySelectorAll(selector)].map((e) => e.textContent ?? "");

type Grupo = [codigo: string, etiqueta: string, base: number | null];
const GRUPOS: Grupo[] = [["1", "Hombre", 640], ["2", "Mujer", 641], ["3", "Otro", 2]];
const sinBases = (gs: Grupo[]): Grupo[] => gs.map(([c, e]) => [c, e, null]);

const celdas = (gs: Grupo[], opciones: [string, string][]) =>
  gs.flatMap(([sc, se, base]) => opciones.map(([c, e], i) => ({ codigo: c, etiqueta: e, segmento_codigo: sc, segmento_etiqueta: se, valor: i === 0 ? 0.4 : 0.6, n: null, denominador: base, estado: "publicable" })));
const cruceDe = (gs: Grupo[], extra: Record<string, unknown> = {}): Resultado => {
  const r = normalizarResultado({
    medida: "cruce", variables: ["A1"], cruce: "E2_sex", corte: [], ponderado: false, escala: "proporcion", orden_filas: "cruces_cuestionario",
    proporciones_suman_uno: null, base: 1283, avisos: [], celdas: celdas(gs, [["1", "Sí"], ["2", "No"]]), ...extra,
  });
  if (!r) throw new Error("vacío");
  return r;
};
const variasDe = (gs: Grupo[]): Resultado => {
  const parte = (v: string) => ({ clave: v, resultado: { medida: "cruce", variables: [v], cruce: "E2_sex", corte: [], ponderado: false, escala: "proporcion", orden_filas: "cruces_cuestionario", proporciones_suman_uno: null, base: 1283, avisos: [], celdas: celdas(gs, [["1", "Sí"]]) } });
  return cruceDe(gs, { variables: ["A1", "A7"], celdas: [], partes: [parte("A1"), parte("A7")] });
};
const bCruce = (modo: "apiladas" | "agrupadas") => bloqueDePrueba("cruce", { medida: "cruce", variables: ["A1"], cruce: "E2_sex" }, { titulo: "Cruce", modo_cruce: modo });
const bVarias = (tipo: "mapa_calor" | "lineas" | "dispersion") => bloqueDePrueba(tipo, { medida: "cruce", variables: ["A1", "A7"], cruce: "E2_sex" }, { titulo: "Por sexo", codigo: "1" });

describe("texto de la base de un grupo", () => {
  it("concuerda con el número y no inventa una base ausente", () => {
    expect(casosDelGrupo(642)).toBe("642 casos");
    expect(casosDelGrupo(1)).toBe("1 caso");
    expect(casosDelGrupo(0)).toBe("0 casos");
    expect(casosDelGrupo(null)).toBeNull();
    expect(tituloDeGrupo({ etiqueta: "Otro", base: 2 })).toBe("Otro: 2 casos");
    expect(tituloDeGrupo({ etiqueta: "Otro", base: null })).toBe("Otro");
    expect(encabezadoDeGrupo({ etiqueta: "Otro", base: null })).toBe("Otro (sin base)");
    expect(casosDelGrupo(9, 597)).toBe("de 9 a 597 casos");
    expect(casosDelGrupo(9, 9)).toBe("9 casos");
    expect(tituloDeGrupo({ etiqueta: "Otro", base: 9, baseHasta: 597 })).toBe("Otro: de 9 a 597 casos");
    expect(encabezadoDeGrupo({ etiqueta: "Otro", base: 1, baseHasta: 2 })).toBe("Otro (de 1 a 2 casos)");
  });
});

describe("Cruce", () => {
  it("la leyenda de barras agrupadas dice la base de cada grupo sin ley_con_base", () => {
    pintar(Cruce, bCruce("agrupadas"), cruceDe(GRUPOS));
    expect(visibles(".tb-escala-ley-base")).toEqual(["640 casos", "641 casos", "2 casos"]);
    expect(host.querySelector(".tb-escala-ley li")?.getAttribute("title")).toBe("Hombre: 640 casos");
  });

  it("las barras apiladas dicen la base junto al nombre del grupo", () => {
    pintar(Cruce, bCruce("apiladas"), cruceDe(GRUPOS));
    expect(visibles(".tb-cruce-rot small")).toEqual(["640 casos", "641 casos", "2 casos"]);
  });

  it("una pregunta de opción múltiple (no suma 100 % por grupo) va en barras agrupadas aunque el bloque pida apiladas", () => {
    pintar(Cruce, bCruce("apiladas"), cruceDe(GRUPOS, { proporciones_suman_uno: false }));
    expect(host.querySelector(".tb-cruce-rot")).toBeNull();
    expect(visibles(".tb-escala-ley-base")).toEqual(["640 casos", "641 casos", "2 casos"]);
  });

  it("la tabla accesible dice la base de cada grupo", () => {
    pintar(Cruce, bCruce("agrupadas"), cruceDe(GRUPOS));
    const t = host.querySelector(".tb-solo-lector table")?.textContent ?? "";
    expect(t).toContain("Otro (2 casos)");
  });

  it("sin base no se muestra nada a la vista, pero la tabla accesible lo dice", () => {
    for (const modo of ["agrupadas", "apiladas"] as const) {
      pintar(Cruce, bCruce(modo), cruceDe(sinBases(GRUPOS)));
      expect(host.querySelectorAll(".tb-escala-ley-base, .tb-cruce-rot small")).toHaveLength(0);
      expect([...host.querySelectorAll(".tb-escala-ley, .tb-cruce")].some((e) => /casos?\b|sin base/.test(e.textContent ?? ""))).toBe(false);
      expect(host.querySelector(".tb-solo-lector table")?.textContent).toContain("Otro (sin base)");
    }
  });
});

describe("Mapa de calor", () => {
  it("el encabezado de cada columna lleva la base de su grupo", () => {
    pintar(MapaCalor, bVarias("mapa_calor"), variasDe(GRUPOS));
    expect(visibles(".tb-calor-col .tb-calor-base")).toEqual(["640 casos", "641 casos", "2 casos"]);
    expect(host.querySelectorAll(".tb-calor-col")[2].getAttribute("title")).toBe("Otro: 2 casos");
    expect(host.querySelector(".tb-solo-lector table")?.textContent).toContain("Otro (2 casos)");
  });

  it("si dos preguntas traen bases distintas para el mismo grupo se dice el rango y cada celda su base exacta", () => {
    const r = variasDe(GRUPOS);
    const partes = r.partes.map((p, i) => (i === 1 ? { ...p, resultado: { ...p.resultado, celdas: p.resultado.celdas.map((c) => ({ ...c, denominador: 1 })) } } : p));
    pintar(MapaCalor, bVarias("mapa_calor"), { ...r, partes });
    expect(visibles(".tb-calor-col .tb-calor-base")).toEqual(["de 1 a 640 casos", "de 1 a 641 casos", "de 1 a 2 casos"]);
    const tabla = host.querySelector(".tb-solo-lector table")?.textContent ?? "";
    expect(tabla).toContain("Otro (de 1 a 2 casos)");
    expect(tabla).not.toContain("sin base");
    expect(tabla).toContain("1 caso");
    const celdasConTitulo = [...host.querySelectorAll(".tb-calor-celda")].map((e) => e.getAttribute("title") ?? "");
    expect(celdasConTitulo.some((t) => t.includes("2 casos"))).toBe(true);
    expect(celdasConTitulo.some((t) => t.includes(", 1 caso"))).toBe(true);
  });

  it("sin base no se muestra nada a la vista", () => {
    pintar(MapaCalor, bVarias("mapa_calor"), variasDe(sinBases(GRUPOS)));
    expect(host.querySelectorAll(".tb-calor-base")).toHaveLength(0);
    expect(host.querySelector(".tb-calor")?.textContent).not.toMatch(/casos?\b|sin base/);
  });
});

describe("Líneas", () => {
  it("cada categoría del eje lleva su base debajo del nombre", () => {
    pintar(Lineas, bVarias("lineas"), variasDe(GRUPOS));
    expect(visibles(".tb-lineas-x > span > b")).toEqual(["Hombre", "Mujer", "Otro"]);
    expect(visibles(".tb-lineas-x > span > small")).toEqual(["640 casos", "641 casos", "2 casos"]);
  });

  it("con bases distintas entre preguntas el eje dice el rango", () => {
    const r = variasDe(GRUPOS);
    const partes = r.partes.map((p, i) => (i === 1 ? { ...p, resultado: { ...p.resultado, celdas: p.resultado.celdas.map((c) => ({ ...c, denominador: 1 })) } } : p));
    pintar(Lineas, bVarias("lineas"), { ...r, partes });
    expect(visibles(".tb-lineas-x > span > small")).toEqual(["de 1 a 640 casos", "de 1 a 641 casos", "de 1 a 2 casos"]);
  });

  it("sin base el eje solo lleva los nombres", () => {
    pintar(Lineas, bVarias("lineas"), variasDe(sinBases(GRUPOS)));
    expect(host.querySelectorAll(".tb-lineas-x > span > small")).toHaveLength(0);
  });
});

describe("Dispersión", () => {
  it("cada punto dice la base de su grupo en su detalle y en la tabla accesible; la etiqueta visible lleva solo el nombre", () => {
    pintar(Dispersion, bVarias("dispersion"), variasDe(GRUPOS));
    expect(host.querySelectorAll(".tb-dispersion-punto")[2].getAttribute("title")).toContain("Otro, 2 casos");
    expect(visibles(".tb-dispersion-punto small")).toEqual(["Hombre", "Mujer", "Otro"]);
    expect(host.querySelector(".tb-dispersion")?.getAttribute("aria-label")).toContain("Otro (2 casos)");
  });

  it("sin base el punto solo lleva su nombre, en el detalle y en la tabla", () => {
    pintar(Dispersion, bVarias("dispersion"), variasDe(sinBases(GRUPOS)));
    expect(host.querySelectorAll(".tb-dispersion-punto")[2].getAttribute("title")).not.toMatch(/casos?\b/);
    expect(host.querySelector(".tb-dispersion")?.getAttribute("aria-label")).toContain("Otro (sin base)");
  });
});

describe("Barras de un promedio por grupo", () => {
  const promedio = (gs: Grupo[]): Resultado => {
    const r = normalizarResultado({
      medida: "promedio", variables: ["N1"], cruce: "E2_sex", corte: [], ponderado: false, escala: "media", orden_filas: "cruces_cuestionario", proporciones_suman_uno: null, base: 1283, avisos: [],
      celdas: gs.map(([sc, se, base], i) => ({ codigo: sc, etiqueta: se, segmento_codigo: sc, segmento_etiqueta: se, valor: 3 + i, n: null, denominador: base, estado: "publicable" })),
    });
    if (!r) throw new Error("vacío");
    return r;
  };
  const b = bloqueDePrueba("barras", { medida: "promedio", variables: ["N1"], cruce: "E2_sex" }, { titulo: "Promedio por sexo" });

  it("cada barra dice la base de su grupo; sin base, no", () => {
    pintar(Barras, b, promedio(GRUPOS));
    expect(visibles(".tb-barra-base")).toEqual(["640 casos", "641 casos", "2 casos"]);
    pintar(Barras, b, promedio(sinBases(GRUPOS)));
    expect(host.querySelectorAll(".tb-barra-base")).toHaveLength(0);
  });

  it("una barra sin segmento no repite la base de la pregunta", () => {
    const r = normalizarResultado({
      medida: "frecuencia", variables: ["P1"], cruce: null, corte: [], ponderado: false, escala: "proporcion", orden_filas: "cuestionario", proporciones_suman_uno: true, base: 1283, avisos: [],
      celdas: [{ codigo: "1", etiqueta: "Sí", segmento_codigo: null, segmento_etiqueta: null, valor: 0.5, n: null, denominador: 1283, estado: "publicable" }],
    });
    if (!r) throw new Error("vacío");
    pintar(Barras, bloqueDePrueba("barras", {}, { titulo: "Sí" }), r);
    expect(host.querySelectorAll(".tb-barra-base")).toHaveLength(0);
  });
});
