import { describe, expect, it } from "vitest";
import { normalizarHallazgosPorCaso, type CasoPorFamilias } from "../../../../api/validacionPorCaso";
import { searchDePestana } from "../../pestanaDireccionable";
import { searchConVista, vistaDeLaDireccion } from "../vistaDeHallazgos";
import { columnasDeLaMatriz, filasDeLaMatriz, nombreDelCaso, valorDeLaCelda } from "./modeloMatrizPorCaso";

const caso = (id: string, celdas: Record<string, string[]>, numero: string | null = null): CasoPorFamilias => ({
  id,
  numero,
  total: new Set(Object.values(celdas).flat()).size,
  celdas,
});

describe("hallazgos por caso", () => {
  it("normaliza la forma de Plumber: listas de uno sueltas, NA y escalares en vector", () => {
    const r = normalizarHallazgosPorCaso({
      auditada_en: ["2026-11-17"],
      numero_encuesta: null,
      n_casos_evaluados: [1000],
      familias: { familia: "obligatoria", nombre: "Obligatorias", n_casos: 958, n_reglas: 174 },
      reglas: [{ id_regla: "R1", nombre: "P1 vacía", familia: "obligatoria", n_casos: [3] }],
      casos: [
        { id_caso: "principal::idx::666", numero: "NA", total: 2, celdas: { obligatoria: ["R1", "R2"], salto: "S1" } },
        { id_caso: null, total: 1, celdas: {} },
      ],
    });
    expect(r.familias).toEqual([{ familia: "obligatoria", nombre: "Obligatorias", nCasos: 958, nReglas: 174 }]);
    expect(r.numeroEncuesta).toBeNull();
    expect(r.nCasosEvaluados).toBe(1000);
    expect(r.reglas.R1.nCasos).toBe(3);
    expect(r.casos).toHaveLength(1);
    expect(r.casos[0].numero).toBeNull();
    expect(r.casos[0].celdas).toEqual({ obligatoria: ["R1", "R2"], salto: ["S1"] });
  });

  it("nombra el caso por su número declarado y si no, por su fila", () => {
    expect(nombreDelCaso({ id: "principal::idx::666", numero: null }).texto).toBe("Fila 666");
    expect(nombreDelCaso({ id: "principal::idx::666", numero: "1666" }).texto).toBe("1666");
  });

  it("filtra por familia, ordena por sus marcas y busca por número", () => {
    const casos = [
      caso("principal::idx::1", { obligatoria: ["a", "b", "c"] }),
      caso("principal::idx::2", { obligatoria: ["a"], salto: ["s1", "s2"] }),
      caso("principal::idx::3", { salto: ["s1"] }),
    ];
    expect(filasDeLaMatriz(casos, null, "").map((c) => c.id)).toEqual(casos.map((c) => c.id));
    expect(filasDeLaMatriz(casos, "salto", "").map((c) => c.id)).toEqual(["principal::idx::2", "principal::idx::3"]);
    expect(filasDeLaMatriz(casos, null, "3").map((c) => c.id)).toEqual(["principal::idx::3"]);
    expect(filasDeLaMatriz(casos, "obligatoria", "9")).toEqual([]);
  });

  it("con una familia elegida, cada regla de la familia es una columna y la celda dice si marca al caso", () => {
    const datos = normalizarHallazgosPorCaso({
      familias: [
        { familia: "obligatoria", nombre: "Obligatorias", n_casos: 2, n_reglas: 2 },
        { familia: "salto", nombre: "Saltos", n_casos: 2, n_reglas: 2 },
      ],
      reglas: [
        { id_regla: "S1", nombre: "Sección A respondida", familia: "salto", n_casos: 2 },
        { id_regla: "O1", nombre: "P1 vacía", familia: "obligatoria", n_casos: 1 },
        { id_regla: "S2", nombre: "Sección B respondida", familia: "salto", n_casos: 1 },
      ],
      casos: [
        { id_caso: "principal::idx::1", total: 3, celdas: { salto: ["S1", "S2"], obligatoria: "O1" } },
        { id_caso: "principal::idx::2", total: 1, celdas: { salto: "S1" } },
      ],
    });
    const porFamilia = columnasDeLaMatriz(datos, null);
    expect(porFamilia.map((c) => c.clave)).toEqual(["obligatoria", "salto"]);
    expect(valorDeLaCelda(datos.casos[0], porFamilia[1])).toBe(2);

    // Las reglas de la familia, en el orden de la auditoría; las de otra familia no entran.
    const saltos = columnasDeLaMatriz(datos, "salto");
    expect(saltos.map((c) => [c.tipo, c.clave])).toEqual([["regla", "S1"], ["regla", "S2"]]);
    expect(saltos.map((c) => valorDeLaCelda(datos.casos[1], c))).toEqual([1, 0]);
    expect(saltos.map((c) => valorDeLaCelda(datos.casos[0], c))).toEqual([1, 1]);
  });

  it("la lectura por caso vive en la dirección y se descarta al cambiar de pestaña", () => {
    const conCaso = searchConVista("?pestana=hallazgos&foco=R1", "caso");
    expect(vistaDeLaDireccion(Object.fromEntries(new URLSearchParams(conCaso)))).toBe("caso");
    expect(searchConVista(conCaso, "regla")).toBe("?pestana=hallazgos&foco=R1");
    expect(vistaDeLaDireccion(undefined)).toBe("regla");
    expect(searchDePestana(conCaso, "reglas")).not.toContain("por=");
  });
});
