// @vitest-environment happy-dom
/**
 * Un gráfico comparado pedido por partes en su lugar de la escena (tanda 6 del diseño de comparar gráficos): la media
 * de cada grupo en cifras, un cruce en paneles con el Total primero, la sustitución dicha en el gráfico y la causa de
 * uno que no se pudo pedir. Nada se parte hasta tener todas las partes y el Total.
 */
import { act } from "react";
import { createRoot, type Root } from "react-dom/client";
import { afterEach, beforeEach, describe, expect, it } from "vitest";
import { cargaJunta, type PedidoPorPartes } from "../bloques/comparado/porPartes";
import { bloqueDePrueba, contextoDePrueba } from "../bloques/pruebaDeBloques";
import type { Bloque, Celda, Resultado } from "../modelo/tipos";
import { BloqueDeEscena } from "./BloqueDeEscena";
import type { EntradaResuelta } from "./entradas";
import type { CargaDeEscena } from "./fuente";
import type { LugarDeBloque } from "./reparto";

const celda = (codigo: string | null, valor: number, seg: string | null = null): Celda => ({ codigo, etiqueta: codigo ?? "Promedio", segmento_codigo: seg, segmento_etiqueta: seg ? `S${seg}` : null, valor, n: 40, denominador: 100, estado: "publicable", estado_crudo: null, valor_total: null, diferencia: null });
const res = (base: number, extra: Partial<Resultado>): Resultado => ({ medida: "frecuencia", variables: ["P1"], cruce: null, corte: [], ponderado: false, escala: "proporcion", orden_filas: "cuestionario", proporciones_suman_uno: null, base, avisos: [], celdas: [], partes: [], grupos: [], total: null, codigos: [], ...extra });
const pedido = (via: PedidoPorPartes["via"]): PedidoPorPartes => ({ via, comparar: "SEXO", partes: [{ clave: "1", etiqueta: "Mujer", lugar: { grupo: "c", bloque: "b1@1" } }, { clave: "2", etiqueta: "Hombre", lugar: { grupo: "c", bloque: "b1@2" } }], sinCasos: [], fuera: 0, conCasos: 2 });

function entrada(original: Bloque, extra: Partial<EntradaResuelta>): EntradaResuelta {
  return { clave: "u~b1", entrada: { bloque: "b1", lado: null, filtro: [], forma: null, item: null, tramo: null }, pagina: null, original, vista: original, filtro: [], carga: { grupo: "~por-partes", bloque: "u~b1" }, comparado: true, sinComparar: null, tramo: null, total: { grupo: "s", bloque: "b1" }, vistaSinComparar: original, ...extra };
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

const pintar = (x: EntradaResuelta, carga: CargaDeEscena, cargaTotal: CargaDeEscena | null, contexto = contextoDePrueba()) =>
  act(() => root.render(<BloqueDeEscena entrada={x} lugar={LUGAR} carga={carga} cargaTotal={cargaTotal} contexto={contexto} rotulo={null} nota={null} avisoSinBloque={{ titulo: "Sin bloque", detalle: "" }} />));
const slot = () => host.querySelector<HTMLElement>(".tb-esc-bloque");
const texto = (x: Element | null | undefined) => (x?.textContent ?? "").replace(/[  ]/g, " ");

describe("comparado por partes en la escena", () => {
  it("media numérica por dos grupos: cifras, con la base que publica cada grupo y la del Total en el pie", () => {
    const original = bloqueDePrueba("cifra", { medida: "media" }, {});
    const media = (v: number, base: number) => res(base, { medida: "media", escala: "media", celdas: [celda(null, v)] });
    const junta = cargaJunta([{ clave: "1", carga: listo(media(41.2, 655)) }, { clave: "2", carga: listo(media(38.9, 628)) }], 1283);
    pintar(entrada(original, { porPartes: pedido("grupos") }), junta, listo(media(40.1, 1283)));
    expect(slot()?.dataset.formaComparada).toBe("por-partes-cifras");
    expect(texto(host.querySelector(".tb-cifras-grupo-total-num"))).toContain("40.1");
    expect([...host.querySelectorAll(".tb-cifras-grupo-num")].map(texto)).toEqual(["41.2", "38.9"]);
    expect([...host.querySelectorAll(".tb-cifras-grupo-casos")].map(texto)).toEqual(["655 casos", "628 casos"]);
  });

  it("un cruce por dos grupos: paneles, el Total primero, cada uno con su nombre y sus casos", () => {
    const original = bloqueDePrueba("cruce", { medida: "cruce", cruce: "EDU" }, {});
    const cruce = (base: number) => res(base, { medida: "cruce", cruce: "EDU", celdas: [celda("1", 0.4, "a"), celda("2", 0.6, "a"), celda("1", 0.3, "b"), celda("2", 0.7, "b")] });
    const junta = cargaJunta([{ clave: "1", carga: listo(cruce(655)) }, { clave: "2", carga: listo(cruce(628)) }], 1283);
    pintar(entrada(original, { porPartes: pedido("grupos") }), junta, listo(cruce(1283)));
    expect(slot()?.dataset.formaComparada).toBe("por-partes-paneles");
    const paneles = [...host.querySelectorAll(".tb-paneles-panel")];
    expect(paneles.map((p) => texto(p.querySelector(".tb-paneles-nombre")))).toEqual(["Total del estudio", "Mujer", "Hombre"]);
    expect(paneles.map((p) => texto(p.querySelector(".tb-paneles-casos")))).toEqual(["1,283 casos", "655 casos", "628 casos"]);
    expect(paneles[0].classList.contains("is-total")).toBe(true);
  });

  it("mientras falte el Total o una parte, el gráfico espera sin partirse", () => {
    const original = bloqueDePrueba("cruce", { medida: "cruce", cruce: "EDU" }, {});
    pintar(entrada(original, { porPartes: pedido("grupos") }), { estado: "cargando" }, listo(res(1283, { medida: "cruce", cruce: "EDU" })));
    expect(host.querySelector(".tb-paneles")).toBeNull();
  });

  it("la sustitución se dice en el gráfico; la causa de uno que no se pudo comparar también", () => {
    const original = bloqueDePrueba("cruce", { medida: "cruce", cruce: "EDU" }, {});
    const contexto = { ...contextoDePrueba(), rotulos: { EDU: "Nivel educativo", ZONA: "Zona" } };
    const vista = { ...original, consulta: original.consulta ? { ...original.consulta, cruce: "ZONA" } : null };
    pintar(entrada(original, { vista, sustituida: { antes: "EDU", ahora: "ZONA" }, carga: { grupo: "c", bloque: "b1" }, total: null }), listo(res(1283, { medida: "cruce", cruce: "ZONA", celdas: [celda("1", 0.4, "n")] })), null, contexto);
    expect(texto(host.querySelector(".tb-esc-nota"))).toBe("Partido por Zona en lugar de Nivel educativo. Porcentaje de cada grupo.");
    expect(slot()?.dataset.formaComparada).toBe("sustitucion");
    pintar(entrada(original, { comparado: false, causaSinComparar: { tipo: "filtro" }, carga: { grupo: "s", bloque: "b1" }, total: null }), listo(res(1283, { medida: "cruce", cruce: "EDU" })), null, contexto);
    expect(texto(host.querySelector(".tb-esc-nota"))).toBe("Sin comparar: con el filtro puesto no cabe otra pregunta.");
  });
});
