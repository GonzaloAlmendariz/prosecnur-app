/**
 * Paleta de partida de una lista ordenada sin polos (pedido de Gonzalo del 2026-11-27): una frecuencia de uso parte de
 * la secuencial, un solo tono de claro a oscuro con el azul de la marca en el extremo de "más". La de acuerdo sigue con
 * la escala del PPT y un color guardado se respeta.
 */
import { describe, expect, it } from "vitest";
import {
  coloresDeLista,
  conPaletaDelCatalogo,
  esListaDeFrecuencia,
  esListaDeNivelEducativo,
  listasDeLaFuente,
  muestrasDePaleta,
  paletaVigente,
  SECUENCIA,
  tipoDePartida,
} from "./paletas";
import { escalasDeAnalitica } from "./operaciones";
import type { VariableDeFuente } from "./tipos";

const FRECUENCIA = ["No la uso", "Algunas veces al mes", "Uno o dos días por semana", "Tres o más días a la semana", "Todos los días, en momentos puntuales", "Todos los días, a lo largo del día"];
const ACUERDO = ["Totalmente en desacuerdo", "En desacuerdo", "Ni de acuerdo ni en desacuerdo", "De acuerdo", "Totalmente de acuerdo"];
const opciones = (rotulos: readonly string[]) => rotulos.map((etiqueta, i) => ({ codigo: String(i + 1), etiqueta, no_sustantiva: false }));
const variable = (v: string, lista: string, rotulos: readonly string[], escala: boolean): VariableDeFuente =>
  ({ variable: v, etiqueta: v, tipo: "unica", opciones: opciones(rotulos), sirve_como_corte: false, categorias: [], seccion: null, seccion_raiz: null, lista, ordinal: false, contexto: null, bateria: 8, escala_detectada: escala }) as VariableDeFuente;

describe("paleta de partida de una frecuencia", () => {
  it("reconoce una frecuencia por sus opciones y no confunde el acuerdo ni una lista sin orden", () => {
    expect(esListaDeFrecuencia(opciones(FRECUENCIA))).toBe(true);
    expect(esListaDeFrecuencia(opciones(["Nunca", "Casi nunca", "A veces", "Casi siempre", "Siempre"]))).toBe(true);
    expect(esListaDeFrecuencia(opciones(ACUERDO))).toBe(false);
    expect(esListaDeFrecuencia(opciones(["Mi madre", "Mi padre", "Otra persona"]))).toBe(false);
  });

  it("una frecuencia parte de la secuencial; la escala de acuerdo, de la escala; una lista sin orden, de la del tablero", () => {
    expect(tipoDePartida(false, 6, true)).toBe("secuencial");
    expect(tipoDePartida(true, 5, false)).toBe("escala");
    expect(tipoDePartida(false, 6, false)).toBe("tablero");
    const fuente = { variables: [variable("B8_1_1", "escala_frecuencia", FRECUENCIA, false), variable("C1_1", "escala_percepcion", ACUERDO, true)] };
    const [frecuencia, acuerdo] = listasDeLaFuente(fuente, escalasDeAnalitica(fuente));
    expect(frecuencia.ordinal).toBe(true);
    expect(acuerdo.escala).toBe(true);
    expect(acuerdo.ordinal).toBe(false);
  });

  it("los seis puntos de la frecuencia van de claro a oscuro, distintos, con el azul de la marca al final", () => {
    const colores = coloresDeLista({}, "escala_frecuencia", opciones(FRECUENCIA), false, true);
    const hex = Object.values(colores).map((c) => c.hex);
    expect(new Set(hex).size).toBe(6);
    expect(hex[5]).toBe(SECUENCIA[SECUENCIA.length - 1].hex);
    const luz = (h: string) => parseInt(h.slice(1, 3), 16) + parseInt(h.slice(3, 5), 16) + parseInt(h.slice(5, 7), 16);
    for (let i = 1; i < hex.length; i++) expect(luz(hex[i])).toBeLessThan(luz(hex[i - 1]));
    expect(paletaVigente({}, { lista: "escala_frecuencia", opciones: opciones(FRECUENCIA), escala: false, ordinal: true })).toBe("secuencial");
  });

  it("un color guardado por el analista se respeta", () => {
    const colores = coloresDeLista({ escala_frecuencia: { "1": "#123456" } }, "escala_frecuencia", opciones(FRECUENCIA), false, true);
    expect(colores["1"].hex).toBe("#123456");
  });

  it("aplicar una paleta del catálogo guarda sus colores en la lista, como en Datos > Paletas", () => {
    const lista = { lista: "escala_frecuencia", opciones: opciones(FRECUENCIA), escala: false, ordinal: true };
    const p = conPaletaDelCatalogo({ otra: { "1": "#000000" } }, lista, "azules");
    expect(Object.values(p.escala_frecuencia)).toEqual(muestrasDePaleta("azules", 6).map((c) => c.hex));
    expect(p.otra).toEqual({ "1": "#000000" });
    expect(paletaVigente(p, lista)).toBe("azules");
  });
});

describe("paleta de partida de un nivel educativo (ítem 20 del checklist del tablero, 2026-11-27)", () => {
  const EDUCACION = ["Sin estudios", "Primaria incompleta", "Primaria completa", "Secundaria incompleta", "Secundaria completa", "Superior técnica incompleta", "Superior técnica completa", "Superior universitaria incompleta", "Superior universitaria completa", "Posgrado"];
  it("un nivel educativo parte de la secuencial, lo marque o no el motor como escala, y un color guardado se respeta", () => {
    expect(esListaDeNivelEducativo(opciones(EDUCACION))).toBe(true);
    expect(esListaDeNivelEducativo(opciones(["Mi madre", "Mi padre", "Otra persona"]))).toBe(false);
    expect(esListaDeNivelEducativo(opciones(ACUERDO))).toBe(false);
    const fuente = { variables: [variable("F3", "nivel_edu", EDUCACION, false), variable("F4", "nivel_edu_esc", EDUCACION, true)] };
    const [sinMarca, conMarca] = listasDeLaFuente(fuente, escalasDeAnalitica(fuente));
    for (const l of [sinMarca, conMarca]) {
      expect(l.ordinal).toBe(true);
      const hex = Object.values(coloresDeLista({}, l.lista, l.opciones, l.escala, l.ordinal)).map((c) => c.hex);
      expect(hex).toEqual(muestrasDePaleta("secuencial", EDUCACION.length).map((c) => c.hex));
    }
    // Con seis niveles y la marca de escala del motor, tampoco la divergente: no tiene polos.
    expect(tipoDePartida(true, 6, true)).toBe("secuencial");
    expect(coloresDeLista({ nivel_edu: { "1": "#000000" } }, "nivel_edu", sinMarca.opciones, false, true)["1"].hex.toLowerCase()).toBe("#000000");
  });
});
