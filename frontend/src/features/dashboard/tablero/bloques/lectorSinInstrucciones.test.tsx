// @vitest-environment happy-dom
/**
 * El lector no recibe instrucciones de autor. Un bloque incompleto dice su estado en llano ("Sin pregunta",
 * "Sin cifra elegida") en la vista previa, en el tablero publicado y en una lámina; dónde se completa solo lo
 * dice el lienzo del editor.
 */
import { act, type JSX } from "react";
import { createRoot, type Root } from "react-dom/client";
import { afterEach, beforeEach, describe, expect, it } from "vitest";
import type { BloqueProps, CargaDeBloque, ContextoDeBloque, ModoDeVista } from "../modelo/contratoVista";
import type { GeoDelTablero } from "../modelo/geo";
import { normalizarResultado, tableroVacio } from "../modelo/normalizar";
import type { Bloque, Resultado } from "../modelo/tipos";
import { CorteBloque } from "./CorteBloque";
import { Cruce } from "./Cruce";
import { Dona } from "./Dona";
import { Imagen } from "./Imagen";
import { Mapa } from "./Mapa";
import { MapaCalor } from "./MapaCalor";
import { Texto } from "./Texto";
import { avisosParaElModo } from "./causas";
import { VistaPrevia } from "../lector/VistaPrevia";
import { bloqueDePrueba, contextoDePrueba, resultadoDePrueba } from "./pruebaDeBloques";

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

const cuadro = (x: number, y: number) => [x, y, x + 0.05, y, x + 0.05, y + 0.05, x, y + 0.05];
const geo: GeoDelTablero = {
  nivel: "distrito",
  procedencia: null,
  vista: [-77.2, -12.2, -76.8, -11.9],
  areas: [{ ubigeo: "150103", nombre: "ATE", estudio: true, codigo: "ate", contorno: "limite", centro: [-76.92, -12.02], anillos: [cuadro(-76.95, -12.05)] }],
  territorio: null,
  avisos: [],
};

/** Un mapa de resultado al que le falta la opción que lo colorea, con el aviso del motor. */
const mapaSinCifra = (): Resultado => {
  const r = normalizarResultado({
    medida: "cruce", variables: ["C1"], cruce: "M5", corte: [], ponderado: false, escala: "proporcion", orden_filas: "cruces_cuestionario",
    proporciones_suman_uno: null, base: 640, avisos: [{ codigo: "mapa_sin_cifra", mensaje: "..." }], celdas: [],
    territorio: {
      variable: "M5", nivel: "distrito", cifra: null,
      areas: [{ codigo: "ate", etiqueta: "Ate (Vitarte)", ubigeo: "150103", valor: null, n: null, base: 210, estado: "publicable", base_pequena: false, centro: null }],
      sin_area: [],
    },
  });
  if (!r) throw new Error("vacío");
  return r;
};

const ctx = (modo: ModoDeVista): ContextoDeBloque => ({ ...contextoDePrueba(), modo, geo });
const pintar = (C: (p: BloqueProps) => JSX.Element, b: Bloque, carga: CargaDeBloque, modo: ModoDeVista) =>
  act(() => root.render(<C bloque={b} carga={carga} contexto={ctx(modo)} resaltado={null} />));
const texto = () => host.textContent ?? "";
const listo = (resultado: Resultado | null): CargaDeBloque => ({ estado: "listo", resultado });

/** Lo que solo le sirve a quien arma el tablero. */
const DE_AUTOR = /en el panel|desde el panel|Falta elegir|en Datos/;

const bMapa = bloqueDePrueba("mapa_resultado", { variables: ["C1"] }, { titulo: "Mensajes negativos" });
const unaPregunta = resultadoDePrueba("frecuencia", 100, [["1", "Sí", 0.6, 60, "publicable"]]);

const INCOMPLETOS: [nombre: string, C: (p: BloqueProps) => JSX.Element, bloque: Bloque, carga: CargaDeBloque, estado: string][] = [
  ["mapa sin la opción que lo colorea", Mapa, bMapa, listo(mapaSinCifra()), "Sin cifra elegida"],
  ["mapa sin territorio", Mapa, bMapa, listo(unaPregunta), "Sin territorio"],
  ["dona sin pregunta", Dona, { ...bloqueDePrueba("dona"), consulta: null }, { estado: "cargando" }, "Sin pregunta"],
  ["cruce sin segmento", Cruce, bloqueDePrueba("cruce", { medida: "cruce" }), listo(unaPregunta), "Sin segmento"],
  ["mapa de calor sin segmento", MapaCalor, bloqueDePrueba("mapa_calor", { medida: "cruce", variables: ["A1", "A7"] }), listo(unaPregunta), "Mapa sin columnas"],
  ["texto vacío", Texto, { ...bloqueDePrueba("texto"), consulta: null }, listo(null), "Sin texto"],
  ["imagen sin elegir", Imagen, { ...bloqueDePrueba("imagen"), consulta: null }, listo(null), "Sin imagen"],
  ["filtro sin elegir", CorteBloque, { ...bloqueDePrueba("corte"), consulta: null }, listo(null), "Sin filtro"],
];

describe("un bloque incompleto ante el lector", () => {
  for (const modo of ["lector", "lamina"] as const) {
    for (const [nombre, C, bloque, carga, estado] of INCOMPLETOS) {
      it(`${nombre}, en modo ${modo}: dice su estado y ninguna instrucción`, () => {
        pintar(C, bloque, carga, modo);
        expect(texto()).toContain(estado);
        expect(texto()).not.toMatch(DE_AUTOR);
      });
    }
  }

  it("en el editor el mismo bloque dice dónde se completa, una sola vez", () => {
    pintar(Mapa, bMapa, listo(mapaSinCifra()), "editor");
    expect(texto()).toContain("Elige en el panel la opción que colorea el mapa.");
    expect(texto().split("la opción que colorea el mapa").length - 1).toBe(1);
    pintar(Dona, { ...bloqueDePrueba("dona"), consulta: null }, { estado: "cargando" }, "editor");
    expect(texto()).toContain("Elige la pregunta en el panel.");
  });

  it("un mapa sin la opción que lo colorea no afirma en su pie una base que no muestra", () => {
    for (const modo of ["lector", "lamina", "editor"] as const) {
      pintar(Mapa, bMapa, listo(mapaSinCifra()), modo);
      expect(host.querySelector(".tb-bloque-pie")?.textContent ?? "", modo).not.toMatch(/sobre la base/);
    }
  });

  it("la vista previa sin filtros declarados no muestra barra ni nota de autor", () => {
    act(() => root.render(<VistaPrevia tablero={tableroVacio()} fuente={null} filtro={[]} onFiltro={() => undefined} />));
    expect(texto()).not.toMatch(/no declara filtros/);
    expect(host.querySelector(".tablero-lector-filtros")).toBeNull();
  });

  it("los avisos que piden completar el bloque solo llegan al pie del editor", () => {
    const avisos = mapaSinCifra().avisos;
    expect(avisosParaElModo(avisos, "editor").map((a) => a.codigo)).toEqual(["mapa_sin_cifra"]);
    expect(avisosParaElModo(avisos, "lector")).toEqual([]);
    expect(avisosParaElModo(avisos, "lamina")).toEqual([]);
  });
});
