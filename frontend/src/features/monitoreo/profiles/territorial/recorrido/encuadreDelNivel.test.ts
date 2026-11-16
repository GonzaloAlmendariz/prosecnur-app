import { describe, expect, it } from "vitest";
import { encuadreDelNivel, siguienteVisita, type VisitaDeNivel } from "./encuadreDelNivel";
import type { NivelDelRecorrido } from "./modeloRecorrido";

const CAJA_DISTRITO = [0, 0, 5000, 5000] as const;
const CAJA_UMP = [2000, 2000, 2060, 2060] as const;

function recorrer(niveles: NivelDelRecorrido[]) {
  let visita: VisitaDeNivel | null = null;
  return niveles.map((nivel) => {
    visita = siguienteVisita(visita, nivel);
    return encuadreDelNivel({ visita, caja: nivel.tipo === "ump" ? CAJA_UMP : CAJA_DISTRITO, pad: 0.1, detalle: "25" });
  });
}

describe("encuadre por nivel", () => {
  it("volver de la UMP al distrito (atrás del navegador) pide un vuelo nuevo a la caja del distrito", () => {
    const [distrito, ump, deVuelta] = recorrer([
      { tipo: "distrito", ubigeo: "150117" },
      { tipo: "ump", ump: "67" },
      { tipo: "distrito", ubigeo: "150117" },
    ]);
    expect(ump!.caja).toEqual(CAJA_UMP);
    expect(deVuelta!.caja).toEqual(CAJA_DISTRITO);
    // La clave es distinta de la de la UMP y de la primera visita al distrito: el lienzo vuela.
    expect(new Set([distrito!.clave, ump!.clave, deVuelta!.clave]).size).toBe(3);
  });

  it("todo cambio de nivel cambia la clave; quedarse en el mismo nivel no", () => {
    const claves = recorrer([
      { tipo: "campo" },
      { tipo: "campo" },
      { tipo: "distrito", ubigeo: "150117" },
      { tipo: "ump", ump: "67", formulario: "abc" },
      { tipo: "ump", ump: "67" },
      { tipo: "campo" },
    ]).map((encuadre) => encuadre!.clave);
    expect(claves[0]).toBe(claves[1]);
    expect(claves[3]).toBe(claves[4]);
    expect(new Set([claves[0], claves[2], claves[3], claves[5]]).size).toBe(4);
  });

  it("sin caja no hay encuadre", () => {
    expect(encuadreDelNivel({ visita: { clave: "campo", visita: 1 }, caja: null, pad: 0.1 })).toBeNull();
  });
});
