/**
 * `cortes.comparar` (ADR 0151, enmienda del 2026-11-27, cuarta): qué filtros declarados se ofrecen en "Comparar por".
 * Sin la clave, todos; la lista se escribe solo si deja alguno fuera.
 */
import { describe, expect, it } from "vitest";
import { filtrosParaComparar } from "./filtrosParaComparar";
import { normalizarTablero, tableroVacio } from "./normalizar";
import { declararFiltro, ofrecerParaComparar } from "./operaciones";
import type { Tablero } from "./tipos";

const base: Tablero = { ...tableroVacio(), cortes: { variables: ["sexo", "facultad"], cruzar_dos: false, formas: {} } };

describe("filtros que se ofrecen para comparar", () => {
  it("sin la clave se ofrecen todos los declarados", () => {
    expect(filtrosParaComparar(base.cortes)).toEqual(["sexo", "facultad"]);
  });

  it("con la lista, solo los marcados, en el orden de los filtros; vacía, ninguno", () => {
    expect(filtrosParaComparar({ variables: ["sexo", "facultad"], comparar: ["facultad", "sexo"] })).toEqual(["sexo", "facultad"]);
    expect(filtrosParaComparar({ variables: ["sexo", "facultad"], comparar: ["sexo"] })).toEqual(["sexo"]);
    expect(filtrosParaComparar({ variables: ["sexo", "facultad"], comparar: [] })).toEqual([]);
  });

  it("apagar uno escribe la lista; volver a ofrecerlos todos la quita", () => {
    const sinFacultad = ofrecerParaComparar(base, "facultad", false);
    expect(sinFacultad.cortes.comparar).toEqual(["sexo"]);
    const ninguno = ofrecerParaComparar(sinFacultad, "sexo", false);
    expect(ninguno.cortes.comparar).toEqual([]);
    const todos = ofrecerParaComparar(ofrecerParaComparar(ninguno, "sexo", true), "facultad", true);
    expect("comparar" in todos.cortes).toBe(false);
    expect(ofrecerParaComparar(base, "edad", false)).toBe(base);
  });

  it("un filtro nuevo se ofrece y uno que se quita sale de la lista", () => {
    const soloSexo = ofrecerParaComparar(base, "facultad", false);
    const conEdad = declararFiltro(soloSexo, "edad", true);
    expect(conEdad.cortes.comparar).toEqual(["sexo", "edad"]);
    const sinSexo = declararFiltro(conEdad, "sexo", false);
    expect(sinSexo.cortes.comparar).toEqual(["edad"]);
  });

  it("el normalizador conserva la lista y rechaza un filtro no declarado", () => {
    const doc = { ...base, cortes: { ...base.cortes, comparar: ["sexo"] } };
    expect(normalizarTablero(JSON.parse(JSON.stringify(doc))).cortes.comparar).toEqual(["sexo"]);
    expect(normalizarTablero(JSON.parse(JSON.stringify({ ...base, cortes: { ...base.cortes, comparar: [] } }))).cortes.comparar).toEqual([]);
    expect("comparar" in normalizarTablero(JSON.parse(JSON.stringify(base))).cortes).toBe(false);
    expect(() => normalizarTablero(JSON.parse(JSON.stringify({ ...base, cortes: { ...base.cortes, comparar: ["edad"] } })))).toThrow(/cortes.comparar/);
  });
});
