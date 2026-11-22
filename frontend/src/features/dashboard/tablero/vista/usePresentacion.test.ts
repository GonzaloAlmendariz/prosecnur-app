import { describe, expect, it } from "vitest";

import { estadoInicial, pasoDePresentacion, type EstadoDePresentacion } from "./usePresentacion";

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
