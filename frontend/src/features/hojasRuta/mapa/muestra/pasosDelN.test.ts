import { describe, expect, test } from "vitest";
import { calcularTamano } from "./motorTamano";
import { pasosDelN } from "./pasosDelN";

const P = { confianza: 0.95, margenTotal: 0.05, margenDistrito: 0.1, p: 0.5, deff: 1.5, asignacion: "proportional" as const, piso: false, respuesta: 0.9, fpc: true };
const distritos = [
  { ubigeo: "150103", distrito: "ATE", poblacion: 400000 },
  { ubigeo: "150108", distrito: "CHORRILLOS", poblacion: 200000 },
];

describe("¿De dónde sale este N? (P7 de la paridad)", () => {
  test("los pasos llegan al mismo N total que el motor", () => {
    for (const porRuta of [1, 8]) {
      for (const fpc of [true, false]) {
        const r = calcularTamano({ distritos, parametros: { ...P, fpc }, modo: "calculator", nTotal: 0, nPorDistrito: {}, porRuta });
        const { n, pasos } = pasosDelN({ z: r.z, p: P.p, margenTotal: P.margenTotal, deff: P.deff, fpc, poblacion: r.poblacionTotal, porRuta, piso: false, margenDistrito: P.margenDistrito, sumaMinimos: r.sumaMinimos });
        expect(n).toBe(r.nTotalMinimo);
        expect(pasos[0].formula).toContain("z²");
      }
    }
  });

  test("con la garantía por distrito, manda la suma de mínimos y se dice", () => {
    const r = calcularTamano({ distritos, parametros: { ...P, piso: true }, modo: "calculator", nTotal: 0, nPorDistrito: {}, porRuta: 8 });
    const { n, pasos } = pasosDelN({ z: r.z, p: P.p, margenTotal: P.margenTotal, deff: P.deff, fpc: true, poblacion: r.poblacionTotal, porRuta: 8, piso: true, margenDistrito: P.margenDistrito, sumaMinimos: r.sumaMinimos, nRecomendado: r.nRecomendado });
    expect(n).toBe(r.nRecomendado);
    if (r.sumaMinimos > r.nTotalMinimo) expect(pasos.at(-1)?.manda).toBe(true);
    // P1: con piso el reparto deja de ser proporcional y el N puede subir por el margen total; se dice.
    if (r.subidoPorMargen) expect(pasos.at(-1)?.titulo).toBe("Margen total con el reparto");
  });
});

test("con estrato provincia el margen total es el de la fórmula simple, como en R", () => {
  const base = { distritos, parametros: { ...P, asignacion: "uniform" as const }, modo: "external_total" as const, nTotal: 400, nPorDistrito: {}, porRuta: 8 };
  const conEstrato = calcularTamano({ ...base, estratoVigente: true });
  const sinEstrato = calcularTamano(base);
  const unico = calcularTamano({ ...base, distritos: [{ ubigeo: "x", distrito: "x", poblacion: conEstrato.poblacionTotal }] });
  expect(conEstrato.margenTotal).toBeCloseTo(unico.margenTotal ?? 0, 10);
  expect(sinEstrato.margenTotal).not.toBeCloseTo(conEstrato.margenTotal ?? 0, 4);
});
