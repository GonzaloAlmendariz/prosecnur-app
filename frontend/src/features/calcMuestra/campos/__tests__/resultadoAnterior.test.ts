import { describe, expect, it } from "vitest";

import type { CalcMuestraComponente } from "../../../../api/calcMuestra";
import { defaultComponente } from "../../sharedCore";
import { conResultadoAnterior, type MemoriaDeResultados } from "../resultadoAnterior";

const calculado = { ...defaultComponente(), id: "c1", resultado: { n_objetivo: 400 } } as CalcMuestraComponente;
const con = (valor: number) => ({ ...calculado, meta: { ...calculado.meta, valor }, resultado: null });

describe("resultado anterior", () => {
  it("vuelve cuando los datos vuelven a ser los del cálculo, y no antes", () => {
    const memoria: MemoriaDeResultados = new Map();
    const cambiado = conResultadoAnterior(memoria, calculado, con(120));
    expect(cambiado.resultado).toBeNull();
    const devuelto = conResultadoAnterior(memoria, cambiado, con(calculado.meta.valor));
    expect(devuelto.resultado?.n_objetivo).toBe(400);
  });
});
