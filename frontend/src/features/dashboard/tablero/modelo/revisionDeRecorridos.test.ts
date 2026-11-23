import { readFileSync } from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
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
      for (const motivo of [null, "no_esta", "no_es_unica", "cruce_fuera_de_la_activa"]) {
        const aviso = { codigo, mensaje: "", campo: null, variable: "M5_district", valor: "M5_district", bloque: null, lado: null, elemento: null, motivo };
        expect(textoDelAviso(aviso, rotulo)).not.toMatch(/_/);
      }
    }
  });

  it("los avisos de las escenas: elemento, lado y motivo; un aviso anterior que nombra la anotación se lee igual", () => {
    const r = normalizarRevisionDeRecorridos({
      recorridos: [
        {
          recorrido: "r1",
          pasos: [
            {
              paso: "e1",
              avisos: [
                { codigo: "ancla_huerfana", mensaje: "", elemento: "x1", campo: "codigo", bloque: "b1", valor: "9" },
                { codigo: "comparar_no_aplica", mensaje: "", campo: "estado.comparar", bloque: "b1", lado: "a", valor: "M3_edu", motivo: "no_es_unica" },
                { codigo: "comparar_fuera_del_tope", mensaje: "", campo: "estado.comparar", bloque: "b1", valor: "M3_edu" },
                { codigo: "comparar_sin_bloque", mensaje: "", campo: "estado.comparar", valor: "M3_edu" },
                { codigo: "grafico_sin_variable", mensaje: "", campo: "encuadre.bloques", bloque: "g1", variable: "M4_employment", valor: "M4_employment" },
                { codigo: "ancla_huerfana", mensaje: "", anotacion: "a1", campo: "ancla", bloque: "b1", valor: "77" },
              ],
            },
          ],
        },
      ],
    });
    const avisos = avisosDelPaso(r, "r1", "e1");
    expect(avisos.map((a) => a.codigo)).toEqual(["ancla_huerfana", "comparar_no_aplica", "comparar_fuera_del_tope", "comparar_sin_bloque", "grafico_sin_variable", "ancla_huerfana"]);
    expect(avisos[0]).toMatchObject({ elemento: "x1", campo: "codigo" });
    expect(avisos[1]).toMatchObject({ lado: "a", motivo: "no_es_unica" });
    expect(avisos[5].elemento).toBe("a1");
    const rotulo = (v: string) => ({ M3_edu: "Nivel educativo", M4_employment: "Situación laboral" })[v] ?? v;
    const textos = avisos.map((a) => textoDelAviso(a, rotulo));
    expect(textos[0]).toBe("La cifra destacada toma una opción que el bloque ya no tiene.");
    expect(textos[1]).toBe("La lámina compara por Nivel educativo, pero esa pregunta no es de respuesta única.");
    expect(textos[2]).toContain("comparar por Nivel educativo");
    expect(textos[3]).toContain("Nivel educativo");
    expect(textos[4]).toBe("Un gráfico propio del recorrido usa Situación laboral, que su base ya no tiene.");
  });

  it("los códigos son los de R (`TABLERO_RECORRIDO_AVISOS`)", () => {
    const raiz = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "../../../../../..");
    const r = readFileSync(path.join(raiz, "api/R/dashboard_tablero_recorridos.R"), "utf8");
    const m = r.match(/\nTABLERO_RECORRIDO_AVISOS <- c\(([^)]*)\)/);
    expect(m).not.toBeNull();
    const deR = [...(m?.[1] ?? "").matchAll(/"([^"]+)"/g)].map((x) => x[1]);
    expect([...CODIGOS_DE_AVISO_DE_PASO].sort()).toEqual(deR.sort());
  });
});
