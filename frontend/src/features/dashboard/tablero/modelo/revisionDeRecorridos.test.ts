import { describe, expect, it } from "vitest";

import { avisosDelPaso, normalizarRevisionDeRecorridos, textoDelAviso, CODIGOS_DE_AVISO_DE_PASO } from "./revisionDeRecorridos";

// La forma del contrato E7, 13.1, tal como la escribe R.
const RESPUESTA = {
  ok: true,
  total: 2,
  recorridos: [
    {
      recorrido: "r1",
      pasos: [
        {
          paso: "s_conf",
          avisos: [
            { codigo: "filtro_sin_estado", mensaje: "La categoría 'zzz' de 'M5_district' no está en la base.", campo: "filtro_a", variable: "M5_district", valor: "zzz" },
            { codigo: "ancla_huerfana", mensaje: "La anotación 'a1' se ancla en '77'.", anotacion: "a1", campo: "ancla", bloque: "confianza", valor: "77" },
          ],
        },
      ],
    },
  ],
};

describe("revisión de los recorridos", () => {
  it("se lee por recorrido y paso, con el total de avisos", () => {
    const r = normalizarRevisionDeRecorridos(RESPUESTA);
    expect(r.total).toBe(2);
    expect(avisosDelPaso(r, "r1", "s_conf").map((a) => a.codigo)).toEqual(["filtro_sin_estado", "ancla_huerfana"]);
    expect(avisosDelPaso(r, "r1", "otro")).toEqual([]);
  });

  it("sin avisos o con una respuesta rota queda vacía; un código desconocido queda como otro", () => {
    expect(normalizarRevisionDeRecorridos({ total: 0, recorridos: [] }).total).toBe(0);
    expect(normalizarRevisionDeRecorridos(null).total).toBe(0);
    const raro = normalizarRevisionDeRecorridos({ recorridos: [{ recorrido: "r", pasos: [{ paso: "p", avisos: [{ codigo: "nuevo" }] }] }] });
    expect(avisosDelPaso(raro, "r", "p")[0].codigo).toBe("otro");
  });

  it("el texto en llano nombra la pregunta por su rótulo y nunca muestra códigos ni nombres internos", () => {
    const r = normalizarRevisionDeRecorridos(RESPUESTA);
    const rotulo = (v: string) => (v === "M5_district" ? "Distrito" : v);
    const textos = avisosDelPaso(r, "r1", "s_conf").map((a) => textoDelAviso(a, rotulo));
    expect(textos[0]).toContain("Distrito");
    for (const t of textos) {
      expect(t).not.toMatch(/M5_district|zzz|'77'|confianza|a1/);
    }
    for (const codigo of CODIGOS_DE_AVISO_DE_PASO) {
      expect(textoDelAviso({ codigo, mensaje: "", campo: null, variable: "M5_district", valor: null, bloque: null, anotacion: null }, rotulo)).not.toMatch(/_/);
    }
  });
});
