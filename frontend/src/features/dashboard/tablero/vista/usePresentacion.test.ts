import { describe, expect, it } from "vitest";

import { estadoInicial, pasoDePresentacion, PRIMERA_PARTE, TODAS_LAS_PARTES, type EstadoDePresentacion } from "./usePresentacion";

const N = 4;
const paso = (e: EstadoDePresentacion, ...acciones: Parameters<typeof pasoDePresentacion>[1][]) => acciones.reduce((x, a) => pasoDePresentacion(x, a, N), e);

describe("estado de la presentación", () => {
  it("abre en la lámina pedida, dentro del recorrido, sin transición", () => {
    expect(estadoInicial(9, N)).toMatchObject({ indice: 3, saliente: null, sentido: 0, fin: false });
  });

  it("avanzar deja saliendo la lámina anterior y marca el sentido", () => {
    const e = paso(estadoInicial(0, N), { tipo: "accion", accion: "siguiente" });
    expect(e).toMatchObject({ indice: 1, saliente: 0, sentido: 1, vuelta: 1 });
    expect(paso(e, { tipo: "terminar_salida" }).saliente).toBeNull();
    expect(paso(e, { tipo: "accion", accion: "anterior" })).toMatchObject({ indice: 0, saliente: 1, sentido: -1 });
  });

  it("tras la última lámina muestra el fin del recorrido; retroceder lo quita sin cambiar de lámina (X14)", () => {
    const fin = paso(estadoInicial(3, N), { tipo: "accion", accion: "siguiente" });
    expect(fin).toMatchObject({ indice: 3, fin: true });
    expect(paso(fin, { tipo: "accion", accion: "siguiente" })).toBe(fin);
    expect(paso(fin, { tipo: "accion", accion: "anterior" })).toMatchObject({ indice: 3, fin: false });
  });

  it("volver al inicio desde el fin abre la primera lámina sin transición", () => {
    const fin = paso(estadoInicial(3, N), { tipo: "accion", accion: "siguiente" });
    expect(paso(fin, { tipo: "reiniciar", indice: 0 })).toMatchObject({ indice: 0, fin: false, saliente: null });
  });

  it("ir a la misma lámina no cambia nada; inicio y fin saltan a los extremos", () => {
    const e = estadoInicial(2, N);
    expect(paso(e, { tipo: "ir", indice: 2 })).toBe(e);
    expect(paso(e, { tipo: "accion", accion: "primera" }).indice).toBe(0);
    expect(paso(e, { tipo: "accion", accion: "ultima" }).indice).toBe(3);
  });
});

describe("construcción por partes", () => {
  const construye = (i: number) => i !== 2;
  const siguiente = (partes: number[]) => ({ tipo: "accion" as const, accion: "siguiente" as const, partes, construye });

  it("una lámina que construye entra con el titular y el bloque, nunca solo con el titular (X14)", () => {
    expect(estadoInicial(0, N, true).hasta).toBe(PRIMERA_PARTE);
    expect(estadoInicial(0, N, false).hasta).toBe(TODAS_LAS_PARTES);
  });

  it("avanzar muestra la parte siguiente antes de cambiar de lámina", () => {
    const e0 = estadoInicial(0, N, true);
    const e1 = paso(e0, siguiente([1, 2, 3, 5]));
    expect(e1).toMatchObject({ indice: 0, hasta: 3 });
    const e2 = paso(e1, siguiente([1, 2, 3, 5]));
    expect(e2).toMatchObject({ indice: 0, hasta: 5 });
    const e3 = paso(e2, siguiente([1, 2, 3, 5]));
    expect(e3).toMatchObject({ indice: 1, hasta: PRIMERA_PARTE, sentido: 1 });
  });

  it("una lámina que no construye entra entera; hacia atrás siempre entera", () => {
    const e = paso(estadoInicial(1, N, true), siguiente([1, 2]));
    expect(e).toMatchObject({ indice: 2, hasta: TODAS_LAS_PARTES });
    expect(paso(e, { tipo: "accion", accion: "anterior", construye })).toMatchObject({ indice: 1, hasta: TODAS_LAS_PARTES });
  });
});
