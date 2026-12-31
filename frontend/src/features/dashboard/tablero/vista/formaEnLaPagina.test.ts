import { describe, expect, it } from "vitest";
import { formaEnLaApp, type ContextoDeForma } from "../escenas/formaComparada";
import { formaEnLaPagina, notaDelTotal } from "./formaEnLaPagina";

// Media página del tablero, con cuatro públicos de rótulo largo: la regla de una lámina no encuentra forma.
const cuatroPublicos: ContextoDeForma = {
  tipo: "barras", g: 4, k: 5, w: 400, h: 180, letras: [11, 8, 14, 9], palabra: 14, palabraOp: 13, opLetras: 30,
}; // prettier-ignore
const enLaPagina = (c: ContextoDeForma) => formaEnLaPagina(formaEnLaApp(c));

describe("formaEnLaPagina", () => {
  it("una pregunta de respuesta única sin forma en la lámina pasa a una fila por grupo", () => {
    expect(formaEnLaApp(cuatroPublicos).forma).toBeNull();
    expect(enLaPagina(cuatroPublicos)).toMatchObject({ dibujo: "apiladas", enLaApp: true, motivo: null });
  });

  it("una múltiple no se apila: sus porcentajes no suman 100 %", () => {
    expect(enLaPagina({ ...cuatroPublicos, tipo: "multiple", multiple: true }).dibujo).toBe("pegadas");
  });

  it("sin ninguna forma posible conserva la causa, y la nota la dice", () => {
    const f = enLaPagina({ ...cuatroPublicos, g: 9, k: 12 });
    expect(f.enLaApp).toBe(false);
    expect(notaDelTotal(f.motivo)).toBe("Se muestra el total. No caben los 9 grupos en este ancho.");
  });

  it("lo que la regla ya resuelve no cambia", () => {
    const f = formaEnLaApp({ ...cuatroPublicos, g: 2, w: 1136, h: 464 });
    expect(formaEnLaPagina(f)).toBe(f);
  });
});
