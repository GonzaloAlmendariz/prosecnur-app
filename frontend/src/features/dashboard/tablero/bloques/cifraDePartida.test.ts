import { expect, it } from "vitest";

import type { Bloque, Celda, ObjetoLibre, ParteDeResultado, Resultado } from "../modelo/tipos";
import { celdaDelIndicador, nombreDelIndicador } from "./indicador";
import { CODIGO_FAVORABLE, cifraDePartida, pieDeLaCifra } from "./cifraDePartida";

const celda = (codigo: string, etiqueta: string, valor: number, segmento: string | null = null, n = 10): Celda => ({
  codigo, etiqueta, segmento_codigo: segmento, segmento_etiqueta: segmento ? `Grupo ${segmento}` : null, valor, n, denominador: 100,
  estado: "publicable", estado_crudo: null, valor_total: null, diferencia: null,
});
const resultado = (celdas: Celda[]): Resultado => ({ celdas, grupos: [], avisos: [], partes: [], base: 100, corte: [], total: null, codigos: [], medida: "frecuencia" } as unknown as Resultado);
const escala = (seg: string | null = null) => [
  celda("1", "Totalmente en desacuerdo", 0.1, seg), celda("2", "En desacuerdo", 0.2, seg), celda("3", "De acuerdo", 0.4, seg), celda("4", "Totalmente de acuerdo", 0.25, seg), celda("99", "No sabe", 0.05, seg),
];
const parte = (clave: string, celdas: Celda[]): ParteDeResultado => ({ clave, resultado: resultado(celdas) });
const radar = (aspecto: ObjetoLibre = {}): Bloque => ({
  id: "b1", tipo: "radar", posicion: { col: 0, fila: 0, ancho: 6, alto: 6 }, aspecto, interaccion: {}, animacion: {},
  consulta: { medida: "frecuencia", variables: ["p1", "p2", "p3"], cruce: null, cortes: true, filtro: null, items: [], comparar_total: false, base_datos: null },
});
const lista = (esEscala: boolean) => ({ lista: "acuerdo", escala: esEscala, opciones: ["1", "2", "3", "4", "99"], noSustantivas: ["99"] });
const listas = (esEscala: boolean) => ({ p1: lista(esEscala), p2: lista(esEscala), p3: lista(esEscala) });
const partes = (seg: string | null = null) => ["p1", "p2", "p3"].map((v) => parte(v, escala(seg)));

it("en una escala confirmada sin cifra elegida parte de la suma favorable de las dos opciones más altas", () => {
  const { que, partes: ps, partida } = cifraDePartida(radar(), partes(), { listas: listas(true) });
  expect(partida).toBe("favorable");
  expect(que).toEqual({ tipo: "codigo", codigo: CODIGO_FAVORABLE });
  const c = celdaDelIndicador(ps[0].resultado, que);
  expect(c?.valor).toBeCloseTo(0.65);
  expect(c?.n).toBe(20);
  const nombre = nombreDelIndicador(ps.map((p) => p.resultado), que);
  expect(nombre).toBe("De acuerdo o totalmente de acuerdo");
  expect(pieDeLaCifra(nombre, que, partida)).toBe("Top Two Box (de acuerdo o totalmente de acuerdo), en porcentaje");
});

it("con un cruce, una suma por grupo", () => {
  const { que, partes: ps } = cifraDePartida(radar(), [...partes("A"), ...partes("B")].slice(0, 3).map((p) => ({ ...p, resultado: resultado([...escala("A"), ...escala("B")]) })), { listas: listas(true) });
  expect(celdaDelIndicador(ps[0].resultado, que, "A")?.valor).toBeCloseTo(0.65);
  expect(celdaDelIndicador(ps[0].resultado, que, "B")?.segmento_codigo).toBe("B");
});

it("si una de las dos no se publica, la suma tampoco", () => {
  const celdas = escala();
  celdas[3] = { ...celdas[3], estado: "suprimida", valor: null, n: null };
  const { que, partes: ps } = cifraDePartida(radar(), ["p1", "p2", "p3"].map((v) => parte(v, celdas)), { listas: listas(true) });
  const c = celdaDelIndicador(ps[0].resultado, que);
  expect(c?.estado).toBe("suprimida");
  expect(c?.valor).toBeNull();
});

it("fuera de una escala parte de la primera opción y lo dice", () => {
  const { que, partida } = cifraDePartida(radar(), partes(), { listas: listas(false) });
  expect(que).toEqual({ tipo: "codigo", codigo: "1" });
  expect(pieDeLaCifra("Totalmente en desacuerdo", que, partida)).toBe("Primera opción de la lista: Totalmente en desacuerdo, en porcentaje");
});

it("la cifra elegida en el panel manda", () => {
  const { que, partida } = cifraDePartida(radar({ codigo: "3" }), partes(), { listas: listas(true) });
  expect(que).toEqual({ tipo: "codigo", codigo: "3" });
  expect(partida).toBeNull();
  expect(pieDeLaCifra("De acuerdo", que, partida)).toBe("De acuerdo, en porcentaje");
});
