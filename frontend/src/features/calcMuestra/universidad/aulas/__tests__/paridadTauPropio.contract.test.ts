/**
 * El τ propio por facultad se calcula DOS VECES, en dos runtimes: en R
 * (`.cm_tau_por_facultad`, api/R/calc_muestra_aulas_tau_facultad.R) y en el
 * front (`tauPropioPorFacultad`, sustentoDimensionamientoModel.ts).
 *
 * ADR 0146 (2026-11-14): el front dejó de calcularlo; lo publica el motor en
 * `historico.efectividad_por_facultad`. Este contrato ahora vigila que no
 * vuelva una segunda copia.
 *
 * Medido el 2026-08-21: hoy NO divergen. Los dos acumulan Σefectivas/Σelegibles
 * sobre los escalones «aplicado», agrupan por la misma clave de facultad y
 * exigen el mismo k. Las claves se compararon sobre los 16 nombres reales del
 * estudio (con ñ, tildes, puntos y guiones) y salieron idénticas: R quita la ñ
 * explícitamente y el front vía NFD, donde la tilde de la ñ cae en el rango de
 * diacríticos que borra.
 *
 * Lo que este contrato protege es lo único que puede romperse sin que nadie se
 * entere: que alguien mueva el umbral en un lado y no en el otro. Un k distinto
 * cambia qué facultades reciben razón propia, y por tanto cuántas aulas se
 * visitan, sin que ningún test de cálculo se ponga rojo.
 */
import { readFileSync } from "node:fs";
import { resolve } from "node:path";
import { describe, expect, it } from "vitest";

const RAIZ = resolve(__dirname, "../../../../../..", "..");
const leer = (rel: string) => readFileSync(resolve(RAIZ, rel), "utf8");

describe("el rendimiento propio por facultad tiene una sola fuente", () => {
  it("el front ya no lo recalcula desde las cadenas: lo lee del motor (ADR 0146)", () => {
    // Hasta el ADR 0146 el front acumulaba Σefectivas/Σelegibles por su cuenta
    // (`tauPropioPorFacultad`) con un umbral que debía coincidir con el de R.
    // Con varios estudios la cuenta depende del modo y la hace una sola
    // función del motor; una segunda copia en el front volvería a divergir.
    const front = leer(
      "frontend/src/features/calcMuestra/universidad/aulas/sustentoDimensionamientoModel.ts",
    );
    expect(front).not.toMatch(/tauPropioPorFacultad/);
    expect(front).not.toMatch(/escalon\.estado/);
    expect(front).not.toMatch(/K_MINIMO_TAU_PROPIO/);
  });

  it("el umbral que ve la UI del marco es el mismo del motor", () => {
    // `UMBRAL_RESPALDO_FINO` decide si la tarjeta de tasas advierte que una
    // facultad tiene poco respaldo. Su comentario dice ser «el mismo umbral con
    // el que el motor decide si publica el τ propio»: si deja de serlo, la
    // advertencia y el cálculo hablan de cosas distintas.
    const motor = leer("api/R/calc_muestra_aulas_tau_facultad.R");
    const tasas = leer(
      "frontend/src/features/calcMuestra/universidad/calculo/tasaFacultadModel.ts",
    );
    const kMotor = /\.cm_tau_k_minimo\s*<-\s*(\d+)L/.exec(motor)?.[1];
    const kUi = /UMBRAL_RESPALDO_FINO\s*=\s*(\d+)/.exec(tasas)?.[1];
    expect(kUi).toBe(kMotor);
  });
});
