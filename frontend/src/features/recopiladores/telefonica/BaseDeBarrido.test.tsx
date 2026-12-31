import { describe, expect, it } from "vitest";

import { normalizarResumenBaseDeBarrido } from "../../../api/materialTelefonica";
import { textoBaseDeBarrido } from "./BaseDeBarrido";

const lista = (r: Record<string, unknown>) => {
  const n = normalizarResumenBaseDeBarrido({ disponible: true, ...r });
  if (!n.disponible) throw new Error("se esperaba un resumen disponible");
  return n;
};

describe("la base de barrido con la selección de Cálculo", () => {
  it("dice cuántos casos salen y cómo se reparten", () => {
    expect(textoBaseDeBarrido(lista({ casos: 1401, muestra: 1001, respaldo: 400, responsables: 10 })))
      .toBe("1,401 casos: 1,001 de muestra repartidos entre 10 operadores y 400 de respaldo sin asignar");
  });

  it("concuerda con el número y avisa cuando el respaldo queda fuera", () => {
    expect(textoBaseDeBarrido(lista({ casos: 1, muestra: 1, responsables: 1 }))).toBe("1 caso: 1 de muestra asignados a 1 operador");
    expect(textoBaseDeBarrido(lista({ casos: 1001, muestra: 1001, respaldo_fuera: 400, responsables: 0 })))
      .toBe("1,001 casos: 1,001 de muestra sin operador. La campaña no usa reemplazo: 400 de respaldo quedan fuera");
  });
});
