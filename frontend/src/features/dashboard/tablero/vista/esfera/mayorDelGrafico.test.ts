/**
 * "Resaltar el mayor" usa la regla de la cifra de la app (revisión metodológica del 2026-11-25, F2 y F4; pruebas del
 * revisor `mayor2.test.ts`): sin las no sustantivas, con la protección del tablero, y solo una fila que se dibuja.
 */
import { describe, expect, it } from "vitest";

import { CAUSA_TOTAL_PROTEGIDO, masFrecuenteDelTotal } from "../../bloques/opcionDeLaCifra";
import type { Bloque, Celda, Resultado } from "../../modelo/tipos";
import { CAUSA_MAYOR_EN_OTROS, CAUSA_MAYOR_SIN_DIBUJAR, CAUSA_UNA_RESPUESTA, mayorDelGrafico } from "./accionesDeLaEsfera";

const celda = (o: Partial<Celda>): Celda => ({
  codigo: null,
  etiqueta: "",
  segmento_codigo: null,
  segmento_etiqueta: null,
  valor: null,
  n: null,
  denominador: null,
  estado: "publicable",
  estado_crudo: null,
  valor_total: null,
  diferencia: null,
  ...o,
});
const res = (o: Partial<Resultado>): Resultado =>
  ({ medida: "frecuencia", variables: ["v"], cruce: null, corte: [], ponderado: false, escala: "proporcion", orden_filas: "cuestionario", proporciones_suman_uno: true, base: 100, avisos: [], celdas: [], partes: [], grupos: [], total: null, ...o }) as Resultado;
const barras = (aspecto: Bloque["aspecto"] = {}): Bloque => ({
  id: "b",
  tipo: "barras",
  posicion: { col: 0, fila: 0, ancho: 6, alto: 6 },
  consulta: { medida: "frecuencia", variables: ["v"], cruce: null, cortes: true, filtro: null, items: [], comparar_total: false, base_datos: null },
  aspecto,
  interaccion: {},
  animacion: {},
});
const minimo = { suprimir: 5, insuficiente: 30 };

describe("la mayor de Resaltar es la de la cifra", () => {
  it("No sabe es la de más casos y no se resalta: la cifra tampoco la elige", () => {
    const r = res({ celdas: [celda({ codigo: "1", etiqueta: "Sí", valor: 0.3, n: 30, denominador: 100 }), celda({ codigo: "2", etiqueta: "No", valor: 0.25, n: 25, denominador: 100 }), celda({ codigo: "98", etiqueta: "No sabe", valor: 0.45, n: 45, denominador: 100 })] });
    const contexto = { minimo, listas: { v: { lista: "si_no", escala: false, opciones: ["1", "2", "98"], noSustantivas: ["98"] } } };
    const cifra = masFrecuenteDelTotal(r, "v", contexto);
    const m = mayorDelGrafico(r, barras(), "b", contexto);
    expect(cifra).toEqual({ codigo: "1" });
    expect("causa" in m ? m.causa : m.resaltada.codigo).toBe("1");
    expect("causa" in m ? null : m.etiqueta).toBe("Sí");
  });

  it("con un filtro y opciones sin cifra no se sabe cuál es la mayor: se apaga con la causa de la cifra", () => {
    const r = res({ corte: [{ variable: "f", codigo: "1" }], celdas: [celda({ codigo: "1", etiqueta: "Sí", valor: 0.3, n: 18, denominador: 60 }), celda({ codigo: "2", etiqueta: "No", estado: "suprimida" }), celda({ codigo: "3", etiqueta: "Tal vez", estado: "suprimida" })] });
    expect(masFrecuenteDelTotal(r, "v", { minimo })).toEqual({ causa: CAUSA_TOTAL_PROTEGIDO });
    // Con una sola opción publicable, se dice primero que tiene una sola respuesta.
    expect(mayorDelGrafico(r, barras(), "b", { minimo })).toEqual({ causa: CAUSA_UNA_RESPUESTA });
    const dos = res({ ...r, celdas: [...r.celdas, celda({ codigo: "4", etiqueta: "Otra", valor: 0.1, n: 6, denominador: 60 })] });
    expect(mayorDelGrafico(dos, barras(), "b", { minimo })).toEqual({ causa: CAUSA_TOTAL_PROTEGIDO });
  });

  it("un empate va a la primera del cuestionario", () => {
    const r = res({ celdas: [celda({ codigo: "1", etiqueta: "A", valor: 0.4, n: 40 }), celda({ codigo: "2", etiqueta: "B", valor: 0.4, n: 40 }), celda({ codigo: "3", etiqueta: "C", valor: 0.2, n: 20 })] });
    const m = mayorDelGrafico(r, barras(), "b", { minimo, listas: { v: { lista: "abc", escala: false, opciones: ["2", "1", "3"], noSustantivas: [] } } });
    expect("causa" in m ? m.causa : m.resaltada.codigo).toBe("2");
  });

  it("la mayor dentro de Otros no se resalta: Otros es una suma de opciones, no una opción", () => {
    const r = res({
      celdas: [celda({ codigo: "1", etiqueta: "A", valor: 0.2, n: 20 }), celda({ codigo: "2", etiqueta: "B", valor: 0.5, n: 50 }), celda({ codigo: "3", etiqueta: "C", valor: 0.3, n: 30 })],
      grupos: [celda({ codigo: "_otros", etiqueta: "Otros", valor: 0.8, n: 80, codigos: ["2", "3"] })],
    });
    expect(mayorDelGrafico(r, barras(), "b", { minimo })).toEqual({ causa: CAUSA_MAYOR_EN_OTROS });
  });

  it("solo se resalta una fila que se dibuja: fuera del recorte de primeras, se apaga", () => {
    const r = res({ celdas: [celda({ codigo: "1", etiqueta: "A", valor: 0.2, n: 20 }), celda({ codigo: "2", etiqueta: "B", valor: 0.5, n: 50 }), celda({ codigo: "3", etiqueta: "C", valor: 0.3, n: 30 })] });
    expect(mayorDelGrafico(r, barras({ primeras: 1 }), "b", { minimo })).toEqual({ causa: CAUSA_MAYOR_SIN_DIBUJAR });
  });

  it("con ponderación manda el valor publicado y no los casos sin ponderar: B tiene menos casos y más peso (K3)", () => {
    const r = res({
      ponderado: true,
      celdas: [celda({ codigo: "1", etiqueta: "A", valor: 0.35, n: 40, denominador: 100 }), celda({ codigo: "2", etiqueta: "B", valor: 0.42, n: 38, denominador: 100 }), celda({ codigo: "3", etiqueta: "C", valor: 0.23, n: 22, denominador: 100 })],
    });
    // Por casos ganaría A (40 frente a 38): la esfera resaltaría una barra que no es la más larga del dibujo.
    const m = mayorDelGrafico(r, barras(), "b", { minimo });
    expect("causa" in m ? m.causa : m.resaltada.codigo).toBe("2");
    expect("causa" in m ? null : m.etiqueta).toBe("B");
    // Y es la misma que nombra la cifra de la app.
    expect(masFrecuenteDelTotal(r, "v", { minimo })).toEqual({ codigo: "2" });
  });

  it("comparado, la del total lo dice", () => {
    const r = res({ celdas: [celda({ codigo: "1", etiqueta: "A", valor: 0.6, n: 60 }), celda({ codigo: "2", etiqueta: "B", valor: 0.4, n: 40 })] });
    const m = mayorDelGrafico(r, barras(), "b", { minimo }, true);
    expect("causa" in m ? null : m.delTotal).toBe(true);
  });
});
