// @vitest-environment happy-dom
/**
 * Un gráfico comparado en su lugar de la escena (tanda 1 del diseño de comparar gráficos): toma la forma de la regla
 * (`formaComparada.ts`) con sus grupos, sus filas y su lugar; se dibuja con su Total si la forma ya se construyó, y si
 * no queda sin comparar, con el gráfico de siempre y el motivo en su nota. Nada se parte hasta tener el Total.
 */
import { act } from "react";
import { createRoot, type Root } from "react-dom/client";
import { afterEach, beforeEach, describe, expect, it } from "vitest";
import { bloqueComparado } from "../modelo/consultaComparada";
import { normalizarResultado } from "../modelo/normalizar";
import type { Bloque, Resultado, TipoBloque } from "../modelo/tipos";
import { bloqueDePrueba, contextoDePrueba } from "../bloques/pruebaDeBloques";
import { BloqueDeEscena, formaQueCabe } from "./BloqueDeEscena";
import type { EntradaResuelta } from "./entradas";
import type { CargaDeEscena } from "./fuente";
import { formaDeLaEscena } from "./formaComparada";
import type { LugarDeBloque } from "./reparto";

type Grupo = [codigo: string, etiqueta: string, base: number];
const OPCIONES: [string, string][] = [["1", "Inseguridad"], ["2", "Limpieza pública"], ["3", "Transporte"], ["4", "Falta de áreas verdes"], ["5", "Otro"]];

function cruceDe(grupos: Grupo[], opciones = OPCIONES): Resultado {
  const r = normalizarResultado({
    medida: "cruce", variables: ["P1"], cruce: "g", corte: [], ponderado: false, escala: "proporcion", orden_filas: "cruces_cuestionario", proporciones_suman_uno: null,
    base: grupos.reduce((a, g) => a + g[2], 0), avisos: [],
    celdas: grupos.flatMap(([sc, se, base]) => opciones.map(([c, e], i) => ({ codigo: c, etiqueta: e, segmento_codigo: sc, segmento_etiqueta: se, valor: 0.1 + i / 20, n: null, denominador: base, estado: "publicable" }))),
  }); // prettier-ignore
  if (!r) throw new Error("vacío");
  return r;
}
function totalDe(opciones = OPCIONES): Resultado {
  const r = normalizarResultado({
    medida: "frecuencia", variables: ["P1"], cruce: null, corte: [], ponderado: false, escala: "proporcion", orden_filas: "cuestionario", proporciones_suman_uno: true, base: 1283, avisos: [],
    celdas: opciones.map(([c, e], i) => ({ codigo: c, etiqueta: e, segmento_codigo: null, segmento_etiqueta: null, valor: 0.3 - i / 20, n: null, denominador: 1283, estado: "publicable" })),
  }); // prettier-ignore
  if (!r) throw new Error("vacío");
  return r;
}

const SEXO: Grupo[] = [["1", "Mujer", 655], ["2", "Hombre", 628]];
const ZONA: Grupo[] = [["1", "Norte", 444], ["2", "Centro", 357], ["3", "Costa", 248], ["4", "Sur", 234]];
const OCUPACION: Grupo[] = Array.from({ length: 8 }, (_x, i) => [String(i + 1), `Ocupación con un nombre muy largo número ${i + 1}`, 100 + i]);

function entradaDe(tipo: TipoBloque, medida: "frecuencia" | "multiple" = "frecuencia"): EntradaResuelta {
  const original: Bloque = bloqueDePrueba(tipo, { medida });
  return {
    clave: "u~b1",
    entrada: { bloque: "b1", lado: null, filtro: [], forma: null, item: null, tramo: null },
    pagina: null,
    original,
    vista: bloqueComparado(original, "g"),
    filtro: [],
    carga: { grupo: "c", bloque: "b1" },
    comparado: true,
    sinComparar: null,
    tramo: null,
    total: { grupo: "s", bloque: "b1" },
    vistaSinComparar: original,
  };
}

const LUGAR: LugarDeBloque = { clave: "u~b1", x: 72, y: 196, w: 1136, h: 464, zoom: 1, zoomMin: 1, principal: true };
const listo = (r: Resultado): CargaDeEscena => ({ estado: "listo", resultado: r });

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

const pintar = (entrada: EntradaResuelta, carga: CargaDeEscena, cargaTotal: CargaDeEscena | null, lugar = LUGAR) =>
  act(() =>
    root.render(
      <BloqueDeEscena entrada={entrada} lugar={lugar} carga={carga} cargaTotal={cargaTotal} contexto={contextoDePrueba()} rotulo={null} nota={null} avisoSinBloque={{ titulo: "Sin bloque", detalle: "" }} />,
    ),
  );
const slot = () => host.querySelector<HTMLElement>(".tb-esc-bloque");

describe("gráfico comparado en la escena", () => {
  it("barras por dos grupos: barras pegadas con el Total", () => {
    pintar(entradaDe("barras"), listo(cruceDe(SEXO)), listo(totalDe()));
    expect(slot()?.dataset.formaComparada).toBe("agrupadas");
    expect(host.querySelector(".tb-comparado-ley-total")?.textContent).toContain("Total del estudio");
    expect(host.querySelector(".tb-esc-nota")).toBeNull();
  });

  it("escala por cuatro grupos: barras apiladas con la fila del Total", () => {
    pintar(entradaDe("escala"), listo(cruceDe(ZONA)), listo(totalDe()));
    expect(slot()?.dataset.formaComparada).toBe("apiladas");
    expect(host.querySelector(".tb-comparado-apiladas > .tb-cruce-fila.is-total")).not.toBeNull();
  });

  it("dona por cuatro grupos: barras apiladas (cuatro anillos ya no se comparan)", () => {
    pintar(entradaDe("dona"), listo(cruceDe(ZONA, OPCIONES.slice(0, 3))), listo(totalDe(OPCIONES.slice(0, 3))));
    expect(slot()?.dataset.formaComparada).toBe("apiladas");
  });

  it("barras por ocho grupos de nombre largo: mapa de calor girado, con su pie", () => {
    pintar(entradaDe("barras"), listo(cruceDe(OCUPACION)), listo(totalDe()));
    expect(slot()?.dataset.formaComparada).toBe("calor-girado");
    expect(host.querySelector(".tb-comparado-notas")?.textContent).toContain("Porcentaje de cada grupo.");
  });

  it("barras por cuatro grupos: van en puntos, que llegan en la tanda 3; quedan sin comparar con el motivo", () => {
    pintar(entradaDe("barras"), listo(cruceDe(ZONA)), listo(totalDe()));
    expect(slot()?.dataset.formaComparada).toBeUndefined();
    expect(host.querySelector(".tb-lam-bloque")?.getAttribute("data-tipo")).toBe("barras");
    expect(host.querySelector(".tb-esc-nota")?.textContent).toBe("Aún no se compara en puntos.");
    // Se ve el gráfico de siempre, con las cifras del Total.
    expect(host.querySelectorAll(".tb-barra")).toHaveLength(5);
  });

  it("dona por dos grupos: van en donas (tanda 2); queda la dona de siempre con el motivo", () => {
    pintar(entradaDe("dona"), listo(cruceDe(SEXO, OPCIONES.slice(0, 3))), listo(totalDe(OPCIONES.slice(0, 3))));
    expect(host.querySelector(".tb-lam-bloque")?.getAttribute("data-tipo")).toBe("dona");
    expect(host.querySelector(".tb-esc-nota")?.textContent).toBe("Aún no se compara en donas.");
  });

  it("nada se parte hasta tener el Total; si el Total no llega, se dibuja sin él", () => {
    pintar(entradaDe("barras"), listo(cruceDe(SEXO)), { estado: "cargando" });
    expect(slot()?.dataset.formaComparada).not.toBe("calor");
    expect(host.querySelector(".tb-comparado-ley")).toBeNull();
    expect(formaQueCabe(entradaDe("barras"), listo(cruceDe(SEXO)), LUGAR, { estado: "cargando" })).toBeNull();
    pintar(entradaDe("barras"), listo(cruceDe(SEXO)), { estado: "error", mensaje: "x" });
    expect(slot()?.dataset.formaComparada).toBe("agrupadas");
    expect(host.querySelector(".tb-comparado-ley-total")).toBeNull();
  });

  it("dos gráficos de la misma familia en la escena: el que admite menos pone la forma de los dos", () => {
    const mitad: LugarDeBloque = { ...LUGAR, w: 548 };
    const a = formaQueCabe(entradaDe("barras"), listo(cruceDe(SEXO.concat([["3", "Otro", 300]]), OPCIONES.slice(0, 3))), mitad, listo(totalDe(OPCIONES.slice(0, 3))));
    const nueve = Array.from({ length: 9 }, (_x, i): [string, string] => [String(i + 1), `Opción ${i + 1}`]);
    const b = formaQueCabe(entradaDe("barras"), listo(cruceDe(SEXO.concat([["3", "Otro", 300]]), nueve)), mitad, listo(totalDe(nueve)));
    expect([a?.forma, b?.forma]).toEqual(["pegadas", "calor"]);
    const comun = formaDeLaEscena([a, b].flatMap((f) => (f ? [f] : [])));
    act(() =>
      root.render(
        <BloqueDeEscena entrada={entradaDe("barras")} lugar={mitad} carga={listo(cruceDe(SEXO.concat([["3", "Otro", 300]]), OPCIONES.slice(0, 3)))} cargaTotal={listo(totalDe(OPCIONES.slice(0, 3)))} formaComun={comun} contexto={contextoDePrueba()} rotulo={null} nota={null} avisoSinBloque={{ titulo: "", detalle: "" }} />,
      ),
    );
    expect(slot()?.dataset.formaComparada).toBe("calor");
  });
});
